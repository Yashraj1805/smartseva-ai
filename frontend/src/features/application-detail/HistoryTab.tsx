import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import type { HistoryEntry } from '../../types';
import { EmptyState, ErrorState, LoadingState } from '../../components/Common';

export function HistoryTab({ applicationId }: { applicationId: string }) {
  const { t } = useTranslation();
  const { data, isLoading, isError } = useQuery<{ history: HistoryEntry[] }>({
    queryKey: ['application-history', applicationId],
    queryFn: async () => (await api.get(`/api/applications/${applicationId}/history`)).data,
  });

  if (isLoading) return <LoadingState />;
  if (isError || !data) return <ErrorState />;
  if (data.history.length === 0) return <EmptyState message={t('history.noHistory')} />;

  // Stage/status values are stored as enum codes; show them in the UI language.
  const label = (value: string) =>
    t(`stage.${value}`, { defaultValue: t(`status.${value}`, { defaultValue: t(`docStatus.${value}`, { defaultValue: value }) }) });

  return (
    <ol className="relative space-y-4 border-l border-slate-200 pl-4">
      {data.history.map((entry) => (
        <li key={entry.id} className="relative">
          <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-navy-600" />
          <p className="text-sm font-medium text-navy-800">
            {t(`auditAction.${entry.action}`, { defaultValue: entry.action.replaceAll('_', ' ') })}
          </p>
          <p className="text-xs text-slate-500">
            {entry.user.name} ({entry.user.role}) &middot; {formatDateTime(entry.createdAt)}
          </p>
          {entry.reason && <p className="mt-1 text-sm text-slate-700">{entry.reason}</p>}
          {(entry.previousValue || entry.newValue) && (
            <p className="mt-1 text-xs text-slate-500">
              {entry.previousValue && <span>{label(entry.previousValue)} &rarr; </span>}
              {entry.newValue && label(entry.newValue)}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
