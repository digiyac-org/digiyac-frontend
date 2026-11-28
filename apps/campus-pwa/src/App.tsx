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
    <span className="hidden items-center gap-2 rounded-full bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-white sm:inline-flex">
      <span className={`h-2 w-2 rounded-full ${dotColor}`} />
      UNILAG · {status === 'up' ? 'Live' : status === 'offline' ? 'Offline' : 'Sync'}
    </span>
  );
}

function AppShell() {
  const location = useLocation();
  const session = useSession();
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'guest'>('login');

  function openAuth(mode: 'login' | 'register' | 'guest' = 'login') {
    setAuthMode(mode);
    setAuthOpen(true);
  }

  const isHome = location.pathname === '/';
  const isSend = location.pathname.startsWith('/send');
  const isOrders = location.pathname.startsWith('/orders') || location.pathname.startsWith('/d/');
  const isCourier = location.pathname.startsWith('/runner');

  return (
    <div className="safe-x flex min-h-dvh flex-col bg-[var(--bg)] text-[var(--ink)]">
      <header className="safe-top sticky top-0 z-30 border-b border-[var(--border)] bg-black/95 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-5">
            <Link to="/" aria-label="DIGIYAC home">
              <BrandLogo />
            </Link>

            <nav aria-label="Primary navigation" className="hidden items-center gap-2 md:flex">
              <Link
                to="/send"
                className={`pressable rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  isSend ? 'bg-[var(--surface-2)] text-white' : 'bg-[var(--surface)] text-white/90 hover-surface'
                }`}
              >
                Send
              </Link>
              <Link
                to="/orders"
                className={`pressable rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  isOrders ? 'bg-[var(--surface-2)] text-white' : 'bg-[var(--surface)] text-white/90 hover-surface'
                }`}
              >
                Activity
              </Link>
              <Link
                to="/runner"
                className={`pressable rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  isCourier ? 'bg-[var(--surface-2)] text-white' : 'bg-[var(--surface)] text-white/90 hover-surface'
                }`}
              >
                Courier
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <CampusStatusPill />
            {session ? (
              <>
                <span className="hidden rounded-full bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-white sm:inline-flex">
                  {session.user.fullName.split(' ')[0]}
                </span>
                <button
                  type="button"
                  onClick={clearStoredSession}
                  className="pressable hover-cta inline-flex min-h-10 items-center rounded-full bg-white px-4 py-2 text-xs font-bold text-black"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openAuth('login')}
                  className="pressable hover-surface inline-flex min-h-10 items-center rounded-full bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-white"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => openAuth('register')}
                  className="pressable hover-cta inline-flex min-h-10 items-center rounded-full bg-white px-4 py-2 text-sm font-bold text-black"
                >
                  Sign up
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className={isHome ? 'flex-1 pb-16 md:pb-0' : 'mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-24 sm:px-6 md:py-10 md:pb-14 lg:px-8'}>
        <Routes>
          <Route path="/" element={<HomePage onRequireAuth={() => openAuth('login')} />} />
          <Route path="/send" element={<SendPackagePage onRequireAuth={() => openAuth('login')} />} />
          <Route path="/orders" element={<ActivityPage onRequireAuth={() => openAuth('login')} />} />
          <Route path="/d/:code" element={<TrackingPage />} />
          <Route path="/runner" element={<CourierHubPage onRequireAuth={() => openAuth('login')} />} />
        </Routes>
      </main>

      <footer className="hidden border-t border-[var(--border)] bg-black py-12 md:block">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <div className="space-y-1.5">
            <BrandLogo subtitle="University of Lagos · Akoka Campus" />
            <p className="text-xs text-[var(--ink-muted)]">
              Peer-to-peer campus package delivery and student courier dispatch.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-semibold text-[var(--ink-muted)]">
            <Link to="/send" className="hover:text-white">
              Send Package
            </Link>
            <Link to="/orders" className="hover:text-white">
              Activity
            </Link>
            <Link to="/runner" className="hover:text-white">
              Courier Hub
            </Link>
          </div>
        </div>
      </footer>

      <nav
        aria-label="Mobile navigation"
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[var(--border)] bg-black/95 backdrop-blur-md md:hidden"
      >
        <Link
          to="/"
          className={`pressable flex min-h-12 items-center justify-center text-xs font-semibold ${
            isHome ? 'text-white' : 'text-[var(--ink-muted)]'
          }`}
        >
          Home
        </Link>
        <Link
          to="/send"
          className={`pressable flex min-h-12 items-center justify-center text-xs font-semibold ${
            isSend ? 'text-white' : 'text-[var(--ink-muted)]'
          }`}
        >
          Send
        </Link>
        <Link
          to="/orders"
          className={`pressable flex min-h-12 items-center justify-center text-xs font-semibold ${
            isOrders ? 'text-white' : 'text-[var(--ink-muted)]'
          }`}
        >
          Activity
        </Link>
        <Link
          to="/runner"
          className={`pressable flex min-h-12 items-center justify-center text-xs font-semibold ${
            isCourier ? 'text-white' : 'text-[var(--ink-muted)]'
          }`}
        >
          Courier
        </Link>
      </nav>

      <AuthSheet open={authOpen} initialMode={authMode} onClose={() => setAuthOpen(false)} />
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
