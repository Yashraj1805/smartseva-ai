import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-slate-200 bg-white shadow-sm ${className}`}>{children}</div>;
}

export function LoadingState() {
  const { t } = useTranslation();
  return <div className="flex items-center justify-center py-16 text-sm text-slate-500">{t('common.loading')}</div>;
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <p className="text-sm text-rose-700">{message || t('common.error')}</p>
      {onRetry && (
        <button onClick={onRetry} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
          {t('common.retry')}
        </button>
      )}
    </div>
  );
}

export function EmptyState({ message }: { message: string }) {
  return <div className="flex items-center justify-center py-12 text-sm text-slate-500">{message}</div>;
}

export function StatTile({ label, value, tone = 'default' }: { label: string; value: number | string; tone?: 'default' | 'warn' | 'good' | 'bad' }) {
  const toneClass = {
    default: 'text-navy-800',
    warn: 'text-amber-700',
    good: 'text-emerald-700',
    bad: 'text-rose-700',
  }[tone];
  return (
    <Card className="p-4">
      {/* No uppercase/letter-spacing: tracking breaks Devanagari conjuncts and matras. */}
      <p className="text-xs font-medium leading-snug text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${toneClass}`}>{value}</p>
    </Card>
  );
}

export function Bar({ label, value, max }: { label: string; value: number; max: number }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs text-slate-600">
        <span>{label}</span>
        <span className="font-medium text-slate-800">{value}</span>
      </div>
      <div className="h-2 w-full rounded-full bg-slate-100">
        <div className="h-2 rounded-full bg-navy-600" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  const { t } = useTranslation();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="flex items-center justify-between px-2 py-3 text-sm text-slate-600">
      <span>
        {t('common.page')} {page} {t('common.of')} {totalPages}
      </span>
      <div className="flex gap-2">
        <button
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40"
        >
          &larr;
        </button>
        <button
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40"
        >
          &rarr;
        </button>
      </div>
    </div>
  );
}
