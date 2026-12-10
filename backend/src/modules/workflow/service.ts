import { Prisma, type ApplicationStage } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { recordApplicationEvent } from '../../lib/audit.js';

const STAGE_ORDER: ApplicationStage[] = ['RECEIVED', 'DOCUMENT_VERIFICATION', 'REVIEW', 'FINAL_DECISION'];

export class WorkflowError extends Error {
  code: number;
  details?: unknown;
  constructor(message: string, code = 400, details?: unknown) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

function nextStage(stage: ApplicationStage): ApplicationStage | null {
  const idx = STAGE_ORDER.indexOf(stage);
  if (idx === -1 || idx === STAGE_ORDER.length - 1) return null;
  return STAGE_ORDER[idx + 1];
}

/** Advancing out of Document Verification requires every configured document type to be VERIFIED. */
async function assertDocumentChecklistComplete(applicationId: string) {
  const stageConfig = await prisma.workflowStage.findUnique({ where: { key: 'DOCUMENT_VERIFICATION' } });
  const required = stageConfig?.requiredDocuments ?? [];
  if (required.length === 0) return;

  const documents = await prisma.document.findMany({ where: { applicationId } });
  const verifiedTypes = new Set(documents.filter((d) => d.status === 'VERIFIED').map((d) => d.type));
  const missing = required.filter((type) => !verifiedTypes.has(type));

  if (missing.length > 0) {
    throw new WorkflowError(
      'Cannot advance: one or more required documents are not yet verified.',
      409,
      { missingOrUnverified: missing },
    );
  }
}

export async function transitionApplication(
  userId: string,
  applicationId: string,
  action: 'ADVANCE' | 'RETURN',
  reason?: string,
) {
  const application = await prisma.application.findUnique({ where: { id: applicationId } });
  if (!application) throw new WorkflowError('Application not found.', 404);
  if (application.status === 'APPROVED' || application.status === 'REJECTED') {
    throw new WorkflowError('This application has already received a final decision.', 409);
  }

  if (action === 'RETURN') {
    if (application.stage !== 'DOCUMENT_VERIFICATION' && application.stage !== 'REVIEW') {
      throw new WorkflowError('An application can only be returned during Document Verification or Review.', 400);
    }
    return prisma.$transaction(async (tx) => {
      // Re-check the current state inside the transaction (not just the read
      // taken before it started) so a concurrent decision or transition on
      // the same application cannot be silently overwritten by this write.
      const guard = await tx.application.updateMany({
        where: { id: applicationId, stage: application.stage, status: { notIn: ['APPROVED', 'REJECTED'] } },
        data: { status: 'RETURNED', stage: 'DOCUMENT_VERIFICATION', returnReason: reason },
      });
      if (guard.count === 0) {
        throw new WorkflowError(
          'This application was changed by another action just before this request completed. Please refresh and try again.',
          409,
        );
      }
      const updated = await tx.application.findUniqueOrThrow({ where: { id: applicationId } });
      await recordApplicationEvent(tx, {
        applicationId,
        userId,
        action: 'APPLICATION_RETURNED',
        previousValue: application.stage,
        newValue: 'DOCUMENT_VERIFICATION',
        reason,
      });
      return updated;
    });
  }

  // ADVANCE
  if (application.stage === 'FINAL_DECISION') {
    throw new WorkflowError('Use the decision endpoint to approve or reject at the Final Decision stage.', 400);
  }
  const target = nextStage(application.stage);
  if (!target) {
    throw new WorkflowError('There is no further stage to advance to.', 400);
  }
  if (application.stage === 'DOCUMENT_VERIFICATION') {
    await assertDocumentChecklistComplete(applicationId);
  }

  return prisma.$transaction(async (tx) => {
    const guard = await tx.application.updateMany({
      where: { id: applicationId, stage: application.stage, status: { notIn: ['APPROVED', 'REJECTED'] } },
      data: { stage: target, status: 'PENDING', returnReason: null },
    });
    if (guard.count === 0) {
      throw new WorkflowError(
        'This application was changed by another action just before this request completed. Please refresh and try again.',
        409,
      );
    }
    const updated = await tx.application.findUniqueOrThrow({ where: { id: applicationId } });
    await recordApplicationEvent(tx, {
      applicationId,
      userId,
      action: 'STAGE_CHANGED',
      previousValue: application.stage,
      newValue: target,
    });
    return updated;
  });
}

export async function decideApplication(
  userId: string,
  applicationId: string,
  outcome: 'APPROVED' | 'REJECTED',
  reason: string | undefined,
  usedAiDraft: boolean,
) {
  const application = await prisma.application.findUnique({ where: { id: applicationId } });
  if (!application) throw new WorkflowError('Application not found.', 404);
  if (application.stage !== 'FINAL_DECISION') {
    throw new WorkflowError('A decision can only be made once the application reaches the Final Decision stage.', 400);
  }
  if (application.status === 'APPROVED' || application.status === 'REJECTED') {
    throw new WorkflowError('This application has already received a final decision.', 409);
  }

  return prisma.$transaction(async (tx) => {
    // Conditional update guards against a second, concurrent decision
    // request racing past the pre-transaction read above: only one
    // concurrent transaction can match status: notIn [APPROVED, REJECTED].
    // stage: 'FINAL_DECISION' additionally guards against a concurrent
    // RETURN or stage transition moving the application away from Final
    // Decision between the read above and this transaction running - without
    // it, a decision could be recorded against a stage the application no
    // longer has (e.g. after being returned to Document Verification).
    const guard = await tx.application.updateMany({
      where: { id: applicationId, stage: 'FINAL_DECISION', status: { notIn: ['APPROVED', 'REJECTED'] } },
      data: {
        status: outcome,
        decidedAt: new Date(),
        rejectReason: outcome === 'REJECTED' ? reason : null,
      },
    });
    if (guard.count === 0) {
      throw new WorkflowError('This application has already received a final decision.', 409);
    }

    // The @@unique([applicationId]) constraint on Decision is the
    // authoritative, DB-level backstop: even if the guard above were ever
    // bypassed, a second decision row for the same application cannot exist.
    let decision;
    try {
      decision = await tx.decision.create({
        data: { applicationId, decidedById: userId, outcome, reason, usedAiDraft },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new WorkflowError('This application has already received a final decision.', 409);
      }
      throw err;
    }

    const updated = await tx.application.findUniqueOrThrow({ where: { id: applicationId } });
    await recordApplicationEvent(tx, {
      applicationId,
      userId,
      action: outcome === 'APPROVED' ? 'APPLICATION_APPROVED' : 'APPLICATION_REJECTED',
      previousValue: application.status,
      newValue: outcome,
      reason,
    });
    return { decision, application: updated };
  });
}
