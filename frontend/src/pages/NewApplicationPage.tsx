import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, extractErrorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { UserRecord } from '../types';
import { Card } from '../components/Common';

const purposes = ['SCHOLARSHIP', 'GOVERNMENT_SCHEME', 'EMPLOYMENT', 'COLLEGE_ADMISSION', 'COURT_PROCEEDING', 'OTHER'] as const;
const priorities = ['LOW', 'NORMAL', 'HIGH'] as const;

const schema = z.object({
  applicantName: z.string().min(2),
  fatherOrHusbandName: z.string().min(2),
  phone: z.string().regex(/^[0-9]{10}$/),
  address: z.string().min(5),
  jurisdiction: z.string().min(2),
  purpose: z.enum(purposes),
  occupation: z.string().min(2),
  declaredAnnualIncome: z.coerce.number().min(0),
  familyMemberCount: z.coerce.number().int().min(1),
  priority: z.enum(priorities),
  assignedOfficerId: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

export function NewApplicationPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  const canAssign = user?.role === 'ADMIN' || user?.role === 'SUPERVISOR';
  // Only Admin may create an application outside their own jurisdiction; the
  // backend enforces this too (403), so the field is locked here rather than
  // letting a Supervisor/Officer type a value that will just be rejected.
  const jurisdictionLocked = user?.role !== 'ADMIN';

  const {
    register,
    handleSubmit,
    watch,
    formState: { isSubmitting, errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { jurisdiction: user?.jurisdiction, priority: 'NORMAL', familyMemberCount: 1 },
  });

  const jurisdictionValue = watch('jurisdiction');

  const { data: officers } = useQuery<{ users: UserRecord[] }>({
    queryKey: ['officers-for-assignment', jurisdictionValue],
    queryFn: async () =>
      (await api.get('/api/users', { params: { role: 'OFFICER', jurisdiction: jurisdictionValue || undefined } })).data,
    enabled: canAssign,
  });

  const onSubmit = async (values: FormValues) => {
    setError(null);
    try {
      const payload = { ...values, assignedOfficerId: values.assignedOfficerId || undefined };
      const res = await api.post('/api/applications', payload);
      navigate(`/applications/${res.data.application.id}`);
    } catch (err) {
      setError(extractErrorMessage(err, t('common.error')));
    }
  };

  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-xl font-bold text-navy-900">{t('applications.newApplication')}</h1>
      <Card className="p-6">
        <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label={t('form.applicantName')} error={errors.applicantName}>
            <input {...register('applicantName')} className="input" />
          </Field>
          <Field label={t('form.fatherOrHusbandName')} error={errors.fatherOrHusbandName}>
            <input {...register('fatherOrHusbandName')} className="input" />
          </Field>
          <Field label={t('form.phone')} error={errors.phone} hint={errors.phone && t('form.invalidPhone')}>
            <input {...register('phone')} className="input" />
          </Field>
          <Field label={t('form.jurisdiction')} error={errors.jurisdiction}>
            <input {...register('jurisdiction')} readOnly={jurisdictionLocked} className={`input ${jurisdictionLocked ? 'bg-slate-100 text-slate-600' : ''}`} />
          </Field>
          <Field label={t('form.address')} error={errors.address} full>
            <textarea {...register('address')} className="input" rows={2} />
          </Field>
          <Field label={t('form.purpose')} error={errors.purpose}>
            <select {...register('purpose')} className="input">
              {purposes.map((p) => (
                <option key={p} value={p}>
                  {t(`purpose.${p}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('form.occupation')} error={errors.occupation}>
            <input {...register('occupation')} className="input" />
          </Field>
          <Field label={t('form.declaredAnnualIncome')} error={errors.declaredAnnualIncome}>
            <input type="number" step="1" {...register('declaredAnnualIncome')} className="input" />
          </Field>
          <Field label={t('form.familyMemberCount')} error={errors.familyMemberCount}>
            <input type="number" step="1" {...register('familyMemberCount')} className="input" />
          </Field>
          <Field label={t('form.priority')} error={errors.priority}>
            <select {...register('priority')} className="input">
              {priorities.map((p) => (
                <option key={p} value={p}>
                  {t(`priority.${p}`)}
                </option>
              ))}
            </select>
          </Field>
          {canAssign && (
            <Field label={t('form.assignedOfficer')} full>
              <select {...register('assignedOfficerId')} className="input">
                <option value="">{t('form.selectOfficer')}</option>
                {officers?.users.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} - {o.jurisdiction}
                  </option>
                ))}
              </select>
            </Field>
          )}

          {error && <p className="col-span-full text-sm text-rose-600">{error}</p>}

          <div className="col-span-full flex justify-end gap-3">
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-navy-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60 focus-ring"
            >
              {t('common.submit')}
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
}

function Field({
  label,
  error,
  hint,
  full,
  children,
}: {
  label: string;
  error?: { message?: string };
  hint?: string;
  full?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={full ? 'md:col-span-2' : ''}>
      <label className="mb-1 block text-sm font-medium text-slate-700">{label}</label>
      {children}
      {(error || hint) && <p className="mt-1 text-xs text-rose-600">{hint || 'Invalid value'}</p>}
    </div>
  );
}
