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
    <div className="mx-auto flex min-h-dvh max-w-[440px] flex-col border-x border-[var(--border)] bg-[var(--bg)]">
      <header className="safe-top sticky top-0 z-20 flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg)]/95 px-4 py-3 backdrop-blur-sm">
        <Link to="/" className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--brand)] text-xs font-bold text-white">
            D
          </span>
          <span className="text-sm font-bold tracking-tight text-[var(--ink)]">DIGIYAC</span>
        </Link>

        <div className="flex items-center gap-2">
          <BackendStatusDot />
          {session ? (
            <button
              type="button"
              onClick={clearStoredSession}
              title="Sign out"
              className="pressable hover-surface rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink)]"
            >
              {session.user.fullName.split(' ')[0]} · Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="pressable hover-brand rounded-full bg-[var(--brand)] px-3 py-1 text-[11px] font-semibold text-white"
            >
              Sign in
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 p-4 pb-24">
        <Routes>
          <Route path="/" element={<SendPackagePage onRequireAuth={() => setAuthOpen(true)} />} />
          <Route path="/orders" element={<ActivityPage onRequireAuth={() => setAuthOpen(true)} />} />
          <Route path="/d/:code" element={<TrackingPage />} />
          <Route path="/runner" element={<CourierHubPage onRequireAuth={() => setAuthOpen(true)} />} />
        </Routes>
      </main>

      <nav className="safe-bottom fixed bottom-0 left-1/2 z-20 grid w-full max-w-[440px] -translate-x-1/2 grid-cols-3 border-t border-[var(--border)] bg-[var(--bg)]">
        <Link
          to="/"
          className={`pressable py-3 text-center text-xs font-semibold ${
            isSend ? 'text-[var(--brand)]' : 'text-[var(--ink-muted)]'
          }`}
        >
          Send
        </Link>
        <Link
          to="/orders"
          className={`pressable py-3 text-center text-xs font-semibold ${
            isOrders ? 'text-[var(--brand)]' : 'text-[var(--ink-muted)]'
          }`}
        >
          Activity
        </Link>
        <Link
          to="/runner"
          className={`pressable py-3 text-center text-xs font-semibold ${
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
