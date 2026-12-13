import { useTranslation } from 'react-i18next';
import type { ApplicationStage, ApplicationStatus, AttentionReason, DocumentStatus, Priority } from '../types';

const ATTENTION_STYLES: Record<AttentionReason, string> = {
  OVERDUE: 'bg-rose-600 text-white border-rose-600',
  NEAR_DEADLINE: 'bg-amber-100 text-amber-900 border-amber-300',
  HIGH_PRIORITY: 'bg-rose-50 text-rose-800 border-rose-200',
  RETURNED: 'bg-orange-50 text-orange-800 border-orange-200',
  READY_FOR_DECISION: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

/** Why an application is in the "attend to these first" queue. */
export function AttentionBadge({ reason }: { reason: AttentionReason }) {
  const { t } = useTranslation();
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${ATTENTION_STYLES[reason]}`}>
      {t(`attention.${reason}`)}
    </span>
  );
}

/**
 * Time against the service target, worded for the worker: days still left,
 * or how far past the target the file already is.
 */
export function SlaChip({ slaDaysLeft, daysPending }: { slaDaysLeft: number; daysPending: number }) {
  const { t } = useTranslation();
  const tone =
    slaDaysLeft < 0 ? 'text-rose-700' : slaDaysLeft <= 5 ? 'text-amber-800' : 'text-slate-600';
  return (
    <span className={`text-xs font-medium ${tone}`}>
      {t('sla.daysPending', { count: daysPending })} ·{' '}
      {slaDaysLeft < 0 ? t('sla.overdueBy', { count: -slaDaysLeft }) : t('sla.daysLeft', { count: slaDaysLeft })}
    </span>
  );
}

const STATUS_STYLES: Record<ApplicationStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-800 border-amber-200',
  RETURNED: 'bg-orange-100 text-orange-800 border-orange-200',
  APPROVED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  REJECTED: 'bg-rose-100 text-rose-800 border-rose-200',
};

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  const { t } = useTranslation();
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}>
      {t(`status.${status}`)}
    </span>
  );
}

const PRIORITY_STYLES: Record<Priority, string> = {
  LOW: 'bg-slate-100 text-slate-700 border-slate-200',
  NORMAL: 'bg-navy-50 text-navy-700 border-navy-200',
  HIGH: 'bg-rose-100 text-rose-800 border-rose-200',
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  const { t } = useTranslation();
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${PRIORITY_STYLES[priority]}`}>
      {t(`priority.${priority}`)}
    </span>
  );
}

export function StageBadge({ stage }: { stage: ApplicationStage }) {
  const { t } = useTranslation();
  return (
    <span className="inline-flex items-center rounded-full border border-navy-200 bg-navy-50 px-2.5 py-0.5 text-xs font-medium text-navy-700">
      {t(`stage.${stage}`)}
    </span>
  );
}

const DOC_STATUS_STYLES: Record<DocumentStatus, string> = {
  PENDING: 'bg-slate-100 text-slate-700 border-slate-200',
  VERIFIED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  REJECTED: 'bg-rose-100 text-rose-800 border-rose-200',
  MISSING: 'bg-orange-100 text-orange-800 border-orange-200',
};

export function DocStatusBadge({ status }: { status: DocumentStatus }) {
  const { t } = useTranslation();
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${DOC_STATUS_STYLES[status]}`}>
      {t(`docStatus.${status}`)}
    </span>
  );
}
