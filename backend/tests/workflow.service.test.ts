import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  return {
    application: {
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      updateMany: vi.fn(),
    },
    document: { findMany: vi.fn() },
    workflowStage: { findUnique: vi.fn() },
    decision: { create: vi.fn() },
    applicationHistory: { create: vi.fn() },
    auditLog: { create: vi.fn() },
  };
});

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    ...mocks,
    $transaction: async (fn: any) => fn(mocks),
  },
}));

const { transitionApplication, decideApplication, WorkflowError } = await import('../src/modules/workflow/service.js');

beforeEach(() => {
  vi.clearAllMocks();
  mocks.application.updateMany.mockResolvedValue({ count: 1 });
});

describe('transitionApplication', () => {
  it('advances RECEIVED -> DOCUMENT_VERIFICATION without requiring documents', async () => {
    mocks.application.findUnique.mockResolvedValue({ id: 'a1', stage: 'RECEIVED', status: 'PENDING' });
    mocks.application.findUniqueOrThrow.mockResolvedValue({ id: 'a1', stage: 'DOCUMENT_VERIFICATION', status: 'PENDING' });

    const result = await transitionApplication('officer-1', 'a1', 'ADVANCE');

    expect(result.stage).toBe('DOCUMENT_VERIFICATION');
    expect(mocks.application.updateMany).toHaveBeenCalledWith({
      where: { id: 'a1', stage: 'RECEIVED', status: { notIn: ['APPROVED', 'REJECTED'] } },
      data: { stage: 'DOCUMENT_VERIFICATION', status: 'PENDING', returnReason: null },
    });
  });

  it('blocks DOCUMENT_VERIFICATION -> REVIEW when required documents are not all verified', async () => {
    mocks.application.findUnique.mockResolvedValue({ id: 'a1', stage: 'DOCUMENT_VERIFICATION', status: 'PENDING' });
    mocks.workflowStage.findUnique.mockResolvedValue({ requiredDocuments: ['AADHAAR', 'INCOME_PROOF'] });
    mocks.document.findMany.mockResolvedValue([{ type: 'AADHAAR', status: 'VERIFIED' }]);

    await expect(transitionApplication('officer-1', 'a1', 'ADVANCE')).rejects.toBeInstanceOf(WorkflowError);
    expect(mocks.application.updateMany).not.toHaveBeenCalled();
  });

  it('allows DOCUMENT_VERIFICATION -> REVIEW once every required document is verified', async () => {
    mocks.application.findUnique.mockResolvedValue({ id: 'a1', stage: 'DOCUMENT_VERIFICATION', status: 'PENDING' });
    mocks.workflowStage.findUnique.mockResolvedValue({ requiredDocuments: ['AADHAAR', 'INCOME_PROOF'] });
    mocks.document.findMany.mockResolvedValue([
      { type: 'AADHAAR', status: 'VERIFIED' },
      { type: 'INCOME_PROOF', status: 'VERIFIED' },
    ]);
    mocks.application.findUniqueOrThrow.mockResolvedValue({ id: 'a1', stage: 'REVIEW', status: 'PENDING' });

    const result = await transitionApplication('officer-1', 'a1', 'ADVANCE');
    expect(result.stage).toBe('REVIEW');
  });

  it('rejects an invalid transition from FINAL_DECISION via ADVANCE', async () => {
    mocks.application.findUnique.mockResolvedValue({ id: 'a1', stage: 'FINAL_DECISION', status: 'PENDING' });

    await expect(transitionApplication('officer-1', 'a1', 'ADVANCE')).rejects.toBeInstanceOf(WorkflowError);
  });

  it('requires a reason to RETURN and resets stage to DOCUMENT_VERIFICATION', async () => {
    mocks.application.findUnique.mockResolvedValue({ id: 'a1', stage: 'REVIEW', status: 'PENDING' });
    mocks.application.findUniqueOrThrow.mockResolvedValue({ id: 'a1', stage: 'DOCUMENT_VERIFICATION', status: 'RETURNED' });

    const result = await transitionApplication('officer-1', 'a1', 'RETURN', 'Income proof is unclear');
    expect(result.status).toBe('RETURNED');
    expect(mocks.applicationHistory.create).toHaveBeenCalled();
  });

  it('refuses to transition an application that already has a final decision', async () => {
    mocks.application.findUnique.mockResolvedValue({ id: 'a1', stage: 'FINAL_DECISION', status: 'APPROVED' });

    await expect(transitionApplication('officer-1', 'a1', 'ADVANCE')).rejects.toBeInstanceOf(WorkflowError);
  });

  it('raises a conflict if the application changed between the read and the transactional write (race condition)', async () => {
    // Simulates a concurrent request having already moved/decided the
    // application between the initial read and this transaction running.
    mocks.application.findUnique.mockResolvedValue({ id: 'a1', stage: 'RECEIVED', status: 'PENDING' });
    mocks.application.updateMany.mockResolvedValue({ count: 0 });

    await expect(transitionApplication('officer-1', 'a1', 'ADVANCE')).rejects.toBeInstanceOf(WorkflowError);
  });
});

describe('decideApplication', () => {
  it('rejects a decision unless the application is at FINAL_DECISION', async () => {
    mocks.application.findUnique.mockResolvedValue({ id: 'a1', stage: 'REVIEW', status: 'PENDING' });

    await expect(decideApplication('officer-1', 'a1', 'APPROVED', undefined, false)).rejects.toBeInstanceOf(
      WorkflowError,
    );
  });

  it('records an approval decision and updates application status', async () => {
    mocks.application.findUnique.mockResolvedValue({ id: 'a1', stage: 'FINAL_DECISION', status: 'PENDING' });
    mocks.decision.create.mockResolvedValue({ id: 'd1', outcome: 'APPROVED' });
    mocks.application.findUniqueOrThrow.mockResolvedValue({ id: 'a1', status: 'APPROVED' });

    const result = await decideApplication('officer-1', 'a1', 'APPROVED', undefined, true);

    expect(result.application.status).toBe('APPROVED');
    expect(mocks.application.updateMany).toHaveBeenCalledWith({
      where: { id: 'a1', stage: 'FINAL_DECISION', status: { notIn: ['APPROVED', 'REJECTED'] } },
      data: { status: 'APPROVED', decidedAt: expect.any(Date), rejectReason: null },
    });
    expect(mocks.decision.create).toHaveBeenCalledWith({
      data: { applicationId: 'a1', decidedById: 'officer-1', outcome: 'APPROVED', reason: undefined, usedAiDraft: true },
    });
  });

  it('prevents a second decision once one has already been made', async () => {
    mocks.application.findUnique.mockResolvedValue({ id: 'a1', stage: 'FINAL_DECISION', status: 'REJECTED' });

    await expect(decideApplication('officer-1', 'a1', 'APPROVED', undefined, false)).rejects.toBeInstanceOf(
      WorkflowError,
    );
    expect(mocks.decision.create).not.toHaveBeenCalled();
  });

  it('raises a conflict (not a 500) when two decisions race past the pre-transaction read', async () => {
    // Both requests read status: PENDING before either commits; the
    // conditional updateMany guard inside the transaction is what actually
    // serializes them - only the first should get count: 1.
    mocks.application.findUnique.mockResolvedValue({ id: 'a1', stage: 'FINAL_DECISION', status: 'PENDING' });
    mocks.application.updateMany.mockResolvedValue({ count: 0 });

    await expect(decideApplication('officer-1', 'a1', 'APPROVED', undefined, false)).rejects.toBeInstanceOf(
      WorkflowError,
    );
    expect(mocks.decision.create).not.toHaveBeenCalled();
  });

  it('raises a conflict (not a 500) and creates no Decision when the stage changed concurrently (e.g. a RETURN) between the read and the transactional write', async () => {
    // The initial read sees FINAL_DECISION/PENDING, but between that read and
    // this transaction running, a concurrent RETURN moved the application
    // back to DOCUMENT_VERIFICATION. The conditional updateMany's `stage:
    // 'FINAL_DECISION'` clause is what catches this - without it, the guard
    // would only check status and incorrectly let a stale-stage decision
    // through.
    mocks.application.findUnique.mockResolvedValue({ id: 'a1', stage: 'FINAL_DECISION', status: 'PENDING' });
    mocks.application.updateMany.mockResolvedValue({ count: 0 });

    await expect(decideApplication('officer-1', 'a1', 'APPROVED', undefined, false)).rejects.toBeInstanceOf(
      WorkflowError,
    );
    expect(mocks.application.updateMany).toHaveBeenCalledWith({
      where: { id: 'a1', stage: 'FINAL_DECISION', status: { notIn: ['APPROVED', 'REJECTED'] } },
      data: { status: 'APPROVED', decidedAt: expect.any(Date), rejectReason: null },
    });
    expect(mocks.decision.create).not.toHaveBeenCalled();
  });
});
