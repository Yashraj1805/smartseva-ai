import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/format';
import { Card, EmptyState, ErrorState, LoadingState, Pagination } from '../components/Common';

interface AuditLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  applicationId: string | null;
  previousValue: string | null;
  newValue: string | null;
  reason: string | null;
  createdAt: string;
  user: { id: string; name: string; role: string };
}

const PAGE_SIZE = 20;

export function AuditLogPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, refetch } = useQuery<{ total: number; items: AuditLogEntry[] }>({
    queryKey: ['audit-logs', page],
    queryFn: async () => (await api.get('/api/audit-logs', { params: { page, pageSize: PAGE_SIZE } })).data,
  });

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-navy-900">{t('nav.auditLog')}</h1>
      <Card className="overflow-hidden">
        {isLoading ? (
          <LoadingState />
        ) : isError || !data ? (
          <ErrorState onRetry={() => refetch()} />
        ) : data.items.length === 0 ? (
          <EmptyState message={t('history.noHistory')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Reason</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((entry) => (
                  <tr key={entry.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3 text-slate-500">{formatDateTime(entry.createdAt)}</td>
                    <td className="px-4 py-3 text-navy-800">
                      {entry.user.name} <span className="text-xs text-slate-400">({entry.user.role})</span>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-700">{t(`auditAction.${entry.action}`, { defaultValue: entry.action.replaceAll('_', ' ') })}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {entry.entityType}
                      {entry.entityId ? ` #${entry.entityId.slice(0, 8)}` : ''}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{entry.reason ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />}
      </Card>
    </div>
  );
}
