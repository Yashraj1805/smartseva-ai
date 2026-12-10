import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import type { DashboardOverview } from '../types';
import { Bar, Card, EmptyState, ErrorState, LoadingState, StatTile } from '../components/Common';
import { PriorityBadge, StageBadge } from '../components/Badges';

export function DashboardPage() {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useQuery<DashboardOverview>({
    queryKey: ['dashboard-overview'],
    queryFn: async () => (await api.get('/api/dashboard/overview')).data,
  });

  if (isLoading) return <LoadingState />;
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />;

  const stageMax = Math.max(1, ...Object.values(data.byStage).map((v) => v ?? 0));

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-navy-900">{t('dashboard.title')}</h1>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <StatTile label={t('dashboard.total')} value={data.total} />
        <StatTile label={t('dashboard.pending')} value={data.pending} tone="warn" />
        <StatTile label={t('dashboard.approved')} value={data.approved} tone="good" />
        <StatTile label={t('dashboard.rejected')} value={data.rejected} tone="bad" />
        <StatTile label={t('dashboard.returned')} value={data.returned} tone="warn" />
        <StatTile label={t('dashboard.needsAttention')} value={data.needsAttention} tone="bad" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-4 lg:col-span-1">
          <h2 className="mb-3 text-sm font-semibold text-navy-800">{t('dashboard.byStage')}</h2>
          <div className="space-y-3">
            {(['RECEIVED', 'DOCUMENT_VERIFICATION', 'REVIEW', 'FINAL_DECISION'] as const).map((stage) => (
              <Bar key={stage} label={t(`stage.${stage}`)} value={data.byStage[stage] ?? 0} max={stageMax} />
            ))}
          </div>
        </Card>

        <Card className="p-4 lg:col-span-1">
          <h2 className="mb-3 text-sm font-semibold text-navy-800">{t('dashboard.priorityQueue')}</h2>
          {data.priorityQueue.length === 0 ? (
            <EmptyState message={t('dashboard.noPriority')} />
          ) : (
            <ul className="space-y-2">
              {data.priorityQueue.map((app) => (
                <li key={app.id}>
                  <Link
                    to={`/applications/${app.id}`}
                    className="flex items-center justify-between rounded-lg border border-slate-100 p-2 text-sm hover:bg-slate-50"
                  >
                    <div>
                      <p className="font-medium text-navy-800">{app.applicantName}</p>
                      <p className="text-xs text-slate-500">{app.applicationNumber}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StageBadge stage={app.stage} />
                      <PriorityBadge priority={app.priority} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-4 lg:col-span-1">
          <h2 className="mb-3 text-sm font-semibold text-navy-800">{t('dashboard.recentActivity')}</h2>
          {data.recentActivity.length === 0 ? (
            <EmptyState message={t('dashboard.noActivity')} />
          ) : (
            <ul className="space-y-2 text-sm">
              {data.recentActivity.map((entry) => (
                <li key={entry.id} className="border-b border-slate-100 pb-2 last:border-0">
                  <p className="text-slate-700">
                    <span className="font-medium text-navy-800">{entry.user?.name ?? 'System'}</span> - {entry.action.replaceAll('_', ' ')}
                  </p>
                  <p className="text-xs text-slate-400">{new Date(entry.createdAt).toLocaleString()}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
