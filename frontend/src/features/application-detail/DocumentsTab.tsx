import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api, extractErrorMessage } from '../../lib/api';
import type { ApplicationDetail, DocumentType } from '../../types';
import { Card, EmptyState } from '../../components/Common';
import { DocStatusBadge } from '../../components/Badges';

const DOC_TYPES: DocumentType[] = ['AADHAAR', 'RESIDENCE_PROOF', 'INCOME_PROOF', 'AFFIDAVIT', 'PHOTO', 'OTHER'];

export function DocumentsTab({
  application,
  canAct,
  onChanged,
}: {
  application: ApplicationDetail;
  canAct: boolean;
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  const [newType, setNewType] = useState<DocumentType>('AADHAAR');
  const [newFileName, setNewFileName] = useState('');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data: stagesData } = useQuery<{ stages: Array<{ key: string; requiredDocuments: DocumentType[] }> }>({
    queryKey: ['workflow-stages'],
    queryFn: async () => (await api.get('/api/workflow-stages')).data,
  });
  const checklist = stagesData?.stages.find((s) => s.key === 'DOCUMENT_VERIFICATION')?.requiredDocuments ?? [];

  const addMutation = useMutation({
    mutationFn: () => api.post(`/api/applications/${application.id}/documents`, { type: newType, fileName: newFileName }),
    onSuccess: () => {
      setNewFileName('');
      onChanged();
    },
    onError: (err) => setError(extractErrorMessage(err, t('common.error'))),
  });

  const verifyMutation = useMutation({
    mutationFn: ({ docId, status, remarks: r }: { docId: string; status: 'VERIFIED' | 'REJECTED' | 'MISSING'; remarks?: string }) =>
      api.patch(`/api/applications/${application.id}/documents/${docId}`, { status, remarks: r }),
    onSuccess: () => {
      setRejectingId(null);
      setRemarks('');
      onChanged();
    },
    onError: (err) => setError(extractErrorMessage(err, t('common.error'))),
  });

  const presentTypes = new Set(application.documents.map((d) => d.type));

  return (
    <div className="space-y-6">
      <div>
        <h3 className="mb-2 text-sm font-semibold text-navy-800">{t('documents.checklistTitle')}</h3>
        <div className="flex flex-wrap gap-2">
          {checklist.map((type) => (
            <span
              key={type}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                presentTypes.has(type) ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-orange-200 bg-orange-50 text-orange-700'
              }`}
            >
              {t(`docType.${type}`)} {presentTypes.has(type) ? '✓' : '—'}
            </span>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-navy-800">{t('applications.documents')}</h3>
        {application.documents.length === 0 ? (
          <EmptyState message={t('documents.noDocuments')} />
        ) : (
          <div className="space-y-2">
            {application.documents.map((doc) => (
              <Card key={doc.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <div>
                  <p className="text-sm font-medium text-slate-800">{t(`docType.${doc.type}`)}</p>
                  <p className="text-xs text-slate-500">{doc.fileName}</p>
                  {doc.remarks && <p className="text-xs text-rose-600">{doc.remarks}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <DocStatusBadge status={doc.status} />
                  {canAct && doc.status !== 'VERIFIED' && (
                    <button
                      onClick={() => verifyMutation.mutate({ docId: doc.id, status: 'VERIFIED' })}
                      className="rounded-lg border border-emerald-300 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                    >
                      {t('documents.verify')}
                    </button>
                  )}
                  {canAct && doc.status !== 'REJECTED' && rejectingId !== doc.id && (
                    <button
                      onClick={() => setRejectingId(doc.id)}
                      className="rounded-lg border border-rose-300 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                    >
                      {t('documents.reject')}
                    </button>
                  )}
                </div>
                {rejectingId === doc.id && (
                  <div className="w-full space-y-2 pt-2">
                    <input
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder={t('documents.remarks')}
                      className="input"
                    />
                    <div className="flex gap-2">
                      <button
                        disabled={!remarks.trim()}
                        onClick={() => verifyMutation.mutate({ docId: doc.id, status: 'REJECTED', remarks })}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        {t('common.submit')}
                      </button>
                      <button onClick={() => setRejectingId(null)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs">
                        {t('common.cancel')}
                      </button>
                    </div>
                    {!remarks.trim() && <p className="text-xs text-rose-600">{t('documents.remarksRequiredOnReject')}</p>}
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>

      {canAct && (
        <div className="border-t border-slate-200 pt-4">
          <h3 className="mb-2 text-sm font-semibold text-navy-800">{t('documents.addDocument')}</h3>
          <div className="flex flex-wrap items-end gap-2">
            <select value={newType} onChange={(e) => setNewType(e.target.value as DocumentType)} className="input w-auto">
              {DOC_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(`docType.${type}`)}
                </option>
              ))}
            </select>
            <input
              value={newFileName}
              onChange={(e) => setNewFileName(e.target.value)}
              placeholder={t('documents.fileName')}
              className="input w-64"
            />
            <button
              disabled={!newFileName.trim() || addMutation.isPending}
              onClick={() => addMutation.mutate()}
              className="rounded-lg bg-navy-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {t('documents.addDocument')}
            </button>
          </div>
          {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
        </div>
      )}
    </div>
  );
}
