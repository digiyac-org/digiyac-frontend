import { useEffect, useState } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { api, clearStoredSession } from '@digiyac/shared';
import { AuthSheet } from './components/AuthSheet';
import { BrandLogo } from './components/BrandLogo';
import { useSession } from './hooks/useSession';
import { ActivityPage } from './pages/ActivityPage';
import { CourierHubPage } from './pages/CourierHubPage';
import { HomePage } from './pages/HomePage';
import { SendPackagePage } from './pages/SendPackagePage';
import { TrackingPage } from './pages/TrackingPage';

function CampusStatusPill() {
  const [status, setStatus] = useState<'checking' | 'up' | 'offline'>('checking');

  useEffect(() => {
    api.system
      .ping()
      .then(() => setStatus('up'))
      .catch(() => setStatus('offline'));
  }, []);

  const dotColor =
    status === 'up'
      ? 'bg-[var(--ok)]'
      : status === 'offline'
        ? 'bg-[var(--warn)]'
        : 'bg-[var(--ink-muted)]';

  return (
    <span className="hidden items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-muted)] sm:inline-flex">
      <span className={`h-2 w-2 rounded-full ${dotColor}`} />
      UNILAG · {status === 'up' ? 'Live' : status === 'offline' ? 'Offline' : 'Sync'}
    </span>
  );
}

function AppShell() {
  const location = useLocation();
  const session = useSession();
  const [authOpen, setAuthOpen] = useState(false);

  const isHome = location.pathname === '/';
  const isSend = location.pathname.startsWith('/send');
  const isOrders = location.pathname.startsWith('/orders') || location.pathname.startsWith('/d/');
  const isCourier = location.pathname.startsWith('/runner');

  return (
    <div className="safe-x flex min-h-dvh flex-col bg-[var(--bg)]">
      <header className="safe-top sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Link to="/" aria-label="DIGIYAC home">
              <BrandLogo />
            </Link>
            <CampusStatusPill />
          </div>

          <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
            <Link
              to="/"
              className={`text-sm font-semibold transition-colors ${
                isHome ? 'text-[var(--brand)]' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              Overview
            </Link>
            <Link
              to="/send"
              className={`text-sm font-semibold transition-colors ${
                isSend ? 'text-[var(--brand)]' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              Send Package
            </Link>
            <Link
              to="/orders"
              className={`text-sm font-semibold transition-colors ${
                isOrders ? 'text-[var(--brand)]' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              Activity
            </Link>
            <Link
              to="/runner"
              className={`text-sm font-semibold transition-colors ${
                isCourier ? 'text-[var(--brand)]' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              Courier Hub
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            {session ? (
              <button
                type="button"
                onClick={clearStoredSession}
                title="Sign out"
                className="pressable hover-surface inline-flex min-h-10 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--ink)]"
              >
                {session.user.fullName.split(' ')[0]} · Sign out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="pressable inline-flex min-h-10 items-center rounded-full bg-[var(--ink)] px-5 py-2 text-xs font-bold text-white hover:opacity-90"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      <main className={isHome ? 'flex-1 pb-16 md:pb-0' : 'mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-24 sm:px-6 md:py-8 md:pb-12 lg:px-8'}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/send" element={<SendPackagePage onRequireAuth={() => setAuthOpen(true)} />} />
          <Route path="/orders" element={<ActivityPage onRequireAuth={() => setAuthOpen(true)} />} />
          <Route path="/d/:code" element={<TrackingPage />} />
          <Route path="/runner" element={<CourierHubPage onRequireAuth={() => setAuthOpen(true)} />} />
        </Routes>
      </main>

      <footer className="hidden border-t border-[var(--border)] bg-[var(--bg)] py-10 md:block">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <div className="space-y-1.5">
            <BrandLogo subtitle="University of Lagos · Akoka" />
            <p className="text-xs text-[var(--ink-muted)]">
              Peer-to-peer campus package delivery and student courier dispatch.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-semibold text-[var(--ink-muted)]">
            <Link to="/send" className="hover:text-[var(--ink)]">
              Send Package
            </Link>
            <Link to="/orders" className="hover:text-[var(--ink)]">
              Track Activity
            </Link>
            <Link to="/runner" className="hover:text-[var(--ink)]">
              Courier Hub
            </Link>
          </div>
        </div>
      </footer>

      <nav
        aria-label="Mobile navigation"
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-md md:hidden"
      >
        <Link
          to="/"
          className={`pressable flex min-h-12 items-center justify-center text-xs font-semibold ${
            isHome ? 'text-[var(--brand)]' : 'text-[var(--ink-muted)]'
          }`}
        >
          Home
        </Link>
        <Link
          to="/send"
          className={`pressable flex min-h-12 items-center justify-center text-xs font-semibold ${
            isSend ? 'text-[var(--brand)]' : 'text-[var(--ink-muted)]'
          }`}
        >
          Send
        </Link>
        <Link
          to="/orders"
          className={`pressable flex min-h-12 items-center justify-center text-xs font-semibold ${
            isOrders ? 'text-[var(--brand)]' : 'text-[var(--ink-muted)]'
          }`}
        >
          Activity
        </Link>
        <Link
          to="/runner"
          className={`pressable flex min-h-12 items-center justify-center text-xs font-semibold ${
            isCourier ? 'text-[var(--brand)]' : 'text-[var(--ink-muted)]'
          }`}
        >
          Courier
        </Link>
      </nav>

      <AuthSheet open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
