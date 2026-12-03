import { useState } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { clearStoredSession } from '@digiyac/shared';
import { AuthSheet } from './components/AuthSheet';
import { BrandLogo } from './components/BrandLogo';
import { useSession } from './hooks/useSession';
import { ActivityPage } from './pages/ActivityPage';
import { CourierHubPage } from './pages/CourierHubPage';
import { HomePage } from './pages/HomePage';
import { SendPackagePage } from './pages/SendPackagePage';
import { TrackingPage } from './pages/TrackingPage';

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
    <div className="safe-x flex min-h-dvh flex-col bg-white text-[#0b2230]">
      <header className="safe-top sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link to="/" aria-label="DIGIYAC home">
              <BrandLogo />
            </Link>

            <nav aria-label="Primary navigation" className="hidden items-center gap-1.5 md:flex">
              <Link
                to="/send"
                className={`pressable rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                  isSend
                    ? 'bg-[#e6f7ff] text-[#0b2230]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#0b2230]'
                }`}
              >
                Send
              </Link>
              <Link
                to="/orders"
                className={`pressable rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                  isOrders
                    ? 'bg-[#e6f7ff] text-[#0b2230]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#0b2230]'
                }`}
              >
                Activity
              </Link>
              <Link
                to="/runner"
                className={`pressable rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                  isCourier
                    ? 'bg-[#e6f7ff] text-[#0b2230]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#0b2230]'
                }`}
              >
                Courier
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {session ? (
              <>
                <span className="hidden rounded-full bg-slate-100 px-3.5 py-2 text-xs font-semibold text-[#0b2230] sm:inline-flex">
                  {session.user.fullName.split(' ')[0]}
                </span>
                <button
                  type="button"
                  onClick={clearStoredSession}
                  className="pressable inline-flex min-h-10 items-center rounded-full bg-[#a9e6ff] px-4 py-2 text-xs font-bold text-[#0b2230] hover:bg-[#8fdcff]"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openAuth('login')}
                  className="pressable inline-flex min-h-10 items-center rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold text-[#0b2230] hover:bg-slate-200"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => openAuth('register')}
                  className="pressable inline-flex min-h-10 items-center rounded-full bg-[#a9e6ff] px-5 py-2 text-sm font-bold text-[#0b2230] hover:bg-[#8fdcff]"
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

      <footer className="border-t border-slate-200 bg-white pt-12 pb-24 md:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2.5">
              <BrandLogo />
              <p className="max-w-[30ch] text-xs leading-relaxed text-slate-600">
                Peer-to-peer campus package delivery built for Ghanaian universities.
              </p>
              <p className="text-xs font-semibold text-[#0b2230]">
                Pilot campus: Takoradi Technical University (TTU)
              </p>
            </div>

            <div>
              <div className="text-xs font-bold text-[#0b2230]">Platform</div>
              <ul className="mt-3 space-y-2 text-xs font-medium text-slate-600">
                <li>
                  <Link to="/send" className="hover:text-[#0b2230]">
                    Send a package
                  </Link>
                </li>
                <li>
                  <Link to="/orders" className="hover:text-[#0b2230]">
                    Track activity
                  </Link>
                </li>
                <li>
                  <Link to="/runner" className="hover:text-[#0b2230]">
                    Courier Hub
                  </Link>
                </li>
                <li>
                  <a href="/#campus-radar" className="hover:text-[#0b2230]">
                    Campus map
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <div className="text-xs font-bold text-[#0b2230]">Trust &amp; Safety</div>
              <ul className="mt-3 space-y-2 text-xs font-medium text-slate-600">
                <li>4-digit OTP escrow</li>
                <li>50m arrival geofence</li>
                <li>Verified student IDs</li>
                <li>Package delivery only</li>
              </ul>
            </div>

            <div>
              <div className="text-xs font-bold text-[#0b2230]">Ghana Rollout</div>
              <ul className="mt-3 space-y-2 text-xs font-medium text-slate-600">
                <li className="font-semibold text-[#0b2230]">TTU Takoradi · Active</li>
                <li>KNUST Kumasi · Next</li>
                <li>UG Legon · Planned</li>
                <li>UCC Cape Coast · Planned</li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500">
            <span>© 2026 DIGIYAC Ghana · Campus package delivery only</span>
            <span>GHS (GH₵) · Peer-to-peer student dispatch</span>
          </div>
        </div>
      </footer>

      <nav
        aria-label="Mobile navigation"
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[var(--border)] bg-white/95 backdrop-blur-md md:hidden"
      >
        <Link
          to="/"
          className={`pressable flex min-h-12 items-center justify-center text-xs font-semibold ${
            isHome ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'
          }`}
        >
          Home
        </Link>
        <Link
          to="/send"
          className={`pressable flex min-h-12 items-center justify-center text-xs font-semibold ${
            isSend ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'
          }`}
        >
          Send
        </Link>
        <Link
          to="/orders"
          className={`pressable flex min-h-12 items-center justify-center text-xs font-semibold ${
            isOrders ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'
          }`}
        >
          Activity
        </Link>
        <Link
          to="/runner"
          className={`pressable flex min-h-12 items-center justify-center text-xs font-semibold ${
            isCourier ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'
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
