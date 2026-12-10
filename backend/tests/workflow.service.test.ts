import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  return {
    application: {
      findUnique: vi.fn(),
      update: vi.fn(),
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
});

describe('transitionApplication', () => {
  it('advances RECEIVED -> DOCUMENT_VERIFICATION without requiring documents', async () => {
    mocks.application.findUnique.mockResolvedValue({ id: 'a1', stage: 'RECEIVED', status: 'PENDING' });
    mocks.application.update.mockResolvedValue({ id: 'a1', stage: 'DOCUMENT_VERIFICATION', status: 'PENDING' });

    const result = await transitionApplication('officer-1', 'a1', 'ADVANCE');

    expect(result.stage).toBe('DOCUMENT_VERIFICATION');
    expect(mocks.application.update).toHaveBeenCalledWith({
      where: { id: 'a1' },
      data: { stage: 'DOCUMENT_VERIFICATION', status: 'PENDING', returnReason: null },
    });
  });

  it('blocks DOCUMENT_VERIFICATION -> REVIEW when required documents are not all verified', async () => {
    mocks.application.findUnique.mockResolvedValue({ id: 'a1', stage: 'DOCUMENT_VERIFICATION', status: 'PENDING' });
    mocks.workflowStage.findUnique.mockResolvedValue({ requiredDocuments: ['AADHAAR', 'INCOME_PROOF'] });
    mocks.document.findMany.mockResolvedValue([{ type: 'AADHAAR', status: 'VERIFIED' }]);

    await expect(transitionApplication('officer-1', 'a1', 'ADVANCE')).rejects.toBeInstanceOf(WorkflowError);
    expect(mocks.application.update).not.toHaveBeenCalled();
  });

  it('allows DOCUMENT_VERIFICATION -> REVIEW once every required document is verified', async () => {
    mocks.application.findUnique.mockResolvedValue({ id: 'a1', stage: 'DOCUMENT_VERIFICATION', status: 'PENDING' });
    mocks.workflowStage.findUnique.mockResolvedValue({ requiredDocuments: ['AADHAAR', 'INCOME_PROOF'] });
    mocks.document.findMany.mockResolvedValue([
      { type: 'AADHAAR', status: 'VERIFIED' },
      { type: 'INCOME_PROOF', status: 'VERIFIED' },
    ]);
    mocks.application.update.mockResolvedValue({ id: 'a1', stage: 'REVIEW', status: 'PENDING' });

    const result = await transitionApplication('officer-1', 'a1', 'ADVANCE');
    expect(result.stage).toBe('REVIEW');
  });

  it('rejects an invalid transition from FINAL_DECISION via ADVANCE', async () => {
    mocks.application.findUnique.mockResolvedValue({ id: 'a1', stage: 'FINAL_DECISION', status: 'PENDING' });

    await expect(transitionApplication('officer-1', 'a1', 'ADVANCE')).rejects.toBeInstanceOf(WorkflowError);
  });

  it('requires a reason to RETURN and resets stage to DOCUMENT_VERIFICATION', async () => {
    mocks.application.findUnique.mockResolvedValue({ id: 'a1', stage: 'REVIEW', status: 'PENDING' });
    mocks.application.update.mockResolvedValue({ id: 'a1', stage: 'DOCUMENT_VERIFICATION', status: 'RETURNED' });

    const result = await transitionApplication('officer-1', 'a1', 'RETURN', 'Income proof is unclear');
    expect(result.status).toBe('RETURNED');
    expect(mocks.applicationHistory.create).toHaveBeenCalled();
  });

  it('refuses to transition an application that already has a final decision', async () => {
    mocks.application.findUnique.mockResolvedValue({ id: 'a1', stage: 'FINAL_DECISION', status: 'APPROVED' });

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
    mocks.application.update.mockResolvedValue({ id: 'a1', status: 'APPROVED' });

    const result = await decideApplication('officer-1', 'a1', 'APPROVED', undefined, true);

    expect(result.application.status).toBe('APPROVED');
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
});
