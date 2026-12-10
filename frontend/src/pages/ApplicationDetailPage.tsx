import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { ApplicationDetail } from '../types';
import { Card, ErrorState, LoadingState } from '../components/Common';
import { PriorityBadge, StageBadge, StatusBadge } from '../components/Badges';
import { OverviewTab } from '../features/application-detail/OverviewTab';
import { DocumentsTab } from '../features/application-detail/DocumentsTab';
import { AIAssistanceTab } from '../features/application-detail/AIAssistanceTab';
import { HistoryTab } from '../features/application-detail/HistoryTab';

type TabKey = 'overview' | 'documents' | 'ai' | 'history';

export function ApplicationDetailPage() {
  const { id = '' } = useParams();
  const { t } = useTranslation();
  const { user } = useAuth();
  const [tab, setTab] = useState<TabKey>('overview');

  const { data, isLoading, isError, refetch } = useQuery<{ application: ApplicationDetail }>({
    queryKey: ['application', id],
    queryFn: async () => (await api.get(`/api/applications/${id}`)).data,
  });

  if (isLoading) return <LoadingState />;
  if (isError || !data) return <ErrorState message={t('detail.notFound')} onRetry={() => refetch()} />;

  const application = data.application;
  const canAct = user?.role === 'ADMIN' || (user?.role === 'OFFICER' && application.assignedOfficer?.id === user.id);

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'overview', label: t('detail.tabs.overview') },
    { key: 'documents', label: t('detail.tabs.documents') },
    { key: 'ai', label: t('detail.tabs.ai') },
    { key: 'history', label: t('detail.tabs.history') },
  ];

  return (
    <div className="space-y-4">
      <Link to="/applications" className="text-sm text-navy-700 hover:underline">
        &larr; {t('detail.backToList')}
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900">{application.applicantName}</h1>
          <p className="text-sm text-slate-500">{application.applicationNumber}</p>
        </div>
        <div className="flex gap-2">
          <StageBadge stage={application.stage} />
          <StatusBadge status={application.status} />
          <PriorityBadge priority={application.priority} />
        </div>
      </div>

      <Card className="p-0">
        <div className="flex border-b border-slate-200 px-2">
          {tabs.map((tb) => (
            <button
              key={tb.key}
              onClick={() => setTab(tb.key)}
              className={`px-4 py-3 text-sm font-medium transition-colors ${
                tab === tb.key ? 'border-b-2 border-navy-700 text-navy-800' : 'text-slate-500 hover:text-navy-700'
              }`}
            >
              {tb.label}
            </button>
          ))}
        </div>
        <div className="p-5">
          {tab === 'overview' && <OverviewTab application={application} canAct={canAct} onChanged={refetch} />}
          {tab === 'documents' && <DocumentsTab application={application} canAct={canAct} onChanged={refetch} />}
          {tab === 'ai' && <AIAssistanceTab application={application} canAct={canAct} />}
          {tab === 'history' && <HistoryTab applicationId={application.id} />}
        </div>
      </Card>
    </div>
  );
}
