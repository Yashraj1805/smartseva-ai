import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDateTime } from '../lib/format';
import type { DashboardOverview } from '../types';
import { Bar, Card, EmptyState, ErrorState, LoadingState, StatTile } from '../components/Common';
import { AttentionBadge, SlaChip, StageBadge } from '../components/Badges';

export function DashboardPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data, isLoading, isError, refetch } = useQuery<DashboardOverview>({
    queryKey: ['dashboard-overview'],
    queryFn: async () => (await api.get('/api/dashboard/overview')).data,
  });

  if (isLoading) return <LoadingState />;
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />;

  const stageMax = Math.max(1, ...Object.values(data.byStage).map((v) => v ?? 0));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-navy-900">{t('dashboard.greeting', { name: user?.name ?? '' })}</h1>
        <p className="text-sm text-slate-500">{t('dashboard.title')}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <StatTile label={t('dashboard.pending')} value={data.pending} tone="warn" />
        <StatTile label={t('dashboard.needsAttention')} value={data.needsAttention} tone="bad" />
        <StatTile label={t('dashboard.returned')} value={data.returned} tone="warn" />
        <StatTile label={t('dashboard.approved')} value={data.approved} tone="good" />
        <StatTile label={t('dashboard.rejected')} value={data.rejected} tone="bad" />
        <StatTile label={t('dashboard.total')} value={data.total} />
      </div>

      <Card className="p-4 md:p-5">
        <div className="mb-3">
          <h2 className="text-base font-semibold text-navy-900">{t('dashboard.attentionQueue')}</h2>
          <p className="text-xs text-slate-500">{t('dashboard.attentionHint', { days: data.slaDays })}</p>
        </div>
        {data.attentionQueue.length === 0 ? (
          <EmptyState message={t('dashboard.noAttention')} />
        ) : (
          <ol className="divide-y divide-slate-100">
            {data.attentionQueue.map((app, i) => (
              <li key={app.id}>
                <Link
                  to={`/applications/${app.id}`}
                  className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 hover:bg-slate-50 focus-ring"
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                      app.slaDaysLeft < 0 ? 'bg-rose-100 text-rose-700' : 'bg-navy-50 text-navy-700'
                    }`}
                  >
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="font-medium text-navy-900">{app.applicantName}</p>
                      <StageBadge stage={app.stage} />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{app.applicationNumber}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <SlaChip slaDaysLeft={app.slaDaysLeft} daysPending={app.daysPending} />
                      {app.reasons
                        .filter((r) => r !== 'OVERDUE' && r !== 'NEAR_DEADLINE')
                        .map((r) => (
                          <AttentionBadge key={r} reason={r} />
                        ))}
                      {app.reasons.includes('OVERDUE') && <AttentionBadge reason="OVERDUE" />}
                    </div>
                  </div>
                  <span aria-hidden className="hidden text-sm font-medium text-navy-700 sm:inline">
                    {t('dashboard.openFile')} →
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <h2 className="mb-3 text-sm font-semibold text-navy-800">{t('dashboard.byStage')}</h2>
          <div className="space-y-3">
            {(['RECEIVED', 'DOCUMENT_VERIFICATION', 'REVIEW', 'FINAL_DECISION'] as const).map((stage) => (
              <Bar key={stage} label={t(`stage.${stage}`)} value={data.byStage[stage] ?? 0} max={stageMax} />
            ))}
          </div>
        </Card>

        <Card className="p-4">
          <h2 className="mb-3 text-sm font-semibold text-navy-800">{t('dashboard.recentActivity')}</h2>
          {data.recentActivity.length === 0 ? (
            <EmptyState message={t('dashboard.noActivity')} />
          ) : (
            <ul className="space-y-2 text-sm">
              {data.recentActivity.slice(0, 8).map((entry) => (
                <li key={entry.id} className="border-b border-slate-100 pb-2 last:border-0">
                  <p className="text-slate-700">
                    <span className="font-medium text-navy-800">{entry.user?.name ?? 'System'}</span> ·{' '}
                    {t(`auditAction.${entry.action}`, { defaultValue: entry.action.replaceAll('_', ' ') })}
                  </p>
                  <p className="text-xs text-slate-400">{formatDateTime(entry.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
