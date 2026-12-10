import type { FastifyInstance } from 'fastify';
import { prisma } from '../../lib/prisma.js';
import { canActOnApplication } from '../../lib/rbac.js';
import { decisionSchema, transitionSchema } from './schemas.js';
import { decideApplication, transitionApplication, WorkflowError } from './service.js';

export default async function workflowRoutes(fastify: FastifyInstance) {
  fastify.get('/api/workflow-stages', { preHandler: fastify.authenticate }, async (_request, reply) => {
    const stages = await prisma.workflowStage.findMany({ orderBy: { order: 'asc' } });
    return reply.send({ stages });
  });

  fastify.post('/api/applications/:id/transition', { preHandler: fastify.authenticate }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = transitionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_input', message: parsed.error.flatten().fieldErrors });
    }

    const application = await prisma.application.findUnique({ where: { id } });
    if (!application) return reply.code(404).send({ error: 'not_found', message: 'Application not found.' });
    if (!canActOnApplication(request.authUser!, application)) {
      return reply.code(403).send({ error: 'forbidden', message: 'You cannot change this application\'s stage.' });
    }

    try {
      const updated = await transitionApplication(request.authUser!.id, id, parsed.data.action, parsed.data.reason);
      return reply.send({ application: updated });
    } catch (err) {
      if (err instanceof WorkflowError) {
        return reply.code(err.code).send({ error: 'workflow_error', message: err.message, details: err.details });
      }
      throw err;
    }
  });

  fastify.post('/api/applications/:id/decision', { preHandler: fastify.authenticate }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = decisionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_input', message: parsed.error.flatten().fieldErrors });
    }

    const application = await prisma.application.findUnique({ where: { id } });
    if (!application) return reply.code(404).send({ error: 'not_found', message: 'Application not found.' });
    if (!canActOnApplication(request.authUser!, application)) {
      return reply.code(403).send({ error: 'forbidden', message: 'Only the assigned officer or an admin may decide this application.' });
    }

    try {
      const result = await decideApplication(
        request.authUser!.id,
        id,
        parsed.data.outcome,
        parsed.data.reason,
        parsed.data.usedAiDraft,
      );
      return reply.send(result);
    } catch (err) {
      if (err instanceof WorkflowError) {
        return reply.code(err.code).send({ error: 'workflow_error', message: err.message, details: err.details });
      }
      throw err;
    }
  });
}
