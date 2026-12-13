import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, extractErrorMessage } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import type { AISuggestionRecord, ApplicationDetail } from '../../types';
import { Card, EmptyState } from '../../components/Common';
import { useState } from 'react';

type Endpoint = 'summary' | 'document-check' | 'inconsistency' | 'review' | 'decision-draft';

const ACTIONS: { endpoint: Endpoint; labelKey: string; buttonKey: string }[] = [
  { endpoint: 'summary', labelKey: 'ai.summary', buttonKey: 'ai.generateSummary' },
  { endpoint: 'document-check', labelKey: 'ai.documentCheck', buttonKey: 'ai.generateDocumentCheck' },
  { endpoint: 'inconsistency', labelKey: 'ai.inconsistency', buttonKey: 'ai.generateInconsistency' },
  { endpoint: 'review', labelKey: 'ai.review', buttonKey: 'ai.generateReview' },
  { endpoint: 'decision-draft', labelKey: 'ai.decisionDraft', buttonKey: 'ai.generateDecisionDraft' },
];

function SuggestionContent({ type, content }: { type: AISuggestionRecord['type']; content: any }) {
  const { t } = useTranslation();
  switch (type) {
    case 'SUMMARY':
      return (
        <div className="space-y-2">
          <p className="text-sm text-slate-800">{content.summary}</p>
          {content.keyFacts?.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">{t('ai.keyFacts')}</p>
              <ul className="list-inside list-disc text-sm text-slate-700">
                {content.keyFacts.map((f: string, i: number) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      );
    case 'DOCUMENT_CHECK':
      return (
        <div className="space-y-2">
          <p className="text-sm text-slate-800">{content.suggestion}</p>
          {content.missingDocuments?.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase text-orange-600">{t('ai.missingDocuments')}</p>
              <ul className="list-inside list-disc text-sm text-slate-700">
                {content.missingDocuments.map((m: any, i: number) => (
                  <li key={i}>
                    {t(`docType.${m.type}`)} - {m.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {content.verifiedDocuments?.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase text-emerald-600">{t('ai.verifiedDocuments')}</p>
              <p className="text-sm text-slate-700">{content.verifiedDocuments.map((d: string) => t(`docType.${d}`)).join(', ')}</p>
            </div>
          )}
        </div>
      );
    case 'INCONSISTENCY':
      return (
        <div className="space-y-2">
          {content.findings?.length === 0 ? (
            <p className="text-sm text-slate-700">No inconsistencies flagged.</p>
          ) : (
            <ul className="space-y-1">
              {content.findings?.map((f: any, i: number) => (
                <li key={i} className="rounded-lg bg-slate-50 p-2 text-sm text-slate-700">
                  <span className="font-medium">{t(`form.${f.field}`, { defaultValue: f.field })}</span>: {f.observation}{' '}
                  <span className="text-xs text-slate-500">
                    ({t('ai.confidence')}: {t(`ai.confidenceLevel.${f.confidence}`, { defaultValue: f.confidence })})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    case 'REVIEW_ASSISTANCE':
      return (
        <div className="space-y-2">
          <p className="text-sm text-slate-800">{content.reviewNote}</p>
          {content.questionsForOfficer?.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">{t('ai.questionsForOfficer')}</p>
              <ul className="list-inside list-disc text-sm text-slate-700">
                {content.questionsForOfficer.map((q: string, i: number) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      );
    case 'DECISION_DRAFT':
      return (
        <div className="space-y-2">
          <p className="text-sm text-slate-800">{content.draftNote}</p>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {content.pointsInFavor?.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase text-emerald-600">{t('ai.pointsInFavor')}</p>
                <ul className="list-inside list-disc text-sm text-slate-700">
                  {content.pointsInFavor.map((p: string, i: number) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
            {content.pointsOfConcern?.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase text-orange-600">{t('ai.pointsOfConcern')}</p>
                <ul className="list-inside list-disc text-sm text-slate-700">
                  {content.pointsOfConcern.map((p: string, i: number) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      );
    default:
      return null;
  }
}

export function AIAssistanceTab({ application, canAct }: { application: ApplicationDetail; canAct: boolean }) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const { data } = useQuery<{ suggestions: AISuggestionRecord[] }>({
    queryKey: ['ai-suggestions', application.id],
    queryFn: async () => (await api.get(`/api/applications/${application.id}/ai`)).data,
  });

  const generate = useMutation({
    mutationFn: (endpoint: Endpoint) => api.post(`/api/applications/${application.id}/ai/${endpoint}`, { language: i18n.language }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ai-suggestions', application.id] }),
    onError: (err) => setError(extractErrorMessage(err, t('common.error'))),
  });

  const review = useMutation({
    mutationFn: (suggestionId: string) => api.patch(`/api/applications/${application.id}/ai/${suggestionId}/review`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ai-suggestions', application.id] }),
  });

  return (
    <div className="space-y-6">
      <Card className="border-navy-200 bg-navy-50 p-3">
        <p className="text-sm text-navy-800">{t('ai.disclaimer')}</p>
      </Card>

      {canAct && (
        <div className="flex flex-wrap gap-2">
          {ACTIONS.map((action) => (
            <button
              key={action.endpoint}
              disabled={generate.isPending}
              onClick={() => generate.mutate(action.endpoint)}
              className="rounded-lg border border-navy-300 bg-white px-3 py-1.5 text-sm font-medium text-navy-700 hover:bg-navy-50 disabled:opacity-50"
            >
              {t(action.buttonKey)}
            </button>
          ))}
        </div>
      )}
      {error && <p className="text-sm text-rose-600">{error}</p>}

      {!data || data.suggestions.length === 0 ? (
        <EmptyState message={t('ai.noSuggestionsYet')} />
      ) : (
        <div className="space-y-3">
          {data.suggestions.map((s) => (
            <Card key={s.id} className="p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-navy-800">{t(`ai.${s.type === 'DOCUMENT_CHECK' ? 'documentCheck' : s.type === 'REVIEW_ASSISTANCE' ? 'review' : s.type === 'DECISION_DRAFT' ? 'decisionDraft' : s.type.toLowerCase()}`)}</p>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${s.isMock ? 'bg-amber-100 text-amber-800' : 'bg-navy-100 text-navy-800'}`}>
                    {s.isMock ? t('ai.mockBadge') : t('ai.liveBadge')}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>{formatDateTime(s.createdAt)}</span>
                  {s.reviewedAt ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-700">{t('ai.reviewed')}</span>
                  ) : canAct ? (
                    <button onClick={() => review.mutate(s.id)} className="rounded-full border border-slate-300 px-2 py-0.5 hover:bg-slate-50">
                      {t('ai.markReviewed')}
                    </button>
                  ) : null}
                </div>
              </div>
              <SuggestionContent type={s.type} content={s.content} />
              <p className="mt-2 text-xs italic text-slate-400">{(s.content as any)?.disclaimer}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
