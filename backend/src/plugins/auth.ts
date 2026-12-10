import fp from 'fastify-plugin';
import fastifyJwt from '@fastify/jwt';
import type { FastifyInstance } from 'fastify';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';

async function authPlugin(fastify: FastifyInstance) {
  await fastify.register(fastifyJwt, {
    secret: env.JWT_SECRET,
    sign: { expiresIn: '8h' },
  });

  fastify.decorate('authenticate', async (request, reply) => {
    try {
      await request.jwtVerify();
    } catch {
      return reply.code(401).send({ error: 'unauthorized', message: 'Login required.' });
    }

    const payload = request.user as unknown as { sub: string };
    const dbUser = await prisma.user.findUnique({ where: { id: payload.sub } });

    if (!dbUser || !dbUser.active) {
      return reply.code(401).send({ error: 'unauthorized', message: 'Account is inactive or no longer exists.' });
    }

    request.authUser = {
      id: dbUser.id,
      role: dbUser.role,
      jurisdiction: dbUser.jurisdiction,
      name: dbUser.name,
      email: dbUser.email,
    };
  });
}

export default fp(authPlugin);
