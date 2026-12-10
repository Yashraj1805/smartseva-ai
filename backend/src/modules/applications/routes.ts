import type { FastifyInstance } from 'fastify';
import { prisma } from '../../lib/prisma.js';
import { canActOnApplication, canViewApplication } from '../../lib/rbac.js';
import {
  createApplicationSchema,
  listApplicationsQuerySchema,
  updateApplicationSchema,
} from './schemas.js';
import { createApplication, getApplicationById, listApplications, updateApplication } from './service.js';

export default async function applicationRoutes(fastify: FastifyInstance) {
  fastify.get('/api/applications', { preHandler: fastify.authenticate }, async (request, reply) => {
    const parsed = listApplicationsQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_input', message: parsed.error.flatten().fieldErrors });
    }
    const result = await listApplications(request.authUser!, parsed.data);
    return reply.send(result);
  });

  fastify.post('/api/applications', { preHandler: fastify.authenticate }, async (request, reply) => {
    const parsed = createApplicationSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_input', message: parsed.error.flatten().fieldErrors });
    }

    const user = request.authUser!;
    const input = { ...parsed.data };

    // Non-Admin users may only create applications within their own
    // jurisdiction: Supervisor/Officer scope (list, view, act) is jurisdiction-
    // or assignment-based everywhere else in this API, so letting them place
    // a brand-new application into a jurisdiction they don't belong to would
    // bypass that boundary at the one place it wasn't yet enforced.
    if (user.role !== 'ADMIN' && input.jurisdiction !== user.jurisdiction) {
      return reply
        .code(403)
        .send({ error: 'forbidden', message: 'You can only create applications within your own jurisdiction.' });
    }

    // Only Admin/Supervisor may hand an application straight to another officer.
    // An Officer creating a record is auto-assigned to themselves.
    if (user.role === 'OFFICER') {
      input.assignedOfficerId = user.id;
    } else if (input.assignedOfficerId) {
      const officer = await prisma.user.findUnique({ where: { id: input.assignedOfficerId } });
      if (!officer || officer.role !== 'OFFICER' || !officer.active) {
        return reply.code(400).send({ error: 'invalid_input', message: 'assignedOfficerId must reference an active officer.' });
      }
      if (officer.jurisdiction !== input.jurisdiction) {
        return reply
          .code(400)
          .send({ error: 'invalid_input', message: 'assignedOfficerId must reference an officer in the same jurisdiction as the application.' });
      }
    }

    const application = await createApplication(user, input);
    return reply.code(201).send({ application });
  });

  fastify.get('/api/applications/:id', { preHandler: fastify.authenticate }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const application = await getApplicationById(id);
    if (!application) {
      return reply.code(404).send({ error: 'not_found', message: 'Application not found.' });
    }
    if (!canViewApplication(request.authUser!, application)) {
      return reply.code(403).send({ error: 'forbidden', message: 'You cannot view this application.' });
    }
    return reply.send({ application });
  });

  fastify.patch('/api/applications/:id', { preHandler: fastify.authenticate }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = updateApplicationSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_input', message: parsed.error.flatten().fieldErrors });
    }

    const existing = await prisma.application.findUnique({ where: { id } });
    if (!existing) {
      return reply.code(404).send({ error: 'not_found', message: 'Application not found.' });
    }

    const user = request.authUser!;
    const isReassigning = parsed.data.assignedOfficerId !== undefined;

    if (isReassigning && !(user.role === 'ADMIN' || user.role === 'SUPERVISOR')) {
      return reply.code(403).send({ error: 'forbidden', message: 'Only Admin or Supervisor can reassign an officer.' });
    }
    if (isReassigning && !canViewApplication(user, existing)) {
      return reply.code(403).send({ error: 'forbidden', message: 'You cannot reassign an application outside your jurisdiction.' });
    }
    if (!isReassigning && !canActOnApplication(user, existing)) {
      return reply.code(403).send({ error: 'forbidden', message: 'You cannot edit this application.' });
    }
    if (existing.status === 'APPROVED' || existing.status === 'REJECTED') {
      return reply.code(409).send({ error: 'locked', message: 'A decided application can no longer be edited.' });
    }

    if (isReassigning && parsed.data.assignedOfficerId) {
      const officer = await prisma.user.findUnique({ where: { id: parsed.data.assignedOfficerId } });
      if (!officer || officer.role !== 'OFFICER' || !officer.active) {
        return reply.code(400).send({ error: 'invalid_input', message: 'assignedOfficerId must reference an active officer.' });
      }
      if (officer.jurisdiction !== existing.jurisdiction) {
        return reply
          .code(400)
          .send({ error: 'invalid_input', message: 'assignedOfficerId must reference an officer in the same jurisdiction as the application.' });
      }
    }

    const updated = await updateApplication(user, id, parsed.data);
    return reply.send({ application: updated });
  });
}
