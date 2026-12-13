import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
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

        {/* min-w-0: without it a wide child (e.g. a table) stretches this flex item past the viewport. */}
        <div className="flex min-w-0 flex-1 flex-col">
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
          {/* Bottom padding on phones keeps content clear of the fixed tab bar. */}
          <main className="flex-1 bg-slate-50 p-4 pb-24 md:p-6">
            <Outlet />
          </main>
        </div>
      </div>
      <MobileNav />
    </div>
  );
}

const tabClass = ({ isActive }: { isActive: boolean }) =>
  `flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium ${
    isActive ? 'text-navy-800' : 'text-slate-500'
  }`;

function Icon({ d }: { d: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

/**
 * Phone navigation. Field and extension workers mostly use a phone, so every
 * desktop sidebar destination stays reachable here: the main three as tabs,
 * the rest (and logout) under "More".
 */
function MobileNav() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  // Close the sheet whenever the route changes.
  useEffect(() => setOpen(false), [location.pathname]);

  return (
    <div className="md:hidden">
      {open && (
        <>
          <button aria-label={t('common.close', { defaultValue: 'Close' })} className="fixed inset-0 z-30 bg-black/30" onClick={() => setOpen(false)} />
          <div className="fixed inset-x-0 bottom-16 z-40 mx-3 mb-2 rounded-2xl bg-white p-3 shadow-xl">
            <div className="border-b border-slate-100 px-2 pb-3">
              <p className="text-sm font-semibold text-navy-900">{user?.name}</p>
              <p className="text-xs text-slate-500">{user?.role}</p>
            </div>
            <nav className="mt-2 flex flex-col">
              <NavLink to="/reports" className="rounded-lg px-2 py-3 text-sm text-slate-700 hover:bg-slate-50">
                {t('nav.reports')}
              </NavLink>
              {(user?.role === 'ADMIN' || user?.role === 'SUPERVISOR') && (
                <NavLink to="/officers" className="rounded-lg px-2 py-3 text-sm text-slate-700 hover:bg-slate-50">
                  {t('nav.officers')}
                </NavLink>
              )}
              {user?.role === 'ADMIN' && (
                <NavLink to="/audit-log" className="rounded-lg px-2 py-3 text-sm text-slate-700 hover:bg-slate-50">
                  {t('nav.auditLog')}
                </NavLink>
              )}
              <NavLink to="/settings" className="rounded-lg px-2 py-3 text-sm text-slate-700 hover:bg-slate-50">
                {t('nav.settings')}
              </NavLink>
              <button onClick={logout} className="mt-1 rounded-lg px-2 py-3 text-left text-sm font-medium text-rose-700 hover:bg-rose-50">
                {t('nav.logout')}
              </button>
            </nav>
          </div>
        </>
      )}
      <nav
        aria-label={t('nav.menu')}
        className="fixed inset-x-0 bottom-0 z-40 flex h-16 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]"
      >
        <NavLink to="/dashboard" className={tabClass}>
          <Icon d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" />
          {t('nav.dashboard')}
        </NavLink>
        <NavLink to="/applications" end className={tabClass}>
          <Icon d="M7 3h7l5 5v12a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1zM14 3v5h5M9 13h7M9 17h5" />
          {t('nav.applications')}
        </NavLink>
        <NavLink to="/applications/new" className={tabClass}>
          <Icon d="M12 5v14M5 12h14" />
          {t('applications.newApplication')}
        </NavLink>
        <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className={tabClass({ isActive: open })}>
          <Icon d="M4 6h16M4 12h16M4 18h16" />
          {t('nav.more')}
        </button>
      </nav>
    </div>
  );
}
