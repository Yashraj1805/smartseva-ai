import { useTranslation } from 'react-i18next';
import type { ApplicationStage, ApplicationStatus } from '../types';

const STAGES: ApplicationStage[] = ['RECEIVED', 'DOCUMENT_VERIFICATION', 'REVIEW', 'FINAL_DECISION'];

/**
 * Where the file sits in the four-step process, so a worker sees at a glance
 * what is done, what is in front of them, and what comes next. A decided
 * file shows every step complete, tinted by the outcome.
 */
export function WorkflowStepper({ stage, status }: { stage: ApplicationStage; status: ApplicationStatus }) {
  const { t } = useTranslation();
  const current = STAGES.indexOf(stage);
  const decided = status === 'APPROVED' || status === 'REJECTED';

  return (
    <nav aria-label={t('detail.progress')}>
      <ol className="flex items-start">
        {STAGES.map((s, i) => {
          const done = decided || i < current;
          const active = !decided && i === current;
          const circle = done
            ? status === 'REJECTED' && i === STAGES.length - 1
              ? 'bg-rose-600 border-rose-600 text-white'
              : 'bg-emerald-600 border-emerald-600 text-white'
            : active
              ? status === 'RETURNED'
                ? 'bg-orange-500 border-orange-500 text-white ring-4 ring-orange-100'
                : 'bg-navy-700 border-navy-700 text-white ring-4 ring-navy-100'
              : 'bg-white border-slate-300 text-slate-400';
          return (
            <li key={s} className="relative flex flex-1 flex-col items-center text-center" aria-current={active ? 'step' : undefined}>
              {i > 0 && (
                <span
                  aria-hidden
                  className={`absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2 ${done || active ? 'bg-emerald-500' : 'bg-slate-200'}`}
                />
              )}
              <span className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-semibold ${circle}`}>
                {done ? '✓' : i + 1}
              </span>
              <span className={`mt-2 px-1 text-xs leading-snug ${active ? 'font-semibold text-navy-900' : 'text-slate-500'}`}>
                {t(`stage.${s}`)}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
