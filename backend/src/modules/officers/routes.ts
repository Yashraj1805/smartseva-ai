import type { FastifyInstance } from 'fastify';
import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { requireRole } from '../../lib/rbac.js';
import { recordSystemEvent } from '../../lib/audit.js';
import { hashPassword } from '../../lib/password.js';
import { createUserSchema, listUsersQuerySchema, updateUserSchema } from './schemas.js';

export default async function officerRoutes(fastify: FastifyInstance) {
  // Admin and Supervisor can both list users (Supervisor needs this to see
  // officer activity and assignment dropdowns); only Admin can write.
  fastify.get(
    '/api/users',
    { preHandler: [fastify.authenticate, requireRole('ADMIN', 'SUPERVISOR')] },
    async (request, reply) => {
      const parsed = listUsersQuerySchema.safeParse(request.query);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'invalid_input', message: parsed.error.flatten().fieldErrors });
      }
      const user = request.authUser!;
      // A Supervisor's authority is scoped to their own jurisdiction
      // everywhere else in this API (applications, assignment); force the
      // same scope here instead of trusting a client-supplied jurisdiction
      // filter, so a Supervisor cannot list every user in the system
      // (including other jurisdictions' staff and Admin accounts) by simply
      // omitting the filter.
      const where = user.role === 'SUPERVISOR' ? { ...parsed.data, jurisdiction: user.jurisdiction } : { ...parsed.data };
      const users = await prisma.user.findMany({
        where,
        orderBy: { name: 'asc' },
        select: { id: true, name: true, email: true, role: true, jurisdiction: true, active: true, createdAt: true },
      });
      return reply.send({ users });
    },
  );

  fastify.post(
    '/api/users',
    { preHandler: [fastify.authenticate, requireRole('ADMIN')] },
    async (request, reply) => {
      const parsed = createUserSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'invalid_input', message: parsed.error.flatten().fieldErrors });
      }
      const existing = await prisma.user.findUnique({ where: { email: parsed.data.email } });
      if (existing) {
        return reply.code(409).send({ error: 'conflict', message: 'A user with this email already exists.' });
      }

      const passwordHash = await hashPassword(parsed.data.password);
      try {
        const user = await prisma.$transaction(async (tx) => {
          const created = await tx.user.create({
            data: {
              name: parsed.data.name,
              email: parsed.data.email,
              passwordHash,
              role: parsed.data.role,
              jurisdiction: parsed.data.jurisdiction,
            },
          });
          await recordSystemEvent(tx, {
            userId: request.authUser!.id,
            action: 'USER_CREATED',
            entityType: 'User',
            entityId: created.id,
            newValue: `${created.name} <${created.email}> (${created.role})`,
          });
          return created;
        });

        return reply.code(201).send({
          user: { id: user.id, name: user.name, email: user.email, role: user.role, jurisdiction: user.jurisdiction, active: user.active },
        });
      } catch (err) {
        // Authoritative guard against a second signup racing past the
        // pre-check above: the DB's unique constraint on User.email is the
        // real source of truth, so a concurrent duplicate becomes a clean
        // 409 instead of an unhandled 500.
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          return reply.code(409).send({ error: 'conflict', message: 'A user with this email already exists.' });
        }
        throw err;
      }
    },
  );

  fastify.patch(
    '/api/users/:id',
    { preHandler: [fastify.authenticate, requireRole('ADMIN')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const parsed = updateUserSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'invalid_input', message: parsed.error.flatten().fieldErrors });
      }
      const existing = await prisma.user.findUnique({ where: { id } });
      if (!existing) return reply.code(404).send({ error: 'not_found', message: 'User not found.' });

      const updated = await prisma.$transaction(async (tx) => {
        const user = await tx.user.update({ where: { id }, data: parsed.data });
        await recordSystemEvent(tx, {
          userId: request.authUser!.id,
          action: 'USER_UPDATED',
          entityType: 'User',
          entityId: id,
          previousValue: JSON.stringify(existing),
          newValue: JSON.stringify(parsed.data),
        });
        return user;
      });

      return reply.send({
        user: { id: updated.id, name: updated.name, email: updated.email, role: updated.role, jurisdiction: updated.jurisdiction, active: updated.active },
      });
    },
  );
}
