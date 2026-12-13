import { describe, expect, it } from 'vitest';
import { assessAttention, SLA_DAYS } from '../src/lib/sla.js';

const now = new Date('2026-12-13T12:00:00Z');
const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);
const base = { priority: 'LOW', status: 'PENDING', stage: 'REVIEW' } as const;

describe('assessAttention', () => {
  it('flags an application past the SLA as overdue', () => {
    const r = assessAttention({ ...base, submittedAt: daysAgo(SLA_DAYS + 2) }, now);
    expect(r.daysPending).toBe(SLA_DAYS + 2);
    expect(r.slaDaysLeft).toBe(-2);
    expect(r.reasons).toContain('OVERDUE');
  });

  it('flags an application inside the warning window as near deadline', () => {
    const r = assessAttention({ ...base, submittedAt: daysAgo(SLA_DAYS - 3) }, now);
    expect(r.reasons).toEqual(['NEAR_DEADLINE']);
  });

  it('gives a fresh, low-priority file no reasons', () => {
    const r = assessAttention({ ...base, submittedAt: daysAgo(1) }, now);
    expect(r.reasons).toEqual([]);
  });

  it('ranks an older file above a newer one, all else equal', () => {
    const older = assessAttention({ ...base, submittedAt: daysAgo(9) }, now);
    const newer = assessAttention({ ...base, submittedAt: daysAgo(2) }, now);
    expect(older.score).toBeGreaterThan(newer.score);
  });

  it('explains every bonus it adds', () => {
    const r = assessAttention(
      { submittedAt: daysAgo(1), priority: 'HIGH', status: 'RETURNED', stage: 'FINAL_DECISION' },
      now,
    );
    expect(r.reasons).toEqual(['HIGH_PRIORITY', 'RETURNED']);
    // READY_FOR_DECISION applies only to PENDING files.
    const ready = assessAttention({ ...base, stage: 'FINAL_DECISION', submittedAt: daysAgo(1) }, now);
    expect(ready.reasons).toEqual(['READY_FOR_DECISION']);
  });

  it('never reports negative days pending for a future timestamp', () => {
    expect(assessAttention({ ...base, submittedAt: daysAgo(-1) }, now).daysPending).toBe(0);
  });
});
