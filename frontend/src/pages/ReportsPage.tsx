import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import type { ApplicationListItem, PaginatedResult } from '../types';
import { Bar, Card, ErrorState, LoadingState } from '../components/Common';

function groupCount<T>(items: T[], keyFn: (item: T) => string): Record<string, number> {
  return items.reduce<Record<string, number>>((acc, item) => {
    const key = keyFn(item);
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});
}

export function ReportsPage() {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useQuery<PaginatedResult<ApplicationListItem>>({
    queryKey: ['reports-applications'],
    queryFn: async () => (await api.get('/api/applications', { params: { page: 1, pageSize: 100 } })).data,
  });

  if (isLoading) return <LoadingState />;
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />;

  const byJurisdiction = groupCount(data.items, (a) => a.jurisdiction);
  const byPurpose = groupCount(data.items, (a) => a.purpose);
  const byOfficer = groupCount(
    data.items.filter((a) => a.assignedOfficer),
    (a) => a.assignedOfficer!.name,
  );
  const returnedCount = data.items.filter((a) => a.status === 'RETURNED').length;
  const returnRate = data.total > 0 ? Math.round((returnedCount / data.total) * 100) : 0;

  const maxJur = Math.max(1, ...Object.values(byJurisdiction));
  const maxPurpose = Math.max(1, ...Object.values(byPurpose));
  const maxOfficer = Math.max(1, ...Object.values(byOfficer));

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-navy-900">{t('reports.title')}</h1>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <h2 className="mb-3 text-sm font-semibold text-navy-800">{t('reports.byJurisdiction')}</h2>
          <div className="space-y-3">
            {Object.entries(byJurisdiction).map(([k, v]) => (
              <Bar key={k} label={k} value={v} max={maxJur} />
            ))}
          </div>
        </Card>
        <Card className="p-4">
          <h2 className="mb-3 text-sm font-semibold text-navy-800">{t('reports.byPurpose')}</h2>
          <div className="space-y-3">
            {Object.entries(byPurpose).map(([k, v]) => (
              <Bar key={k} label={t(`purpose.${k}`)} value={v} max={maxPurpose} />
            ))}
          </div>
        </Card>
        <Card className="p-4 lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold text-navy-800">{t('reports.officerWorkload')}</h2>
          <div className="space-y-3">
            {Object.entries(byOfficer).map(([k, v]) => (
              <Bar key={k} label={k} value={v} max={maxOfficer} />
            ))}
          </div>
        </Card>
      </div>

      <Card className="p-4">
        <h2 className="mb-2 text-sm font-semibold text-navy-800">{t('reports.impactIndicators')}</h2>
        <p className="mb-3 text-xs italic text-slate-500">{t('reports.impactNote')}</p>
        <ul className="grid grid-cols-1 gap-3 text-sm text-slate-700 md:grid-cols-3">
          <li className="rounded-lg bg-slate-50 p-3">
            <p className="font-medium">{t('reports.avgProcessingTime')}</p>
            <p className="text-xs text-slate-500">Submission timestamp to decision timestamp, tracked per application.</p>
          </li>
          <li className="rounded-lg bg-slate-50 p-3">
            <p className="font-medium">{t('reports.backlog')}</p>
            <p className="text-xs text-slate-500">Currently {data.items.filter((a) => a.status === 'PENDING').length} of {data.total} applications are pending in this view.</p>
          </li>
          <li className="rounded-lg bg-slate-50 p-3">
            <p className="font-medium">{t('reports.returnRate')}</p>
            <p className="text-xs text-slate-500">{returnRate}% of applications in this view are currently in RETURNED status.</p>
          </li>
        </ul>
      </Card>
    </div>
  );
}
