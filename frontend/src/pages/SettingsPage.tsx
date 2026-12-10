import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth';
import { setLanguage } from '../i18n';
import { Card } from '../components/Common';

export function SettingsPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-xl font-bold text-navy-900">{t('settings.title')}</h1>

      <Card className="p-4">
        <h2 className="mb-2 text-sm font-semibold text-navy-800">{t('settings.language')}</h2>
        <div className="flex gap-2">
          <button
            onClick={() => setLanguage('hi')}
            className={`rounded-lg border px-4 py-2 text-sm font-medium ${i18n.language === 'hi' ? 'border-navy-700 bg-navy-700 text-white' : 'border-slate-300'}`}
          >
            हिंदी
          </button>
          <button
            onClick={() => setLanguage('en')}
            className={`rounded-lg border px-4 py-2 text-sm font-medium ${i18n.language === 'en' ? 'border-navy-700 bg-navy-700 text-white' : 'border-slate-300'}`}
          >
            English
          </button>
        </div>
      </Card>

      <Card className="p-4">
        <h2 className="mb-2 text-sm font-semibold text-navy-800">{t('settings.profile')}</h2>
        <p className="text-sm text-slate-700">{user?.name}</p>
        <p className="text-sm text-slate-500">{user?.email}</p>
        <p className="text-sm text-slate-500">
          {t('settings.role')}: {user?.role}
        </p>
        <p className="text-sm text-slate-500">
          {t('settings.jurisdiction')}: {user?.jurisdiction}
        </p>
      </Card>

      <Card className="p-4">
        <h2 className="mb-2 text-sm font-semibold text-navy-800">{t('settings.about')}</h2>
        <p className="text-sm text-slate-600">{t('settings.aboutText')}</p>
      </Card>
    </div>
  );
}
