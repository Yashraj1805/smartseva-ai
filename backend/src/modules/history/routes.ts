import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { canViewApplication, requireRole } from '../../lib/rbac.js';

export default async function historyRoutes(fastify: FastifyInstance) {
  fastify.get('/api/applications/:id/history', { preHandler: fastify.authenticate }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const application = await prisma.application.findUnique({ where: { id } });
    if (!application) return reply.code(404).send({ error: 'not_found', message: 'Application not found.' });
    if (!canViewApplication(request.authUser!, application)) {
      return reply.code(403).send({ error: 'forbidden', message: 'You cannot view this application\'s history.' });
    }

    const history = await prisma.applicationHistory.findMany({
      where: { applicationId: id },
      orderBy: { createdAt: 'asc' },
      include: { user: { select: { id: true, name: true, role: true } } },
    });
    return reply.send({ history });
  });

  // Admin-only, system-wide audit trail. Audit records are append-only and
  // never editable through any application endpoint.
  fastify.get(
    '/api/audit-logs',
    { preHandler: [fastify.authenticate, requireRole('ADMIN')] },
    async (request, reply) => {
      const querySchema = z.object({
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(25),
        entityType: z.string().optional(),
        applicationId: z.string().uuid().optional(),
      });
      const parsed = querySchema.safeParse(request.query);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'invalid_input', message: parsed.error.flatten().fieldErrors });
      }
      const { page, pageSize, entityType, applicationId } = parsed.data;
      const where = {
        ...(entityType ? { entityType } : {}),
        ...(applicationId ? { applicationId } : {}),
      };

      const [total, items] = await prisma.$transaction([
        prisma.auditLog.count({ where }),
        prisma.auditLog.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
          include: { user: { select: { id: true, name: true, role: true } } },
        }),
      ]);

      return reply.send({ total, page, pageSize, items });
    },
  );
}
