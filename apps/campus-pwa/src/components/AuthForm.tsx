import { useState, type FormEvent } from 'react';
import { api, DEFAULT_UNIVERSITY_ID, saveStoredSession } from '@digiyac/shared';

export type AuthMode = 'login' | 'register' | 'guest';
export type SignupIntent = 'student' | 'courier';

interface AuthFormProps {
  mode: AuthMode;
  signupIntent?: SignupIntent;
  onSignupIntentChange?: (intent: SignupIntent) => void;
  onModeChange: (mode: AuthMode) => void;
  onSuccess: (intent: SignupIntent) => void;
  headingId?: string;
}

const INPUT_CLASS =
  'h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-medium text-[#0b2230] placeholder:text-slate-500 outline-none transition-[border-color,background-color] duration-150 focus:border-[#0284c7] focus:bg-white';

export function AuthForm({
  mode,
  signupIntent = 'student',
  onSignupIntentChange,
  onModeChange,
  onSuccess,
  headingId,
}: AuthFormProps) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function switchMode(next: AuthMode) {
    setError(null);
    setShowPassword(false);
    onModeChange(next);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res =
        mode === 'login'
          ? await api.auth.login({ identifier: identifier.trim(), password })
          : mode === 'register'
            ? await api.auth.register({
                fullName: fullName.trim(),
                phone: phone.trim(),
                email: email.trim(),
                password,
                universityId: DEFAULT_UNIVERSITY_ID,
              })
            : await api.auth.guest({
                fullName: fullName.trim(),
                phone: phone.trim(),
                universityId: DEFAULT_UNIVERSITY_ID,
              });

      if (res.data) {
        saveStoredSession(res.data);
        onSuccess(mode === 'register' ? signupIntent : 'student');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Check your details and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div>
        <h1
          id={headingId}
          className="font-display text-2xl font-extrabold tracking-[-0.025em] text-[#0b2230] sm:text-3xl"
        >
          {mode === 'login'
            ? 'Welcome back'
            : mode === 'register'
              ? signupIntent === 'courier'
                ? 'Apply as a TTU courier'
                : 'Create your account'
              : 'Quick guest pass'}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {mode === 'login'
            ? 'Sign in to send packages or track your TTU deliveries.'
            : mode === 'register'
              ? signupIntent === 'courier'
                ? 'Create your student account first, then complete quick courier KYC to keep 80% per delivery.'
                : 'Send keys, notes, or parcels across TTU, Takoradi.'
              : 'Send a package right away using just your WhatsApp number.'}
        </p>
      </div>

      {mode !== 'guest' ? (
        <div
          role="group"
          aria-label="Account mode"
          className="mt-7 grid grid-cols-2 rounded-xl bg-slate-100 p-1"
        >
          <button
            type="button"
            aria-pressed={mode === 'login'}
            onClick={() => switchMode('login')}
            className={`pressable min-h-9 rounded-lg text-xs font-bold ${
              mode === 'login' ? 'bg-white text-[#0b2230] shadow-xs' : 'text-slate-600 hover:text-[#0b2230]'
            }`}
          >
            Log in
          </button>
          <button
            type="button"
            aria-pressed={mode === 'register'}
            onClick={() => switchMode('register')}
            className={`pressable min-h-9 rounded-lg text-xs font-bold ${
              mode === 'register' ? 'bg-white text-[#0b2230] shadow-xs' : 'text-slate-600 hover:text-[#0b2230]'
            }`}
          >
            Sign up
          </button>
        </div>
      ) : (
        <div className="mt-5">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className="text-xs font-semibold text-[#0369a1] underline decoration-[#0369a1]/40 underline-offset-4 hover:decoration-[#0369a1]"
          >
            Back to Log in or Sign up
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {mode === 'register' && onSignupIntentChange && (
          <div role="group" aria-label="Account purpose" className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              aria-pressed={signupIntent === 'student'}
              onClick={() => onSignupIntentChange('student')}
              className={`pressable rounded-xl border p-3 text-left ${
                signupIntent === 'student'
                  ? 'border-[#0284c7] bg-[#f4faff] text-[#0b2230]'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              <div className="text-xs font-bold text-[#0b2230]">Send packages</div>
              <div className="mt-0.5 text-[11px] text-slate-600">Student user account</div>
            </button>
            <button
              type="button"
              aria-pressed={signupIntent === 'courier'}
              onClick={() => onSignupIntentChange('courier')}
              className={`pressable rounded-xl border p-3 text-left ${
                signupIntent === 'courier'
                  ? 'border-[#0284c7] bg-[#f4faff] text-[#0b2230]'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              <div className="text-xs font-bold text-[#0b2230]">Deliver &amp; earn</div>
              <div className="mt-0.5 text-[11px] text-slate-600">Apply as TTU courier</div>
            </button>
          </div>
        )}

        {mode !== 'login' && (
          <div>
            <label htmlFor="auth-fullname" className="mb-1.5 block text-xs font-semibold text-[#0b2230]">
              Full name
            </label>
            <input
              id="auth-fullname"
              required
              autoFocus
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ama Mensah"
              className={INPUT_CLASS}
            />
          </div>
        )}

        {mode === 'login' ? (
          <div>
            <label htmlFor="auth-identifier" className="mb-1.5 block text-xs font-semibold text-[#0b2230]">
              Phone or university email
            </label>
            <input
              id="auth-identifier"
              required
              autoFocus
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="+233241234567 or ama@ttu.edu.gh"
              className={INPUT_CLASS}
            />
          </div>
        ) : (
          <div>
            <label htmlFor="auth-phone" className="mb-1.5 block text-xs font-semibold text-[#0b2230]">
              WhatsApp phone
            </label>
            <input
              id="auth-phone"
              required
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+233241234567"
              className={INPUT_CLASS}
            />
          </div>
        )}

        {mode === 'register' && (
          <div>
            <label htmlFor="auth-email" className="mb-1.5 block text-xs font-semibold text-[#0b2230]">
              University email
            </label>
            <input
              id="auth-email"
              required
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ama@ttu.edu.gh"
              className={INPUT_CLASS}
            />
          </div>
        )}

        {mode !== 'guest' && (
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="auth-password" className="text-xs font-semibold text-[#0b2230]">
                Password
              </label>
              {mode === 'register' && <span className="text-xs text-slate-500">8+ characters</span>}
            </div>
            <div className="relative">
              <input
                id="auth-password"
                required
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className={`${INPUT_CLASS} pr-16`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-semibold text-slate-600 hover:text-[#0b2230]"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-[var(--danger-tint)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger)]"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="pressable mt-1 min-h-12 w-full rounded-full bg-[#a9e6ff] px-6 text-sm font-bold text-[#0b2230] hover:bg-[#8fdcff] disabled:opacity-60"
        >
          {busy
            ? 'Signing in...'
            : mode === 'login'
              ? 'Log in'
              : mode === 'register'
                ? signupIntent === 'courier'
                  ? 'Continue to courier KYC'
                  : 'Create student account'
                : 'Continue as guest'}
        </button>
      </form>

      {mode !== 'guest' && (
        <div className="mt-6 border-t border-slate-100 pt-5 text-center text-xs text-slate-600">
          Sending a one-off parcel?{' '}
          <button
            type="button"
            onClick={() => switchMode('guest')}
            className="font-bold text-[#0b2230] underline decoration-slate-300 underline-offset-4 hover:decoration-[#0b2230]"
          >
            Continue as guest
          </button>
        </div>
      )}
    </div>
  );
}
