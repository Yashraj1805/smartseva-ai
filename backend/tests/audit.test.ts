import { describe, expect, it, vi } from 'vitest';
import { recordApplicationEvent, recordSystemEvent } from '../src/lib/audit.js';

function fakeTx() {
  return {
    applicationHistory: { create: vi.fn() },
    auditLog: { create: vi.fn() },
  } as any;
}

describe('recordApplicationEvent', () => {
  it('writes the event to both ApplicationHistory and AuditLog so the two never drift apart', async () => {
    const tx = fakeTx();

    await recordApplicationEvent(tx, {
      applicationId: 'app-1',
      userId: 'user-1',
      action: 'APPLICATION_RETURNED',
      previousValue: 'REVIEW',
      newValue: 'DOCUMENT_VERIFICATION',
      reason: 'Missing income proof',
    });

    expect(tx.applicationHistory.create).toHaveBeenCalledWith({
      data: {
        applicationId: 'app-1',
        userId: 'user-1',
        action: 'APPLICATION_RETURNED',
        previousValue: 'REVIEW',
        newValue: 'DOCUMENT_VERIFICATION',
        reason: 'Missing income proof',
      },
    });

    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: {
        userId: 'user-1',
        action: 'APPLICATION_RETURNED',
        entityType: 'Application',
        entityId: 'app-1',
        applicationId: 'app-1',
        previousValue: 'REVIEW',
        newValue: 'DOCUMENT_VERIFICATION',
        reason: 'Missing income proof',
      },
    });
  });
});

describe('recordSystemEvent', () => {
  it('writes a system-level event (e.g. login) only to AuditLog, not to the application timeline', async () => {
    const tx = fakeTx();

    await recordSystemEvent(tx, {
      userId: 'user-1',
      action: 'LOGIN',
      entityType: 'User',
      entityId: 'user-1',
    });

    expect(tx.auditLog.create).toHaveBeenCalledTimes(1);
    expect(tx.applicationHistory.create).not.toHaveBeenCalled();
  });
});
