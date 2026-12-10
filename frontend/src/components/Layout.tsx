import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth';
import { setLanguage } from '../i18n';

const navItemClass = ({ isActive }: { isActive: boolean }) =>
  `block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    isActive ? 'bg-navy-700 text-white' : 'text-navy-100 hover:bg-navy-800'
  }`;

export function Layout() {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();

  return (
    <div className="flex min-h-screen flex-col">
      <div className="bg-amber-50 border-b border-amber-200 px-4 py-1.5 text-center text-xs text-amber-900">
        {t('app.demoBanner')}
      </div>
      <div className="flex flex-1">
        <aside className="hidden w-64 flex-col bg-navy-900 p-4 md:flex">
          <div className="mb-6 px-2">
            <p className="text-lg font-bold text-white">{t('app.title')}</p>
            <p className="mt-0.5 text-xs text-navy-200">{t('app.tagline')}</p>
          </div>
          <nav className="flex flex-1 flex-col gap-1">
            <NavLink to="/dashboard" className={navItemClass}>
              {t('nav.dashboard')}
            </NavLink>
            <NavLink to="/applications" className={navItemClass}>
              {t('nav.applications')}
            </NavLink>
            {(user?.role === 'ADMIN' || user?.role === 'SUPERVISOR') && (
              <NavLink to="/officers" className={navItemClass}>
                {t('nav.officers')}
              </NavLink>
            )}
            <NavLink to="/reports" className={navItemClass}>
              {t('nav.reports')}
            </NavLink>
            {user?.role === 'ADMIN' && (
              <NavLink to="/audit-log" className={navItemClass}>
                {t('nav.auditLog')}
              </NavLink>
            )}
            <NavLink to="/settings" className={navItemClass}>
              {t('nav.settings')}
            </NavLink>
          </nav>
          <div className="mt-6 border-t border-navy-800 pt-4 px-2">
            <p className="text-sm font-medium text-white">{user?.name}</p>
            <p className="text-xs text-navy-300">{user?.role}</p>
            <button
              onClick={logout}
              className="mt-3 w-full rounded-lg bg-navy-800 px-3 py-2 text-sm font-medium text-white hover:bg-navy-700 focus-ring"
            >
              {t('nav.logout')}
            </button>
          </div>
        </aside>

        <div className="flex flex-1 flex-col">
          <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:px-6">
            <p className="text-sm font-semibold text-navy-800 md:hidden">{t('app.title')}</p>
            <div className="flex items-center gap-2 md:ml-auto">
              <div className="flex rounded-lg border border-slate-300 p-0.5 text-xs">
                <button
                  onClick={() => setLanguage('hi')}
                  className={`rounded px-2 py-1 font-medium ${i18n.language === 'hi' ? 'bg-navy-700 text-white' : 'text-slate-600'}`}
                >
                  हिंदी
                </button>
                <button
                  onClick={() => setLanguage('en')}
                  className={`rounded px-2 py-1 font-medium ${i18n.language === 'en' ? 'bg-navy-700 text-white' : 'text-slate-600'}`}
                >
                  English
                </button>
              </div>
            </div>
          </header>
          <main className="flex-1 bg-slate-50 p-4 md:p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
