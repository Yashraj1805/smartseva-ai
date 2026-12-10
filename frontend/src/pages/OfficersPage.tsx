import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, extractErrorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Role, UserRecord } from '../types';
import { Card, ErrorState, LoadingState } from '../components/Common';

export function OfficersPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'ADMIN';
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'OFFICER' as Role, jurisdiction: '' });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery<{ users: UserRecord[] }>({
    queryKey: ['users'],
    queryFn: async () => (await api.get('/api/users')).data,
  });

  const createMutation = useMutation({
    mutationFn: () => api.post('/api/users', form),
    onSuccess: () => {
      setSuccess(t('officers.createSuccess'));
      setShowForm(false);
      setForm({ name: '', email: '', password: '', role: 'OFFICER', jurisdiction: '' });
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => setError(extractErrorMessage(err, t('common.error'))),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => api.patch(`/api/users/${id}`, { active }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-navy-900">{t('officers.title')}</h1>
        {isAdmin && (
          <button
            onClick={() => setShowForm((s) => !s)}
            className="rounded-lg bg-navy-700 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800"
          >
            + {t('officers.addUser')}
          </button>
        )}
      </div>

      {showForm && (
        <Card className="p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              createMutation.mutate();
            }}
            className="grid grid-cols-1 gap-3 md:grid-cols-5"
          >
            <input required placeholder={t('officers.name')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
            <input required type="email" placeholder={t('officers.email')} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" />
            <input required type="password" autoComplete="new-password" placeholder={t('officers.password')} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input" />
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })} className="input">
              {(['OFFICER', 'SUPERVISOR', 'ADMIN'] as Role[]).map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <input required placeholder={t('officers.jurisdiction')} value={form.jurisdiction} onChange={(e) => setForm({ ...form, jurisdiction: e.target.value })} className="input" />
            <button type="submit" disabled={createMutation.isPending} className="col-span-full rounded-lg bg-navy-700 px-4 py-2 text-sm font-semibold text-white md:col-span-1">
              {t('common.submit')}
            </button>
          </form>
          {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
        </Card>
      )}
      {success && <p className="text-sm text-emerald-700">{success}</p>}

      <Card className="overflow-hidden">
        {isLoading ? (
          <LoadingState />
        ) : isError || !data ? (
          <ErrorState onRetry={() => refetch()} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">{t('officers.name')}</th>
                  <th className="px-4 py-3">{t('officers.email')}</th>
                  <th className="px-4 py-3">{t('officers.role')}</th>
                  <th className="px-4 py-3">{t('officers.jurisdiction')}</th>
                  <th className="px-4 py-3">{t('officers.status')}</th>
                  {isAdmin && <th className="px-4 py-3">{t('common.actions')}</th>}
                </tr>
              </thead>
              <tbody>
                {data.users.map((u) => (
                  <tr key={u.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3 font-medium text-navy-800">{u.name}</td>
                    <td className="px-4 py-3 text-slate-600">{u.email}</td>
                    <td className="px-4 py-3">{u.role}</td>
                    <td className="px-4 py-3 text-slate-600">{u.jurisdiction}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${u.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                        {u.active ? t('officers.active') : t('officers.inactive')}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3">
                        <button
                          onClick={() => toggleActiveMutation.mutate({ id: u.id, active: !u.active })}
                          className="text-xs font-medium text-navy-700 hover:underline"
                        >
                          {u.active ? t('officers.deactivate') : t('officers.activate')}
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
