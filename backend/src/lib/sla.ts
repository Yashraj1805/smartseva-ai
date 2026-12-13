import type { ApplicationStage, ApplicationStatus, Priority } from '@prisma/client';

/**
 * Demo service-level target for an Income Certificate, in calendar days.
 * Public sources report real e-District turnaround anywhere from ~7 to ~30
 * days (see README section 2), so this is a configurable assumption, not a
 * statutory deadline.
 */
export const SLA_DAYS = 15;

/** Applications this close to (or past) the SLA are flagged on the dashboard. */
export const SLA_WARNING_WINDOW_DAYS = 5;

const DAY_MS = 24 * 60 * 60 * 1000;

export type AttentionReason = 'OVERDUE' | 'NEAR_DEADLINE' | 'HIGH_PRIORITY' | 'RETURNED' | 'READY_FOR_DECISION';

export interface AttentionInput {
  submittedAt: Date;
  priority: Priority;
  status: ApplicationStatus;
  stage: ApplicationStage;
}

export interface AttentionAssessment {
  daysPending: number;
  slaDaysLeft: number;
  score: number;
  reasons: AttentionReason[];
}

/**
 * Ranks an open application by how urgently a worker should look at it.
 * The score is deliberately simple and explainable: every point comes from a
 * reason the UI shows next to the application, so a worker can see *why* it
 * is at the top of their list instead of trusting an opaque ranking.
 */
export function assessAttention(app: AttentionInput, now: Date = new Date()): AttentionAssessment {
  const daysPending = Math.max(0, Math.floor((now.getTime() - app.submittedAt.getTime()) / DAY_MS));
  const slaDaysLeft = SLA_DAYS - daysPending;
  const reasons: AttentionReason[] = [];

  // Time pressure dominates: 10 points at the SLA, and it keeps climbing after.
  let score = (daysPending / SLA_DAYS) * 10;

  if (slaDaysLeft < 0) reasons.push('OVERDUE');
  else if (slaDaysLeft <= SLA_WARNING_WINDOW_DAYS) reasons.push('NEAR_DEADLINE');

  if (app.priority === 'HIGH') {
    score += 6;
    reasons.push('HIGH_PRIORITY');
  } else if (app.priority === 'NORMAL') {
    score += 2;
  }

  // A returned file already waited once; the citizen is waiting on us again.
  if (app.status === 'RETURNED') {
    score += 3;
    reasons.push('RETURNED');
  }

  // Files at the last step need only a decision: quick to clear.
  if (app.stage === 'FINAL_DECISION' && app.status === 'PENDING') {
    score += 2;
    reasons.push('READY_FOR_DECISION');
  }

  return { daysPending, slaDaysLeft, score: Math.round(score * 10) / 10, reasons };
}
