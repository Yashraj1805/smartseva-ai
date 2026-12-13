import type { FastifyInstance } from 'fastify';
import { prisma } from '../../lib/prisma.js';
import { applicationScopeWhere } from '../../lib/rbac.js';
import { assessAttention, SLA_DAYS, SLA_WARNING_WINDOW_DAYS } from '../../lib/sla.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const ATTENTION_QUEUE_SIZE = 8;
/** Upper bound on open files scored per request; far above one officer's caseload. */
const MAX_OPEN_SCANNED = 500;

/** Audit actions that are noise on a worker's "recent activity" feed. */
const ACTIVITY_NOISE = ['LOGIN', 'LOGIN_FAILED', 'LOGOUT'] as const;

export default async function dashboardRoutes(fastify: FastifyInstance) {
  fastify.get('/api/dashboard/overview', { preHandler: fastify.authenticate }, async (request, reply) => {
    const user = request.authUser!;
    const scope = applicationScopeWhere(user);

    const [total, pending, approved, rejected, returned, byStageRaw, needsAttention, openApplications, recentActivity] =
      await Promise.all([
        prisma.application.count({ where: scope }),
        prisma.application.count({ where: { ...scope, status: 'PENDING' } }),
        prisma.application.count({ where: { ...scope, status: 'APPROVED' } }),
        prisma.application.count({ where: { ...scope, status: 'REJECTED' } }),
        prisma.application.count({ where: { ...scope, status: 'RETURNED' } }),
        prisma.application.groupBy({ by: ['stage'], where: scope, _count: { _all: true } }),
        prisma.application.count({
          where: {
            ...scope,
            status: { in: ['PENDING', 'RETURNED'] },
            submittedAt: { lte: new Date(Date.now() - (SLA_DAYS - SLA_WARNING_WINDOW_DAYS) * DAY_MS) },
          },
        }),
        prisma.application.findMany({
          where: { ...scope, status: { in: ['PENDING', 'RETURNED'] } },
          orderBy: { submittedAt: 'asc' },
          take: MAX_OPEN_SCANNED,
          select: {
            id: true,
            applicationNumber: true,
            applicantName: true,
            stage: true,
            status: true,
            priority: true,
            submittedAt: true,
            assignedOfficer: { select: { id: true, name: true } },
          },
        }),
        prisma.auditLog.findMany({
          where: {
            action: { notIn: [...ACTIVITY_NOISE] },
            ...(user.role === 'ADMIN'
              ? {}
              : user.role === 'SUPERVISOR'
                ? { application: { jurisdiction: user.jurisdiction } }
                : { userId: user.id }),
          },
          orderBy: { createdAt: 'desc' },
          take: 15,
          include: { user: { select: { id: true, name: true } } },
        }),
      ]);

    const byStage = Object.fromEntries(byStageRaw.map((row) => [row.stage, row._count._all]));

    const now = new Date();
    const attentionQueue = openApplications
      .map((app) => ({ ...app, ...assessAttention(app, now) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, ATTENTION_QUEUE_SIZE);

    return reply.send({
      total,
      pending,
      approved,
      rejected,
      returned,
      needsAttention,
      slaDays: SLA_DAYS,
      byStage,
      attentionQueue,
      recentActivity,
    });
  });
}
