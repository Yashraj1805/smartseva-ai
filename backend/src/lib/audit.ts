import type { Prisma, HistoryAction } from '@prisma/client';

type TxClient = Prisma.TransactionClient;

interface ApplicationEventInput {
  applicationId: string;
  userId: string;
  action: HistoryAction;
  previousValue?: string | null;
  newValue?: string | null;
  reason?: string | null;
}

/**
 * Writes one entry to ApplicationHistory (the per-application timeline) and a
 * mirrored entry to AuditLog (the system-wide, admin-facing audit trail) in
 * the same transaction, so the two can never drift apart. Callers must pass
 * an active transaction client so this becomes part of the caller's atomic
 * unit of work (e.g. a workflow transition).
 */
export async function recordApplicationEvent(tx: TxClient, input: ApplicationEventInput) {
  const { applicationId, userId, action, previousValue, newValue, reason } = input;

  await tx.applicationHistory.create({
    data: { applicationId, userId, action, previousValue, newValue, reason },
  });

  await tx.auditLog.create({
    data: {
      userId,
      action,
      entityType: 'Application',
      entityId: applicationId,
      applicationId,
      previousValue,
      newValue,
      reason,
    },
  });
}

interface SystemEventInput {
  userId: string;
  action: 'LOGIN' | 'LOGIN_FAILED' | 'LOGOUT' | 'USER_CREATED' | 'USER_UPDATED';
  entityType: string;
  entityId?: string | null;
  previousValue?: string | null;
  newValue?: string | null;
  reason?: string | null;
}

/** Records an audit-only event that is not tied to a single application (auth, user management). */
export async function recordSystemEvent(tx: TxClient, input: SystemEventInput) {
  await tx.auditLog.create({
    data: {
      userId: input.userId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      previousValue: input.previousValue,
      newValue: input.newValue,
      reason: input.reason,
    },
  });
}
