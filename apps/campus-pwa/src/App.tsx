import { useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { api, clearStoredSession, saveStoredSession } from '@digiyac/shared';
import { AuthSheet } from './components/AuthSheet';
import { BrandLogo } from './components/BrandLogo';
import { SiteFooter } from './components/SiteFooter';
import { ThemeToggle } from './components/ThemeToggle';
import { useSession } from './hooks/useSession';
import { ActivityPage } from './pages/ActivityPage';
import { OrderChatPage } from './pages/OrderChatPage';
import { AuthPage } from './pages/AuthPage';
import {
  AboutPage,
  ContactPage,
  FaqsPage,
  HelpCenterPage,
  ReportIssuePage,
  ServicesPage,
} from './pages/CompanyPages';
import { IdentityVerificationPage, PaymentPolicyPage } from './pages/CompliancePages';
import { CourierHubPage } from './pages/CourierHubPage';
import { HomePage } from './pages/HomePage';
import {
  CookiePolicyPage,
  PrivacyPolicyPage,
  RefundPolicyPage,
  TermsPage,
} from './pages/LegalPages';
import { SendPackagePage } from './pages/SendPackagePage';
import { StudentDashboardPage } from './pages/StudentDashboardPage';
import { TrackingPage } from './pages/TrackingPage';
import { TrustCenterPage } from './pages/TrustCenterPage';

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname, hash]);
  return null;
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

  useEffect(() => {
    if (!session?.accessToken) return;
    let cancelled = false;

    async function syncSessionRole() {
      try {
        const meRes = await api.auth.me();
        if (cancelled || !meRes.data || !session) return;
        if (meRes.data.role !== session.user.role) {
          const refreshed = await api.auth.refresh();
          if (!cancelled && refreshed.data) {
            saveStoredSession(refreshed.data);
          }
        }
      } catch {
        // ignore transient background sync errors
      }
    }

    void syncSessionRole();
    const onFocus = () => void syncSessionRole();
    window.addEventListener('focus', onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
    };
  }, [session?.user.id, session?.user.role]);

  const isAuthRoute = location.pathname === '/login' || location.pathname === '/signup';
  const isHome = location.pathname === '/';
  const isSend = location.pathname.startsWith('/send');
  const isOrders = location.pathname.startsWith('/orders') || location.pathname.startsWith('/d/');
  const isCourier = location.pathname.startsWith('/runner') || location.pathname.startsWith('/courier');
  const isCourierRole =
    session?.user.role === 'RUNNER' || session?.user.role === 'ADMIN' || session?.user.role === 'SUPER_ADMIN';

  if (isAuthRoute) {
    return (
      <Routes>
        <Route path="/login" element={<AuthPage initialMode="login" />} />
        <Route path="/signup" element={<AuthPage initialMode="register" />} />
      </Routes>
    );
  }

  return (
    <div className="safe-x flex min-h-dvh flex-col bg-white text-[#0b2230]">
      <header className="safe-top sticky top-0 z-30 border-b border-slate-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-6 px-5 sm:px-8">
          <div className="flex items-center gap-10">
            <Link to="/" aria-label="DIGIYAC home">
              <BrandLogo />
            </Link>

            <nav aria-label="Primary navigation" className="hidden items-center gap-7 md:flex">
              {session && (
                <Link
                  to="/"
                  className={`pressable py-1 text-sm ${isHome ? 'font-bold text-[#0b2230]' : 'font-medium text-slate-500 hover:text-[#0b2230]'
                    }`}
                >
                  Home
                </Link>
              )}
              <Link
                to="/send"
                className={`pressable py-1 text-sm ${isSend ? 'font-bold text-[#0b2230]' : 'font-medium text-slate-500 hover:text-[#0b2230]'
                  }`}
              >
                Send
              </Link>
              <Link
                to="/orders"
                className={`pressable py-1 text-sm ${isOrders ? 'font-bold text-[#0b2230]' : 'font-medium text-slate-500 hover:text-[#0b2230]'
                  }`}
              >
                Activity
              </Link>
              {isCourierRole ? (
                <Link
                  to="/runner"
                  className={`pressable py-1 text-sm ${isCourier ? 'font-bold text-[#0b2230]' : 'font-medium text-slate-500 hover:text-[#0b2230]'
                    }`}
                >
                  Courier
                </Link>
              ) : (
                <Link
                  to="/runner"
                  className={`pressable py-1 text-sm ${isCourier ? 'font-bold text-[#0b2230]' : 'font-medium text-slate-500 hover:text-[#0b2230]'
                    }`}
                >
                  Become a courier
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            {session ? (
              <>
                <span className="hidden text-xs font-semibold text-slate-500 sm:inline">
                  {session.user.fullName.split(' ')[0]}
                </span>
                <button
                  type="button"
                  onClick={clearStoredSession}
                  className="pressable inline-flex min-h-10 items-center rounded-full bg-[#7356ed] px-4 py-2 text-xs font-bold text-[#0b2230] hover:bg-[#5d43df]"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  state={{ from: location.pathname }}
                  className="pressable inline-flex min-h-10 items-center px-3 py-2 text-sm font-medium text-slate-600 hover:text-[#0b2230]"
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  state={{ from: location.pathname }}
                  className="pressable inline-flex min-h-10 items-center rounded-full bg-[#7356ed] px-5 py-2 text-sm font-bold text-[#0b2230] hover:bg-[#5d43df]"
                >
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main
        className={
          isHome && !session
            ? 'flex-1 pb-16 md:pb-0'
            : 'mx-auto w-full max-w-6xl flex-1 px-5 pt-8 pb-24 sm:px-8 md:py-10 md:pb-16'
        }
      >
        <Routes>
          <Route path="/" element={session ? <StudentDashboardPage /> : <HomePage />} />
          <Route path="/send" element={<SendPackagePage onRequireAuth={() => openAuth('login')} />} />
          <Route path="/orders" element={<ActivityPage onRequireAuth={() => openAuth('login')} />} />
          <Route path="/orders/:orderId/chat" element={<OrderChatPage onRequireAuth={() => openAuth('login')} />} />
          <Route path="/d/:code" element={<TrackingPage />} />
          <Route path="/runner" element={<CourierHubPage onRequireAuth={() => openAuth('login')} />} />
          <Route path="/courier" element={<Navigate to="/runner" replace />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/help" element={<HelpCenterPage />} />
          <Route path="/faqs" element={<FaqsPage />} />
          <Route path="/report-issue" element={<ReportIssuePage />} />
          <Route path="/trust-center" element={<TrustCenterPage />} />
          <Route path="/payment-policy" element={<PaymentPolicyPage />} />
          <Route path="/identity-verification" element={<IdentityVerificationPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/refund-policy" element={<RefundPolicyPage />} />
          <Route path="/cookie-policy" element={<CookiePolicyPage />} />
        </Routes>
      </main>

      <SiteFooter />

      <nav
        aria-label="Mobile navigation"
        className={`safe-bottom fixed inset-x-0 bottom-0 z-30 grid border-t border-slate-100 bg-white/95 backdrop-blur-md md:hidden ${isCourierRole ? 'grid-cols-4' : 'grid-cols-3'
          }`}
      >
        <Link
          to="/"
          className={`pressable flex min-h-12 items-center justify-center text-xs font-semibold ${isHome ? 'text-[#0b2230]' : 'text-slate-500'
            }`}
        >
          Home
        </Link>
        <Link
          to="/send"
          className={`pressable flex min-h-12 items-center justify-center text-xs font-semibold ${isSend ? 'text-[#0b2230]' : 'text-slate-500'
            }`}
        >
          Send
        </Link>
        <Link
          to="/orders"
          className={`pressable flex min-h-12 items-center justify-center text-xs font-semibold ${isOrders ? 'text-[#0b2230]' : 'text-slate-500'
            }`}
        >
          Activity
        </Link>
        {isCourierRole && (
          <Link
            to="/runner"
            className={`pressable flex min-h-12 items-center justify-center text-xs font-semibold ${isCourier ? 'text-[#0b2230]' : 'text-slate-500'
              }`}
          >
            Courier
          </Link>
        )}
      </nav>

      <AuthSheet open={authOpen} initialMode={authMode} onClose={() => setAuthOpen(false)} />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <AppShell />
    </BrowserRouter>
  );
}
