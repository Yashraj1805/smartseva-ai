import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { verifyPassword } from '../../lib/password.js';
import { recordSystemEvent } from '../../lib/audit.js';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export default async function authRoutes(fastify: FastifyInstance) {
  fastify.post('/api/auth/login', async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_input', message: parsed.error.flatten().fieldErrors });
    }
    const { email, password } = parsed.data;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.active) {
      return reply.code(401).send({ error: 'invalid_credentials', message: 'Invalid email or password.' });
    }

    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) {
      await prisma.$transaction((tx) =>
        recordSystemEvent(tx, { userId: user.id, action: 'LOGIN_FAILED', entityType: 'User', entityId: user.id }),
      );
      return reply.code(401).send({ error: 'invalid_credentials', message: 'Invalid email or password.' });
    }

    await prisma.$transaction((tx) =>
      recordSystemEvent(tx, { userId: user.id, action: 'LOGIN', entityType: 'User', entityId: user.id }),
    );

    const token = fastify.jwt.sign({ sub: user.id });
    return reply.send({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, jurisdiction: user.jurisdiction },
    });
  });

  fastify.get('/api/auth/me', { preHandler: fastify.authenticate }, async (request, reply) => {
    return reply.send({ user: request.authUser });
  });

  fastify.post('/api/auth/logout', { preHandler: fastify.authenticate }, async (request, reply) => {
    const user = request.authUser!;
    await prisma.$transaction((tx) =>
      recordSystemEvent(tx, { userId: user.id, action: 'LOGOUT', entityType: 'User', entityId: user.id }),
    );
    return reply.send({ ok: true });
  });
}
