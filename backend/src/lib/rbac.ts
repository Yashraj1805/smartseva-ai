import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Role } from '@prisma/client';

/**
 * Centralised authorization rules. The frontend only hides buttons for UX;
 * every one of these checks is re-enforced here on the server.
 */

export function requireRole(...roles: Role[]) {
  return async function roleGuard(request: FastifyRequest, reply: FastifyReply) {
    const user = request.authUser;
    if (!user || !roles.includes(user.role)) {
      return reply.code(403).send({ error: 'forbidden', message: 'You do not have permission to perform this action.' });
    }
  };
}

/** Builds the Prisma `where` clause that scopes which applications a user may see. */
export function applicationScopeWhere(user: { id: string; role: Role; jurisdiction: string }) {
  if (user.role === 'ADMIN') {
    return {};
  }
  if (user.role === 'SUPERVISOR') {
    return { jurisdiction: user.jurisdiction };
  }
  // OFFICER: only applications assigned to them.
  return { assignedOfficerId: user.id };
}

export function canViewApplication(
  user: { id: string; role: Role; jurisdiction: string },
  application: { jurisdiction: string; assignedOfficerId: string | null },
) {
  if (user.role === 'ADMIN') return true;
  if (user.role === 'SUPERVISOR') return application.jurisdiction === user.jurisdiction;
  return application.assignedOfficerId === user.id;
}

export function canActOnApplication(
  user: { id: string; role: Role },
  application: { assignedOfficerId: string | null },
) {
  if (user.role === 'ADMIN') return true;
  if (user.role === 'OFFICER') return application.assignedOfficerId === user.id;
  // Supervisors are read-only by design: they monitor, they do not act.
  return false;
}
