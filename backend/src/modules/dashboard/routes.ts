import type { FastifyInstance } from 'fastify';
import { prisma } from '../../lib/prisma.js';
import { applicationScopeWhere } from '../../lib/rbac.js';

export default async function dashboardRoutes(fastify: FastifyInstance) {
  fastify.get('/api/dashboard/overview', { preHandler: fastify.authenticate }, async (request, reply) => {
    const user = request.authUser!;
    const scope = applicationScopeWhere(user);

    const [total, pending, approved, rejected, returned, byStageRaw, needsAttention, priorityQueue, recentActivity] =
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
            status: 'PENDING',
            submittedAt: { lte: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000) },
          },
        }),
        prisma.application.findMany({
          where: { ...scope, status: 'PENDING', priority: 'HIGH' },
          orderBy: { submittedAt: 'asc' },
          take: 10,
          select: {
            id: true,
            applicationNumber: true,
            applicantName: true,
            stage: true,
            priority: true,
            submittedAt: true,
            assignedOfficer: { select: { id: true, name: true } },
          },
        }),
        prisma.auditLog.findMany({
          where: user.role === 'ADMIN' ? {} : user.role === 'SUPERVISOR' ? { application: { jurisdiction: user.jurisdiction } } : { userId: user.id },
          orderBy: { createdAt: 'desc' },
          take: 15,
          include: { user: { select: { id: true, name: true } } },
        }),
      ]);

    const byStage = Object.fromEntries(byStageRaw.map((row) => [row.stage, row._count._all]));

    return reply.send({
      total,
      pending,
      approved,
      rejected,
      returned,
      needsAttention,
      byStage,
      priorityQueue,
      recentActivity,
    });
  });
}
