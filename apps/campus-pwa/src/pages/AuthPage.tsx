import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { getStoredSession } from '@digiyac/shared';
import { AuthForm, type AuthMode, type SignupIntent } from '../components/AuthForm';
import { BrandLogo } from '../components/BrandLogo';
import { ThemeToggle } from '../components/ThemeToggle';
import { useSession } from '../hooks/useSession';

interface AuthPageProps {
  initialMode: 'login' | 'register';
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

  const from = (location.state as { from?: string } | null)?.from;
  const explicitTarget = from && from !== '/login' && from !== '/signup' ? from : null;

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
    <div className="auth-page safe-x safe-top safe-bottom">
      <main key={mode} className="auth-card">
        <section className="auth-card__form" aria-label="Account access">
          <div className="auth-card__topbar">
            <Link to="/" aria-label="DIGIYAC home">
              <BrandLogo />
            </Link>
            <div className="auth-card__topbar-actions">
              <ThemeToggle />
              <Link to="/" className="auth-card__home-link">
                Back to home
              </Link>
            </div>
          </div>

          <div className="auth-card__form-content">
            <AuthForm
              mode={mode}
              signupIntent={signupIntent}
              onSignupIntentChange={handleIntentChange}
              onModeChange={handleModeChange}
              appearance="split"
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

          <p className="auth-card__footnote">Takoradi, Ghana · Fast local delivery · GHS</p>
        </section>

        <aside className="auth-card__art" aria-label="Local delivery made easy">
          <div className="auth-card__art-copy">
            <span className="auth-card__eyebrow">TAKORADI, CONNECTED</span>
            <h2>Good things get there, together.</h2>
            <p>
              From documents to everyday parcels, send it across town with a verified local courier.
            </p>
          </div>
          <div className="auth-card__image-wrap">
            <img
              src="/images/hero.jpg"
              alt="A verified courier delivering a package, shown beside a map"
              className="auth-card__image"
            />
            <div className="auth-card__trust-note">
              <span className="auth-card__trust-icon" aria-hidden="true">
                ✓
              </span>
              <span>
                <strong>Built for Ghana</strong>
                <small>Simple, safe, and close by</small>
              </span>
            </div>
          </div>
          <div className="auth-card__dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </aside>
      </main>
    </div>
  );
}
