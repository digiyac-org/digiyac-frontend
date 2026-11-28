import { useEffect, useState } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { api, clearStoredSession } from '@digiyac/shared';
import { AuthSheet } from './components/AuthSheet';
import { useSession } from './hooks/useSession';
import { ActivityPage } from './pages/ActivityPage';
import { CourierHubPage } from './pages/CourierHubPage';
import { SendPackagePage } from './pages/SendPackagePage';
import { TrackingPage } from './pages/TrackingPage';

function BackendStatusDot() {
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
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-muted)]">
      <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
      {status === 'up' ? 'Live' : status === 'offline' ? 'Offline' : 'Sync'}
    </span>
  );
}

function AppShell() {
  const location = useLocation();
  const session = useSession();
  const [authOpen, setAuthOpen] = useState(false);

  const isOrders = location.pathname.startsWith('/orders');
  const isCourier = location.pathname.startsWith('/runner');
  const isSend = !isOrders && !isCourier;

  return (
    <div className="safe-x flex min-h-dvh flex-col bg-[var(--bg)]">
      <header className="safe-top sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--brand)] text-xs font-bold text-white">
              D
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-bold tracking-tight text-[var(--ink)]">DIGIYAC</span>
              <span className="hidden text-xs font-medium text-[var(--ink-muted)] sm:inline">
                Campus Delivery
              </span>
            </div>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 md:flex"
          >
            <Link
              to="/"
              className={`pressable rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                isSend ? 'bg-[var(--bg)] text-[var(--brand)]' : 'text-[var(--ink-muted)] hover-surface'
              }`}
            >
              Send Package
            </Link>
            <Link
              to="/orders"
              className={`pressable rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                isOrders ? 'bg-[var(--bg)] text-[var(--brand)]' : 'text-[var(--ink-muted)] hover-surface'
              }`}
            >
              Activity
            </Link>
            <Link
              to="/runner"
              className={`pressable rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                isCourier ? 'bg-[var(--bg)] text-[var(--brand)]' : 'text-[var(--ink-muted)] hover-surface'
              }`}
            >
              Courier Hub
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <BackendStatusDot />
            {session ? (
              <button
                type="button"
                onClick={clearStoredSession}
                title="Sign out"
                className="pressable hover-surface inline-flex min-h-9 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--ink)]"
              >
                {session.user.fullName.split(' ')[0]} · Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="pressable hover-brand inline-flex min-h-9 items-center rounded-full bg-[var(--brand)] px-3.5 py-1 text-xs font-semibold text-white"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-24 sm:px-6 md:py-6 md:pb-10 lg:px-8 lg:py-8">
        <Routes>
          <Route path="/" element={<SendPackagePage onRequireAuth={() => setAuthOpen(true)} />} />
          <Route path="/orders" element={<ActivityPage onRequireAuth={() => setAuthOpen(true)} />} />
          <Route path="/d/:code" element={<TrackingPage />} />
          <Route path="/runner" element={<CourierHubPage onRequireAuth={() => setAuthOpen(true)} />} />
        </Routes>
      </main>

      <nav
        aria-label="Mobile navigation"
        className="safe-bottom fixed inset-x-0 bottom-0 z-20 grid grid-cols-3 border-t border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-sm md:hidden"
      >
        <Link
          to="/"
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
