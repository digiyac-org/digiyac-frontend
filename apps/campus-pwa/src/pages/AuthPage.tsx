import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { getStoredSession } from '@digiyac/shared';
import { AuthForm, type AuthMode, type SignupIntent } from '../components/AuthForm';
import { BrandLogo } from '../components/BrandLogo';
import { useSession } from '../hooks/useSession';

interface AuthPageProps {
  initialMode: 'login' | 'register';
}

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

export function getSafeRedirectPath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return null;
  if (hasControlChars(raw)) return null;
  try {
    const parsed = new URL(raw, window.location.origin);
    if (parsed.origin !== window.location.origin) return null;
    const normalizedPath = parsed.pathname.toLowerCase().replace(/\/+$/, '');
    if (
      normalizedPath === '/login' ||
      normalizedPath === '/signup' ||
      normalizedPath === '/forgot-password' ||
      normalizedPath === '/reset-password'
    ) {
      return null;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

export function AuthPage({ initialMode }: AuthPageProps) {
  const session = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const rawIntent = searchParams.get('intent');
  const explicitIntent: SignupIntent | null =
    rawIntent === 'customer' || rawIntent === 'courier' ? rawIntent : null;
  const signupIntent: SignupIntent = explicitIntent ?? 'customer';
  const signupStep: 'choose' | 'form' = explicitIntent ? 'form' : 'choose';

  const from = (location.state as { from?: unknown } | null)?.from;
  const explicitTarget = getSafeRedirectPath(from);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (session) {
      const target =
        explicitTarget ??
        ((mode === 'register' && signupIntent === 'courier') || session.user.role === 'RUNNER'
          ? '/runner'
          : '/');
      navigate(target, { replace: true });
    }
  }, [session, navigate, explicitTarget, mode, signupIntent]);

  function handleModeChange(next: AuthMode) {
    if (next === 'login') {
      setMode('login');
      navigate('/login', { replace: true, state: location.state });
      return;
    }
    if (next === 'register') {
      setMode('register');
      navigate('/signup', { replace: true, state: location.state });
      return;
    }
    setMode('guest');
  }

  function handleIntentChange(nextIntent: SignupIntent) {
    setSearchParams({ intent: nextIntent }, { replace: true, state: location.state });
  }

  function handleChangeRole() {
    setSearchParams({}, { replace: true, state: location.state });
  }

  const isCourierSignup = mode === 'register' && signupIntent === 'courier';

  if (mode === 'register' && signupStep === 'choose') {
    return (
      <div className="signup-chooser safe-x safe-top safe-bottom">
        <header className="signup-chooser__topbar">
          <Link to="/" aria-label="DIGIYAC home">
            <BrandLogo />
          </Link>
          <Link to="/" className="signup-chooser__home-btn pressable">
            <svg
              className="signup-chooser__home-arrow"
              width="15"
              height="15"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M10 3.5 5.5 8 10 12.5"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Back to home</span>
          </Link>
        </header>

        <main className="signup-chooser__stage dash-enter">
          <h1 className="signup-chooser__title font-display">Welcome to DIGIYAC</h1>
          <p className="signup-chooser__subtitle">Which describes you best?</p>

          <div className="signup-chooser__grid">
            <button
              type="button"
              className="signup-choice"
              onClick={() => handleIntentChange('customer')}
            >
              <span
                className="signup-choice__visual signup-choice__visual--customer"
                aria-hidden="true"
              >
                <img
                  src="/images/signup-sender.jpg"
                  alt=""
                  className="signup-choice__art"
                />
              </span>
              <span className="signup-choice__label">
                I want to send
                <span className="signup-choice__arrow" aria-hidden="true">
                  →
                </span>
              </span>
              <span className="signup-choice__desc">Send parcels across Takoradi &amp; Ghana</span>
            </button>

            <button
              type="button"
              className="signup-choice"
              onClick={() => handleIntentChange('courier')}
            >
              <span
                className="signup-choice__visual signup-choice__visual--courier"
                aria-hidden="true"
              >
                <img
                  src="/images/signup-courier.jpg"
                  alt=""
                  className="signup-choice__art"
                />
              </span>
              <span className="signup-choice__label">
                I&apos;m a courier
                <span className="signup-choice__arrow" aria-hidden="true">
                  →
                </span>
              </span>
              <span className="signup-choice__desc">
                Deliver locally or on inter-city trips
              </span>
            </button>
          </div>

          <div className="signup-chooser__footer">
            <p className="signup-chooser__login-row">
              <span>Already have an account?</span>{' '}
              <button
                type="button"
                className="signup-chooser__login-btn"
                onClick={() => handleModeChange('login')}
              >
                Log in
              </button>
            </p>
            <p className="signup-chooser__guest-row">
              <span>Just sending one parcel?</span>{' '}
              <button
                type="button"
                className="signup-chooser__guest-btn"
                onClick={() => handleModeChange('guest')}
              >
                Continue as guest
              </button>
            </p>
          </div>
        </main>
      </div>
    );
  }

  if (mode === 'register' && signupStep === 'form') {
    return (
      <div className="signup-focused-page safe-top safe-bottom">
        <header className="signup-focused__topbar">
          <div className="signup-focused__topbar-inner safe-x">
            <Link to="/" aria-label="DIGIYAC home">
              <BrandLogo />
            </Link>
            <div className="signup-focused__switch">
              <span className="signup-focused__switch-prompt">
                {isCourierSignup ? 'Just sending parcels?' : 'Want to deliver?'}
              </span>
              <button
                type="button"
                className="signup-focused__switch-btn"
                onClick={() => handleIntentChange(isCourierSignup ? 'customer' : 'courier')}
              >
                {isCourierSignup ? 'Sign up to send' : 'Apply as a courier'}
              </button>
            </div>
          </div>
        </header>

        <main className="signup-focused__stage safe-x dash-enter">
          <AuthForm
            mode="register"
            signupIntent={signupIntent}
            onSignupIntentChange={handleIntentChange}
            onModeChange={handleModeChange}
            onBackToRole={handleChangeRole}
            appearance="focused"
            hideIntentToggle
            onSuccess={(intent) => {
              const role = getStoredSession()?.user.role;
              if (explicitTarget) {
                navigate(explicitTarget, { replace: true });
              } else if (intent === 'courier' || role === 'RUNNER') {
                navigate('/runner', { replace: true });
              } else {
                navigate('/', { replace: true });
              }
            }}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="login-shell safe-x safe-top safe-bottom">
      <header className="signup-chooser__topbar">
        <Link to="/" aria-label="DIGIYAC home">
          <BrandLogo />
        </Link>
        <Link to="/" className="signup-chooser__home-btn pressable">
          <svg
            className="signup-chooser__home-arrow"
            width="15"
            height="15"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M10 3.5 5.5 8 10 12.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>Back to home</span>
        </Link>
      </header>

      <main className="login-shell__stage dash-enter">
        <div key={mode} className="login-card">
          <AuthForm
            mode={mode}
            signupIntent={signupIntent}
            onSignupIntentChange={handleIntentChange}
            onModeChange={handleModeChange}
            appearance="focused"
            hideIntentToggle
            onSuccess={(intent) => {
              const role = getStoredSession()?.user.role;
              if (explicitTarget) {
                navigate(explicitTarget, { replace: true });
              } else if (intent === 'courier' || role === 'RUNNER') {
                navigate('/runner', { replace: true });
              } else {
                navigate('/', { replace: true });
              }
            }}
          />
        </div>
      </main>

      <footer className="login-shell__footer">
        <span>© 2026 DIGIYAC</span>
        <span aria-hidden="true">·</span>
        <Link to="/privacy-policy">Privacy Policy</Link>
        <span aria-hidden="true">·</span>
        <Link to="/terms">Terms</Link>
      </footer>
    </div>
  );
}
