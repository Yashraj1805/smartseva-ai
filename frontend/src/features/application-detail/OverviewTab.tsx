import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import { api, extractErrorMessage, workflowErrorTranslationKey } from '../../lib/api';
import type { ApplicationDetail } from '../../types';
import { Card } from '../../components/Common';

function InfoRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="text-sm text-slate-800">{value}</p>
    </div>
  );
}

export function OverviewTab({
  application,
  canAct,
  onChanged,
}: {
  application: ApplicationDetail;
  canAct: boolean;
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  const [returnReason, setReturnReason] = useState('');
  const [showReturnBox, setShowReturnBox] = useState(false);
  const [decisionReason, setDecisionReason] = useState('');
  const [pendingDecision, setPendingDecision] = useState<'APPROVED' | 'REJECTED' | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const transitionMutation = useMutation({
    mutationFn: (payload: { action: 'ADVANCE' | 'RETURN'; reason?: string }) =>
      api.post(`/api/applications/${application.id}/transition`, payload),
    onSuccess: (_res, payload) => {
      setFeedback({ type: 'success', text: payload.action === 'ADVANCE' ? t('workflow.advanceSuccess') : t('workflow.returnSuccess') });
      setShowReturnBox(false);
      setReturnReason('');
      onChanged();
    },
    onError: (err) => {
      const key = workflowErrorTranslationKey(err);
      setFeedback({ type: 'error', text: key ? t(key) : extractErrorMessage(err, t('common.error')) });
    },
  });

  const decisionMutation = useMutation({
    mutationFn: (payload: { outcome: 'APPROVED' | 'REJECTED'; reason?: string }) =>
      api.post(`/api/applications/${application.id}/decision`, payload),
    onSuccess: () => {
      setFeedback({ type: 'success', text: t('workflow.decisionSuccess') });
      setPendingDecision(null);
      setDecisionReason('');
      onChanged();
    },
    onError: (err) => {
      const key = workflowErrorTranslationKey(err);
      setFeedback({ type: 'error', text: key ? t(key) : extractErrorMessage(err, t('common.error')) });
    },
  });

  const isTerminal = application.status === 'APPROVED' || application.status === 'REJECTED';
  const canReturn = canAct && !isTerminal && (application.stage === 'DOCUMENT_VERIFICATION' || application.stage === 'REVIEW');
  const canAdvance = canAct && !isTerminal && application.stage !== 'FINAL_DECISION';
  const canDecide = canAct && !isTerminal && application.stage === 'FINAL_DECISION';

  return (
    <div className="space-y-6">
      <div>
        <h3 className="mb-3 text-sm font-semibold text-navy-800">{t('detail.applicantInfo')}</h3>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          <InfoRow label={t('form.fatherOrHusbandName')} value={application.fatherOrHusbandName} />
          <InfoRow label={t('form.phone')} value={application.phone} />
          <InfoRow label={t('form.jurisdiction')} value={application.jurisdiction} />
          <InfoRow label={t('form.address')} value={application.address} />
          <InfoRow label={t('form.purpose')} value={t(`purpose.${application.purpose}`)} />
          <InfoRow label={t('form.occupation')} value={application.occupation} />
          <InfoRow label={t('form.declaredAnnualIncome')} value={`Rs. ${application.declaredAnnualIncome}`} />
          <InfoRow label={t('form.familyMemberCount')} value={application.familyMemberCount} />
          <InfoRow label={t('applications.assignedOfficer')} value={application.assignedOfficer?.name ?? t('applications.unassigned')} />
        </div>
      </div>

      {application.returnReason && (
        <Card className="border-orange-200 bg-orange-50 p-3">
          <p className="text-xs font-semibold uppercase text-orange-700">{t('detail.returnReason')}</p>
          <p className="text-sm text-orange-900">{application.returnReason}</p>
        </Card>
      )}
      {application.rejectReason && (
        <Card className="border-rose-200 bg-rose-50 p-3">
          <p className="text-xs font-semibold uppercase text-rose-700">{t('detail.rejectReason')}</p>
          <p className="text-sm text-rose-900">{application.rejectReason}</p>
        </Card>
      )}
      {application.decisions.length > 0 && (
        <Card className="p-3">
          <p className="text-xs font-semibold uppercase text-slate-500">{t('detail.decisionBy')}</p>
          <p className="text-sm text-slate-800">
            {application.decisions[0].decidedBy.name} - {new Date(application.decisions[0].createdAt).toLocaleString()}
          </p>
        </Card>
      )}

      {feedback && (
        <p className={`text-sm ${feedback.type === 'success' ? 'text-emerald-700' : 'text-rose-600'}`}>{feedback.text}</p>
      )}

      {!isTerminal && (canAdvance || canReturn) && (
        <div className="flex flex-wrap items-start gap-3 border-t border-slate-200 pt-4">
          {canAdvance && (
            <button
              onClick={() => transitionMutation.mutate({ action: 'ADVANCE' })}
              disabled={transitionMutation.isPending}
              className="rounded-lg bg-navy-700 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
            >
              {t('workflow.advance')}
            </button>
          )}
          {canReturn && !showReturnBox && (
            <button
              onClick={() => setShowReturnBox(true)}
              className="rounded-lg border border-orange-300 px-4 py-2 text-sm font-semibold text-orange-700 hover:bg-orange-50"
            >
              {t('workflow.return')}
            </button>
          )}
        </div>
      )}

      {canReturn && showReturnBox && (
        <div className="space-y-2 rounded-lg border border-orange-200 bg-orange-50 p-3">
          <label className="block text-sm font-medium text-orange-800">{t('workflow.returnReasonLabel')}</label>
          <textarea
            value={returnReason}
            onChange={(e) => setReturnReason(e.target.value)}
            rows={2}
            className="w-full rounded-lg border border-orange-300 px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <button
              disabled={returnReason.trim().length < 5 || transitionMutation.isPending}
              onClick={() => transitionMutation.mutate({ action: 'RETURN', reason: returnReason })}
              className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {t('common.submit')}
            </button>
            <button onClick={() => setShowReturnBox(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}

      {canDecide && !pendingDecision && (
        <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-4">
          <button
            onClick={() => setPendingDecision('APPROVED')}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            {t('workflow.approve')}
          </button>
          <button
            onClick={() => setPendingDecision('REJECTED')}
            className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          >
            {t('workflow.reject')}
          </button>
        </div>
      )}

      {canDecide && pendingDecision && (
        <div
          className={`space-y-2 rounded-lg border p-3 ${
            pendingDecision === 'APPROVED' ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'
          }`}
        >
          <label className="block text-sm font-medium">
            {pendingDecision === 'APPROVED' ? t('workflow.approveReasonLabel') : t('workflow.rejectReasonLabel')}
          </label>
          <textarea
            value={decisionReason}
            onChange={(e) => setDecisionReason(e.target.value)}
            rows={2}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <button
              disabled={(pendingDecision === 'REJECTED' && decisionReason.trim().length < 5) || decisionMutation.isPending}
              onClick={() => decisionMutation.mutate({ outcome: pendingDecision, reason: decisionReason || undefined })}
              className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${
                pendingDecision === 'APPROVED' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {pendingDecision === 'APPROVED' ? t('workflow.confirmApprove') : t('workflow.confirmReject')}
            </button>
            <button onClick={() => setPendingDecision(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
