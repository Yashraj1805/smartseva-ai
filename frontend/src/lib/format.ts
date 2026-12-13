import i18n from '../i18n';

/**
 * Locale-aware formatting for Indian users. Dates follow the Indian
 * day/month/year order and amounts use Indian digit grouping (₹1,20,000),
 * whatever the browser's own locale happens to be.
 */
function locale(): string {
  return i18n.language === 'en' ? 'en-IN' : 'hi-IN';
}

export function formatDate(value: string | Date): string {
  return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value));
}

export function formatDateTime(value: string | Date): string {
  return new Intl.DateTimeFormat(locale(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

export function formatINR(value: string | number): string {
  const amount = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(amount)) return String(value);
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function daysSince(value: string | Date, now: Date = new Date()): number {
  return Math.max(0, Math.floor((now.getTime() - new Date(value).getTime()) / DAY_MS));
}
