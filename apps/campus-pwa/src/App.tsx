import { useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { api, logoutSession } from '@digiyac/shared';
import { AuthSheet } from './components/AuthSheet';
import { BrandLogo } from './components/BrandLogo';
import { SiteFooter } from './components/SiteFooter';
import { ThemeToggle } from './components/ThemeToggle';
import { useSession } from './hooks/useSession';
import { ActivityPage } from './pages/ActivityPage';
import { OrderChatPage } from './pages/OrderChatPage';
import { AuthPage } from './pages/AuthPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { CheckoutPage } from './pages/CheckoutPage';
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
import { WalletPage } from './pages/WalletPage';
import { PaymentCallbackPage } from './pages/PaymentCallbackPage';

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
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logoutSession(false);
    } finally {
      setLoggingOut(false);
    }
  }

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
          // api.auth.refresh() rotates and persists atomically under the cross-tab refresh lock.
          await api.auth.refresh();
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

  const isAuthRoute =
    location.pathname === '/login' ||
    location.pathname === '/signup' ||
    location.pathname === '/forgot-password' ||
    location.pathname === '/reset-password';
  const isHome = location.pathname === '/';
  const isSend = location.pathname.startsWith('/send');
  const isOrders = location.pathname.startsWith('/orders') || location.pathname.startsWith('/d/');
  const isCourier = location.pathname.startsWith('/runner') || location.pathname.startsWith('/courier');
  const isWallet = location.pathname.startsWith('/wallet');
  const isCheckout = location.pathname.startsWith('/checkout');
  const isCourierRole =
    session?.user.role === 'RUNNER' || session?.user.role === 'ADMIN' || session?.user.role === 'SUPER_ADMIN';
  const mobileNavCols = session ? (isCourierRole ? 'grid-cols-5' : 'grid-cols-4') : 'grid-cols-3';

  if (isAuthRoute) {
    return (
      <Routes>
        <Route path="/login" element={<AuthPage initialMode="login" />} />
        <Route path="/signup" element={<AuthPage initialMode="register" />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Routes>
    );
  }

  return (
    <div className="safe-x flex min-h-dvh flex-col overflow-x-clip bg-[var(--bg)] text-[var(--ink)]">
      <header className="safe-top sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:gap-6 sm:px-8">
          <div className="flex min-w-0 items-center gap-4 lg:gap-10">
            <Link to="/" aria-label="DIGIYAC home" className="shrink-0">
              <BrandLogo />
            </Link>

            <nav aria-label="Primary navigation" className="hidden items-center gap-5 md:flex lg:gap-7">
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
              {session && (
                <>
                  <Link
                    to="/wallet"
                    className={`pressable py-1 text-sm ${isWallet ? 'font-bold text-[#0b2230]' : 'font-medium text-slate-500 hover:text-[#0b2230]'
                      }`}
                  >
                    Wallet
                  </Link>
                  <Link
                    to="/checkout"
                    className={`pressable py-1 text-sm ${isCheckout ? 'font-bold text-[#0b2230]' : 'font-medium text-slate-500 hover:text-[#0b2230]'
                      }`}
                  >
                    Checkout
                  </Link>
                </>
              )}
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

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <ThemeToggle />
            {session ? (
              <>
                <span className="hidden text-xs font-semibold text-slate-500 sm:inline">
                  {session.user.fullName.split(' ')[0]}
                </span>
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={() => void handleLogout()}
                  className="pressable inline-flex min-h-9 items-center whitespace-nowrap rounded-full bg-[#7356ed] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#5d43df] disabled:opacity-60 sm:min-h-10 sm:px-4 sm:py-2"
                >
                  {loggingOut ? 'Logging out...' : 'Log out'}
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  state={{ from: location.pathname }}
                  className="pressable inline-flex min-h-9 items-center whitespace-nowrap px-2 py-1.5 text-xs font-semibold text-slate-600 hover:text-[#0b2230] sm:min-h-10 sm:px-3 sm:py-2 sm:text-sm"
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  state={{ from: location.pathname }}
                  className="pressable inline-flex min-h-9 items-center whitespace-nowrap rounded-full bg-[#7356ed] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#5d43df] sm:min-h-10 sm:px-5 sm:py-2 sm:text-sm"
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
            ? 'min-w-0 flex-1 pb-16 md:pb-0'
            : 'mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 pt-6 pb-24 sm:px-8 md:py-10 md:pb-16'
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
          <Route path="/checkout" element={<CheckoutPage onRequireAuth={() => openAuth('login')} />} />
          <Route path="/checkout/:orderRef" element={<CheckoutPage onRequireAuth={() => openAuth('login')} />} />
          <Route path="/payment/callback" element={<PaymentCallbackPage />} />
          <Route path="/wallet" element={<WalletPage onRequireAuth={() => openAuth('login')} />} />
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
        className={`safe-bottom fixed inset-x-0 bottom-0 z-30 grid border-t border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-md md:hidden ${mobileNavCols}`}
      >
        <Link
          to="/"
          className={`pressable flex min-h-12 items-center justify-center text-[11px] font-semibold ${isHome ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'
            }`}
        >
          Home
        </Link>
        <Link
          to="/send"
          className={`pressable flex min-h-12 items-center justify-center text-[11px] font-semibold ${isSend ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'
            }`}
        >
          Send
        </Link>
        <Link
          to="/orders"
          className={`pressable flex min-h-12 items-center justify-center text-[11px] font-semibold ${isOrders ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'
            }`}
        >
          Activity
        </Link>
        {session && (
          <Link
            to="/wallet"
            className={`pressable flex min-h-12 items-center justify-center text-[11px] font-semibold ${isWallet ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'
              }`}
          >
            Wallet
          </Link>
        )}
        {isCourierRole && (
          <Link
            to="/runner"
            className={`pressable flex min-h-12 items-center justify-center text-[11px] font-semibold ${isCourier ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'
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
