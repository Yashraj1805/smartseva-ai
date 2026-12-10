import { useTranslation } from 'react-i18next';
import type { ApplicationStage, ApplicationStatus, DocumentStatus, Priority } from '../types';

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
