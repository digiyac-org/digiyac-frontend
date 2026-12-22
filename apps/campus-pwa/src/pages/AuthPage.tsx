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
  const [signupIntent, setSignupIntent] = useState<SignupIntent>(
    searchParams.get('intent') === 'courier' ? 'courier' : 'student',
  );

  const from = (location.state as { from?: string } | null)?.from;
  const explicitTarget = from && from !== '/login' && from !== '/signup' ? from : null;

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (searchParams.get('intent') === 'courier') {
      setSignupIntent('courier');
    }
  }, [searchParams]);

  useEffect(() => {
    if (session) {
      const target =
        explicitTarget ??
        (signupIntent === 'courier' || session.user.role === 'RUNNER' ? '/runner' : '/');
      navigate(target, { replace: true });
    }
  }, [session, navigate, explicitTarget, signupIntent]);

  function handleModeChange(next: AuthMode) {
    if (next === 'login') {
      setMode('login');
      navigate('/login', { replace: true, state: location.state });
      return;
    }
    if (next === 'register') {
      const target = signupIntent === 'courier' ? '/signup?intent=courier' : '/signup';
      navigate(target, { replace: true, state: location.state });
      return;
    }
    setMode('guest');
  }

  function handleIntentChange(nextIntent: SignupIntent) {
    setSignupIntent(nextIntent);
    if (nextIntent === 'courier') {
      setSearchParams({ intent: 'courier' }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  }

  return (
    <div className="auth-page safe-x safe-top safe-bottom">
      <main className="auth-card">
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

          <p className="auth-card__footnote">TTU, Takoradi · Campus package delivery · GHS</p>
        </section>

        <aside className="auth-card__art" aria-label="Campus delivery made easy">
          <div className="auth-card__art-copy">
            <span className="auth-card__eyebrow">YOUR CAMPUS, CONNECTED</span>
            <h2>Good things get there, together.</h2>
            <p>
              From notes to the little things you need, get it across campus with a trusted student
              courier.
            </p>
          </div>
          <div className="auth-card__image-wrap">
            <img
              src="/images/hero.jpg"
              alt="A campus courier delivering a package, shown beside a campus map"
              className="auth-card__image"
            />
            <div className="auth-card__trust-note">
              <span className="auth-card__trust-icon" aria-hidden="true">
                ✓
              </span>
              <span>
                <strong>Made for campus</strong>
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
