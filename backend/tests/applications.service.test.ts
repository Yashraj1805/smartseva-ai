import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  application: {
    count: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  applicationHistory: { create: vi.fn() },
  auditLog: { create: vi.fn() },
}));

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    ...mocks,
    $transaction: async (fn: any) => fn(mocks),
  },
}));

const { createApplication } = await import('../src/modules/applications/service.js');

beforeEach(() => {
  vi.clearAllMocks();
});

describe('createApplication', () => {
  it('generates a sequential application number and records APPLICATION_CREATED in history', async () => {
    mocks.application.count.mockResolvedValue(4);
    mocks.application.findUnique.mockResolvedValue(null); // number not already taken
    mocks.application.create.mockResolvedValue({ id: 'app-1', applicationNumber: `INC-UP-${new Date().getFullYear()}-000005` });

    const user = { id: 'officer-1', role: 'OFFICER' as const, jurisdiction: 'Lucknow Sadar Tehsil' };
    const result = await createApplication(user, {
      applicantName: 'Test Applicant',
      fatherOrHusbandName: 'Test Father',
      phone: '9876543210',
      address: '1 Test Road',
      jurisdiction: 'Lucknow Sadar Tehsil',
      purpose: 'OTHER',
      occupation: 'Farmer',
      declaredAnnualIncome: 60000,
      familyMemberCount: 3,
      priority: 'NORMAL',
    });

    expect(result.applicationNumber).toMatch(/^INC-UP-\d{4}-\d{6}$/);
    expect(mocks.application.create).toHaveBeenCalledTimes(1);
    expect(mocks.applicationHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ action: 'APPLICATION_CREATED' }) }),
    );
    expect(mocks.auditLog.create).toHaveBeenCalled();
  });

  it('also logs OFFICER_ASSIGNED history when the application is created with an assigned officer', async () => {
    mocks.application.count.mockResolvedValue(0);
    mocks.application.findUnique.mockResolvedValue(null);
    mocks.application.create.mockResolvedValue({ id: 'app-2', applicationNumber: 'INC-UP-2026-000001' });

    const user = { id: 'admin-1', role: 'ADMIN' as const, jurisdiction: 'Uttar Pradesh (State)' };
    await createApplication(user, {
      applicantName: 'Another Applicant',
      fatherOrHusbandName: 'Father',
      phone: '9876543211',
      address: 'Address',
      jurisdiction: 'Varanasi Sadar Tehsil',
      purpose: 'SCHOLARSHIP',
      occupation: 'Student',
      declaredAnnualIncome: 40000,
      familyMemberCount: 4,
      priority: 'HIGH',
      assignedOfficerId: '11111111-1111-1111-1111-111111111111',
    });

    const historyActions = mocks.applicationHistory.create.mock.calls.map((call: any) => call[0].data.action);
    expect(historyActions).toContain('OFFICER_ASSIGNED');
  });
});
