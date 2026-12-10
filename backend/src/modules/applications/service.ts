import type { Prisma, Role } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { applicationScopeWhere } from '../../lib/rbac.js';
import { recordApplicationEvent } from '../../lib/audit.js';
import type { createApplicationSchema, listApplicationsQuerySchema, updateApplicationSchema } from './schemas.js';
import type { z } from 'zod';

type CreateInput = z.infer<typeof createApplicationSchema>;
type UpdateInput = z.infer<typeof updateApplicationSchema>;
type ListQuery = z.infer<typeof listApplicationsQuerySchema>;
type AuthUser = { id: string; role: Role; jurisdiction: string };

async function nextApplicationNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const count = await prisma.application.count();
  const sequence = String(count + 1).padStart(6, '0');
  const candidate = `INC-UP-${year}-${sequence}`;
  const exists = await prisma.application.findUnique({ where: { applicationNumber: candidate } });
  if (exists) {
    return `INC-UP-${year}-${String(count + 1 + Math.floor(Math.random() * 1000)).padStart(6, '0')}`;
  }
  return candidate;
}

export async function listApplications(user: AuthUser, query: ListQuery) {
  const where: Prisma.ApplicationWhereInput = { ...applicationScopeWhere(user) };

  if (query.search) {
    where.OR = [
      { applicationNumber: { contains: query.search, mode: 'insensitive' } },
      { applicantName: { contains: query.search, mode: 'insensitive' } },
    ];
  }
  if (query.status) where.status = query.status;
  if (query.stage) where.stage = query.stage;
  if (query.priority) where.priority = query.priority;
  if (query.assignedOfficerId) where.assignedOfficerId = query.assignedOfficerId;
  if (query.dateFrom || query.dateTo) {
    where.submittedAt = {
      ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
      ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
    };
  }

  const [total, items] = await prisma.$transaction([
    prisma.application.count({ where }),
    prisma.application.findMany({
      where,
      orderBy: [{ priority: 'desc' }, { submittedAt: 'desc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: {
        assignedOfficer: { select: { id: true, name: true } },
        _count: { select: { documents: true } },
      },
    }),
  ]);

  return { total, page: query.page, pageSize: query.pageSize, items };
}

export async function createApplication(user: AuthUser, input: CreateInput) {
  const applicationNumber = await nextApplicationNumber();

  return prisma.$transaction(async (tx) => {
    const application = await tx.application.create({
      data: {
        applicationNumber,
        applicantName: input.applicantName,
        fatherOrHusbandName: input.fatherOrHusbandName,
        phone: input.phone,
        address: input.address,
        jurisdiction: input.jurisdiction,
        purpose: input.purpose,
        occupation: input.occupation,
        declaredAnnualIncome: input.declaredAnnualIncome,
        familyMemberCount: input.familyMemberCount,
        priority: input.priority,
        createdById: user.id,
        assignedOfficerId: input.assignedOfficerId ?? null,
      },
    });

    await recordApplicationEvent(tx, {
      applicationId: application.id,
      userId: user.id,
      action: 'APPLICATION_CREATED',
      newValue: application.applicationNumber,
    });

    if (input.assignedOfficerId) {
      await recordApplicationEvent(tx, {
        applicationId: application.id,
        userId: user.id,
        action: 'OFFICER_ASSIGNED',
        newValue: input.assignedOfficerId,
      });
    }

    return application;
  });
}

export function getApplicationInclude() {
  return {
    createdBy: { select: { id: true, name: true, role: true } },
    assignedOfficer: { select: { id: true, name: true, role: true } },
    documents: { orderBy: { uploadedAt: 'asc' as const } },
    decisions: { orderBy: { createdAt: 'desc' as const }, include: { decidedBy: { select: { id: true, name: true } } } },
  };
}

export async function getApplicationById(id: string) {
  return prisma.application.findUnique({ where: { id }, include: getApplicationInclude() });
}

export async function updateApplication(user: AuthUser, id: string, input: UpdateInput) {
  const existing = await prisma.application.findUnique({ where: { id } });
  if (!existing) return null;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.application.update({
      where: { id },
      data: input,
    });

    if (input.assignedOfficerId !== undefined && input.assignedOfficerId !== existing.assignedOfficerId) {
      await recordApplicationEvent(tx, {
        applicationId: id,
        userId: user.id,
        action: 'OFFICER_ASSIGNED',
        previousValue: existing.assignedOfficerId,
        newValue: input.assignedOfficerId,
      });
    } else {
      await recordApplicationEvent(tx, {
        applicationId: id,
        userId: user.id,
        action: 'APPLICATION_UPDATED',
        previousValue: JSON.stringify(existing),
        newValue: JSON.stringify(input),
      });
    }

    return updated;
  });
}
