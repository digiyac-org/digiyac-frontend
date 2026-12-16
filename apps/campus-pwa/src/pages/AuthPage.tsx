import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { getStoredSession } from '@digiyac/shared';
import { AuthForm, type AuthMode, type SignupIntent } from '../components/AuthForm';
import { BrandLogo } from '../components/BrandLogo';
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
    <div className="safe-x flex min-h-dvh flex-col bg-white text-[#0b2230]">
      <header className="safe-top mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link to="/" aria-label="DIGIYAC home">
          <BrandLogo />
        </Link>
        <Link to="/" className="text-sm font-medium text-slate-600 hover:text-[#0b2230]">
          Back to home
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center px-5 py-10 sm:px-6 sm:py-16">
        <AuthForm
          mode={mode}
          signupIntent={signupIntent}
          onSignupIntentChange={handleIntentChange}
          onModeChange={handleModeChange}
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

      <footer className="safe-bottom mx-auto w-full max-w-6xl px-5 py-6 text-center text-xs text-slate-500 sm:px-8">
        TTU, Takoradi · Campus package delivery · GHS
      </footer>
    </div>
  );
}
