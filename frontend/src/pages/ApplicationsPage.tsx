import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';
import type { ApplicationListItem, PaginatedResult } from '../types';
import { Card, EmptyState, ErrorState, LoadingState, Pagination } from '../components/Common';
import { PriorityBadge, StageBadge, StatusBadge } from '../components/Badges';

const PAGE_SIZE = 10;

export function ApplicationsPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [stage, setStage] = useState('');
  const [priority, setPriority] = useState('');

  const { data, isLoading, isError, refetch } = useQuery<PaginatedResult<ApplicationListItem>>({
    queryKey: ['applications', page, search, status, stage, priority],
    queryFn: async () =>
      (
        await api.get('/api/applications', {
          params: { page, pageSize: PAGE_SIZE, search: search || undefined, status: status || undefined, stage: stage || undefined, priority: priority || undefined },
        })
      ).data,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-navy-900">{t('applications.title')}</h1>
        <Link
          to="/applications/new"
          className="rounded-lg bg-navy-700 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 focus-ring"
        >
          + {t('applications.newApplication')}
        </Link>
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <input
            placeholder={t('common.search')}
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus-ring md:col-span-2"
          />
          <select
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus-ring"
          >
            <option value="">{t('applications.allStatuses')}</option>
            {['PENDING', 'RETURNED', 'APPROVED', 'REJECTED'].map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`)}
              </option>
            ))}
          </select>
          <select
            value={stage}
            onChange={(e) => {
              setPage(1);
              setStage(e.target.value);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus-ring"
          >
            <option value="">{t('applications.allStages')}</option>
            {['RECEIVED', 'DOCUMENT_VERIFICATION', 'REVIEW', 'FINAL_DECISION'].map((s) => (
              <option key={s} value={s}>
                {t(`stage.${s}`)}
              </option>
            ))}
          </select>
          <select
            value={priority}
            onChange={(e) => {
              setPage(1);
              setPriority(e.target.value);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus-ring"
          >
            <option value="">{t('applications.allPriorities')}</option>
            {['LOW', 'NORMAL', 'HIGH'].map((p) => (
              <option key={p} value={p}>
                {t(`priority.${p}`)}
              </option>
            ))}
          </select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <LoadingState />
        ) : isError || !data ? (
          <ErrorState onRetry={() => refetch()} />
        ) : data.items.length === 0 ? (
          <EmptyState message={t('common.noResults')} />
        ) : (
          <>
          {/* Phones: one tappable card per file instead of a sideways-scrolling table. */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {data.items.map((app) => (
              <li key={app.id}>
                <Link to={`/applications/${app.id}`} className="block px-4 py-3 active:bg-slate-50">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-navy-900">{app.applicantName}</p>
                      <p className="text-xs text-slate-500">
                        {app.applicationNumber} · {formatDate(app.submittedAt)}
                      </p>
                    </div>
                    <PriorityBadge priority={app.priority} />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <StageBadge stage={app.stage} />
                    <StatusBadge status={app.status} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">{t('applications.applicationNumber')}</th>
                  <th className="px-4 py-3">{t('applications.applicant')}</th>
                  <th className="px-4 py-3">{t('applications.stage')}</th>
                  <th className="px-4 py-3">{t('applications.status')}</th>
                  <th className="px-4 py-3">{t('applications.priority')}</th>
                  <th className="px-4 py-3">{t('applications.assignedOfficer')}</th>
                  <th className="px-4 py-3">{t('applications.submitted')}</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((app) => (
                  <tr key={app.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link to={`/applications/${app.id}`} className="font-medium text-navy-700 hover:underline">
                        {app.applicationNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{app.applicantName}</td>
                    <td className="px-4 py-3">
                      <StageBadge stage={app.stage} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={app.status} />
                    </td>
                    <td className="px-4 py-3">
                      <PriorityBadge priority={app.priority} />
                    </td>
                    <td className="px-4 py-3 text-slate-600">{app.assignedOfficer?.name ?? t('applications.unassigned')}</td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(app.submittedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
        {data && <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />}
      </Card>
    </div>
  );
}
