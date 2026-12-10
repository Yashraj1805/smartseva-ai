import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '',
});

const TOKEN_KEY = 'smartseva_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      setToken(null);
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  },
);

/**
 * Workflow/decision errors come back from the backend as English prose
 * (details meant for logs/support), but the UI defaults to Hindi. Rather
 * than translate arbitrary backend strings, map the handful of known,
 * expected error shapes to translation keys the UI already has, and only
 * fall back to the raw message for truly unexpected errors.
 */
export function workflowErrorTranslationKey(error: unknown): string | null {
  if (!axios.isAxiosError(error)) return null;
  const status = error.response?.status;
  const data = error.response?.data as { error?: string; details?: { missingOrUnverified?: string[] } } | undefined;

  if (status === 403) return 'workflow.noPermission';
  if (status === 409 && data?.details?.missingOrUnverified) return 'workflow.checklistIncomplete';
  if (status === 409) return 'workflow.alreadyDecided';
  return null;
}

export function extractErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: unknown } | undefined;
    if (typeof data?.message === 'string') return data.message;
    if (data?.message && typeof data.message === 'object') {
      const first = Object.values(data.message as Record<string, unknown>)[0];
      if (Array.isArray(first) && typeof first[0] === 'string') return first[0];
    }
  }
  return fallback;
}
