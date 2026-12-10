import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth';
import { extractErrorMessage } from '../lib/api';
import { setLanguage } from '../i18n';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
type LoginForm = z.infer<typeof loginSchema>;

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@smartseva.gov.in', password: 'Admin@123' },
  { role: 'Supervisor', email: 'supervisor@smartseva.gov.in', password: 'Supervisor@123' },
  { role: 'Officer', email: 'priya.singh@smartseva.gov.in', password: 'Officer@123' },
];

export function LoginPage() {
  const { t, i18n } = useTranslation();
  const { user, login } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  if (user) return <Navigate to="/dashboard" replace />;

  const onSubmit = async (data: LoginForm) => {
    setError(null);
    try {
      await login(data.email, data.password);
    } catch (err) {
      setError(extractErrorMessage(err, t('login.invalid')));
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-900 p-4">
      <div className="w-full max-w-md">
        <div className="mb-4 flex justify-end gap-1 text-xs">
          <button onClick={() => setLanguage('hi')} className={`rounded px-2 py-1 ${i18n.language === 'hi' ? 'bg-white text-navy-900' : 'text-navy-200'}`}>
            हिंदी
          </button>
          <button onClick={() => setLanguage('en')} className={`rounded px-2 py-1 ${i18n.language === 'en' ? 'bg-white text-navy-900' : 'text-navy-200'}`}>
            English
          </button>
        </div>
        <div className="rounded-2xl bg-white p-8 shadow-xl">
          <h1 className="text-xl font-bold text-navy-900">{t('app.title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('app.tagline')}</p>
          <hr className="my-5 border-slate-200" />
          <h2 className="text-lg font-semibold text-navy-800">{t('login.heading')}</h2>
          <p className="text-sm text-slate-500">{t('login.subheading')}</p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">{t('login.email')}</label>
              <input
                type="email"
                {...register('email')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus-ring"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">{t('login.password')}</label>
              <input
                type="password"
                {...register('password')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus-ring"
              />
            </div>
            {error && <p className="text-sm text-rose-600">{error}</p>}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-lg bg-navy-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60 focus-ring"
            >
              {isSubmitting ? t('login.submitting') : t('login.submit')}
            </button>
          </form>

          <div className="mt-6 rounded-lg bg-slate-50 p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{t('login.demoCreds')}</p>
            <ul className="space-y-1 text-xs text-slate-600">
              {DEMO_ACCOUNTS.map((acc) => (
                <li key={acc.email}>
                  <span className="font-medium">{acc.role}:</span> {acc.email} / {acc.password}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
