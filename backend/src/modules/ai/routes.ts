import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { canActOnApplication, canViewApplication } from '../../lib/rbac.js';
import { recordApplicationEvent } from '../../lib/audit.js';
import { runAI } from '../../ai/index.js';
import type { ApplicationSnapshot, DocumentSnapshot } from '../../ai/types.js';

/**
 * The frontend sends i18n's current language code ('en' or 'hi'). Coerce
 * anything unexpected (missing body, a locale variant, bad input) down to
 * a safe default rather than rejecting the request outright.
 */
const languageSchema = z.preprocess(
  (val) => (typeof val === 'string' ? val.slice(0, 2).toLowerCase() : val),
  z.enum(['en', 'hi']).catch('en'),
);
const aiBodySchema = z.object({ language: languageSchema });

function toSnapshot(application: {
  applicationNumber: string;
  applicantName: string;
  fatherOrHusbandName: string;
  address: string;
  jurisdiction: string;
  purpose: string;
  occupation: string;
  declaredAnnualIncome: unknown;
  familyMemberCount: number;
  priority: string;
  stage: string;
  status: string;
}): ApplicationSnapshot {
  return {
    applicationNumber: application.applicationNumber,
    applicantName: application.applicantName,
    fatherOrHusbandName: application.fatherOrHusbandName,
    address: application.address,
    jurisdiction: application.jurisdiction,
    purpose: application.purpose,
    occupation: application.occupation,
    declaredAnnualIncome: String(application.declaredAnnualIncome),
    familyMemberCount: application.familyMemberCount,
    priority: application.priority,
    stage: application.stage,
    status: application.status,
  };
}

async function loadAppOrFail(id: string, user: { id: string; role: string }) {
  const application = await prisma.application.findUnique({ where: { id }, include: { documents: true } });
  if (!application) return { error: 'not_found' as const };
  if (!canActOnApplication(user as any, application)) return { error: 'forbidden' as const };
  return { application };
}

async function saveSuggestion(
  applicationId: string,
  userId: string,
  type: 'SUMMARY' | 'DOCUMENT_CHECK' | 'INCONSISTENCY' | 'REVIEW_ASSISTANCE' | 'DECISION_DRAFT',
  content: unknown,
  isMock: boolean,
) {
  return prisma.$transaction(async (tx) => {
    const suggestion = await tx.aISuggestion.create({
      data: { applicationId, requestedById: userId, type, content: content as any, isMock },
    });
    await recordApplicationEvent(tx, {
      applicationId,
      userId,
      action: 'AI_SUGGESTION_GENERATED',
      newValue: type,
    });
    return suggestion;
  });
}

export default async function aiRoutes(fastify: FastifyInstance) {
  fastify.post('/api/applications/:id/ai/summary', { preHandler: fastify.authenticate }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const { language } = aiBodySchema.parse(request.body ?? {});
    const result = await loadAppOrFail(id, request.authUser!);
    if ('error' in result) {
      return reply.code(result.error === 'not_found' ? 404 : 403).send({ error: result.error });
    }
    const snapshot = toSnapshot(result.application);
    const { data, isMock } = await runAI((provider) => provider.summarize(snapshot, language));
    const suggestion = await saveSuggestion(id, request.authUser!.id, 'SUMMARY', data, isMock);
    return reply.send({ suggestion, data, isMock });
  });

  fastify.post('/api/applications/:id/ai/document-check', { preHandler: fastify.authenticate }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const { language } = aiBodySchema.parse(request.body ?? {});
    const result = await loadAppOrFail(id, request.authUser!);
    if ('error' in result) {
      return reply.code(result.error === 'not_found' ? 404 : 403).send({ error: result.error });
    }
    const snapshot = toSnapshot(result.application);
    const documents: DocumentSnapshot[] = result.application.documents.map((d) => ({
      type: d.type,
      fileName: d.fileName,
      status: d.status,
    }));
    const stageConfig = await prisma.workflowStage.findUnique({ where: { key: 'DOCUMENT_VERIFICATION' } });
    const required = stageConfig?.requiredDocuments ?? [];

    const { data, isMock } = await runAI((provider) => provider.checkDocuments(snapshot, documents, required, language));
    const suggestion = await saveSuggestion(id, request.authUser!.id, 'DOCUMENT_CHECK', data, isMock);
    return reply.send({ suggestion, data, isMock });
  });

  fastify.post('/api/applications/:id/ai/inconsistency', { preHandler: fastify.authenticate }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const { language } = aiBodySchema.parse(request.body ?? {});
    const result = await loadAppOrFail(id, request.authUser!);
    if ('error' in result) {
      return reply.code(result.error === 'not_found' ? 404 : 403).send({ error: result.error });
    }
    const snapshot = toSnapshot(result.application);
    const { data, isMock } = await runAI((provider) => provider.detectInconsistencies(snapshot, language));
    const suggestion = await saveSuggestion(id, request.authUser!.id, 'INCONSISTENCY', data, isMock);
    return reply.send({ suggestion, data, isMock });
  });

  fastify.post('/api/applications/:id/ai/review', { preHandler: fastify.authenticate }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const { language } = aiBodySchema.parse(request.body ?? {});
    const result = await loadAppOrFail(id, request.authUser!);
    if ('error' in result) {
      return reply.code(result.error === 'not_found' ? 404 : 403).send({ error: result.error });
    }
    const snapshot = toSnapshot(result.application);
    const documents: DocumentSnapshot[] = result.application.documents.map((d) => ({
      type: d.type,
      fileName: d.fileName,
      status: d.status,
    }));
    const { data, isMock } = await runAI((provider) => provider.reviewAssist(snapshot, documents, language));
    const suggestion = await saveSuggestion(id, request.authUser!.id, 'REVIEW_ASSISTANCE', data, isMock);
    return reply.send({ suggestion, data, isMock });
  });

  fastify.post('/api/applications/:id/ai/decision-draft', { preHandler: fastify.authenticate }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const bodySchema = aiBodySchema.extend({ reviewNote: z.string().max(2000).optional() });
    const parsed = bodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_input', message: parsed.error.flatten().fieldErrors });
    }
    const result = await loadAppOrFail(id, request.authUser!);
    if ('error' in result) {
      return reply.code(result.error === 'not_found' ? 404 : 403).send({ error: result.error });
    }
    const snapshot = toSnapshot(result.application);
    const { data, isMock } = await runAI((provider) => provider.draftDecision(snapshot, parsed.data.reviewNote, parsed.data.language));
    const suggestion = await saveSuggestion(id, request.authUser!.id, 'DECISION_DRAFT', data, isMock);
    return reply.send({ suggestion, data, isMock });
  });

  fastify.get('/api/applications/:id/ai', { preHandler: fastify.authenticate }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const application = await prisma.application.findUnique({ where: { id } });
    if (!application) return reply.code(404).send({ error: 'not_found' });
    if (!canViewApplication(request.authUser!, application)) {
      return reply.code(403).send({ error: 'forbidden', message: 'You cannot view AI suggestions for this application.' });
    }
    const suggestions = await prisma.aISuggestion.findMany({
      where: { applicationId: id },
      orderBy: { createdAt: 'desc' },
      include: { requestedBy: { select: { id: true, name: true } } },
    });
    return reply.send({ suggestions });
  });

  fastify.patch(
    '/api/applications/:id/ai/:suggestionId/review',
    { preHandler: fastify.authenticate },
    async (request, reply) => {
      const { id, suggestionId } = request.params as { id: string; suggestionId: string };
      const application = await prisma.application.findUnique({ where: { id } });
      if (!application) return reply.code(404).send({ error: 'not_found' });
      if (!canActOnApplication(request.authUser!, application)) {
        return reply.code(403).send({ error: 'forbidden', message: 'You cannot review AI suggestions on this application.' });
      }

      const suggestion = await prisma.aISuggestion.findFirst({ where: { id: suggestionId, applicationId: id } });
      if (!suggestion) return reply.code(404).send({ error: 'not_found' });

      const updated = await prisma.$transaction(async (tx) => {
        const row = await tx.aISuggestion.update({
          where: { id: suggestionId },
          data: { reviewedById: request.authUser!.id, reviewedAt: new Date() },
        });
        await recordApplicationEvent(tx, {
          applicationId: id,
          userId: request.authUser!.id,
          action: 'AI_SUGGESTION_REVIEWED',
          newValue: suggestion.type,
        });
        return row;
      });

      return reply.send({ suggestion: updated });
    },
  );
}
