import { useEffect, useState, type FormEvent } from 'react';
import { api, DEFAULT_UNIVERSITY_ID, saveStoredSession } from '@digiyac/shared';

interface AuthSheetProps {
  open: boolean;
  initialMode?: AuthMode;
  onClose: () => void;
  onAuthenticated?: () => void;
}

type AuthMode = 'login' | 'register' | 'guest';

export function AuthSheet({ open, initialMode = 'login', onClose, onAuthenticated }: AuthSheetProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError(null);
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res =
        mode === 'login'
          ? await api.auth.login({ identifier, password })
          : mode === 'register'
            ? await api.auth.register({
                fullName,
                phone,
                email,
                password,
                universityId: DEFAULT_UNIVERSITY_ID,
              })
            : await api.auth.guest({
                fullName,
                phone,
                universityId: DEFAULT_UNIVERSITY_ID,
              });

      if (res.data) {
        saveStoredSession(res.data);
        onAuthenticated?.();
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-sheet-title"
      onClick={onClose}
    >
      <div
        className="sheet-enter safe-bottom w-full max-w-[440px] rounded-t-2xl border border-[var(--border)] bg-white p-5 sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 id="auth-sheet-title" className="text-base font-semibold text-[var(--ink)]">
              {mode === 'login' ? 'Sign in to DIGIYAC' : mode === 'register' ? 'Create student account' : '10-second guest pass'}
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              {mode === 'guest'
                ? 'Send a package right away using your phone number.'
                : 'Send packages, track deliveries, or apply as a courier.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pressable rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs font-medium text-[var(--ink-muted)]"
          >
            Close
          </button>
        </div>

        <div className="mb-4 grid grid-cols-3 gap-1 rounded-full bg-[var(--surface)] p-1">
          {(
            [
              { id: 'login', label: 'Log in' },
              { id: 'register', label: 'Sign up' },
              { id: 'guest', label: 'Guest' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMode(tab.id);
                setError(null);
              }}
              className={`pressable rounded-full py-1.5 text-xs font-bold ${
                mode === tab.id ? 'bg-[var(--cta-bg)] text-white' : 'text-[var(--ink-muted)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode !== 'login' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">Full name</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ada Lovelace"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
              />
            </div>
          )}

          {mode === 'login' ? (
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">Phone or email</label>
              <input
                required
                autoCapitalize="none"
                autoCorrect="off"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="+2348012345678 or ada@uni.edu"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
              />
            </div>
          ) : (
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">WhatsApp phone</label>
              <input
                required
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+2348012345678"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
              />
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">University email</label>
              <input
                required
                type="email"
                autoCapitalize="none"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ada@unilag.edu.ng"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
              />
            </div>
          )}

          {mode !== 'guest' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">Password</label>
              <input
                required
                type="password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
              />
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-tint)] px-3 py-2 text-xs font-medium text-[var(--danger)]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="pressable hover-cta min-h-12 w-full rounded-full bg-[var(--cta-bg)] px-6 py-3 text-sm font-bold text-white disabled:opacity-60"
          >
            {busy
              ? 'Connecting...'
              : mode === 'login'
                ? 'Log in'
                : mode === 'register'
                  ? 'Create account'
                  : 'Continue as guest'}
          </button>
        </form>
      </div>
    </div>
  );
}
