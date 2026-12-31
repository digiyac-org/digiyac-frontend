import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, clearStoredSession } from '@digiyac/shared';
import { BrandLogo } from '../components/BrandLogo';
import { Seo } from '../components/Seo';

const MAX_PASSWORD_UTF8_BYTES = 72;

function getUtf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryToken = (searchParams.get('token') ?? '').trim();

  const [token, setToken] = useState(queryToken);
  const [fromLink, setFromLink] = useState(Boolean(queryToken));
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const completedHeadingRef = useRef<HTMLHeadingElement>(null);

  // Sync any new ?token= navigation into state and immediately strip it from the URL & browser history.
  useEffect(() => {
    if (searchParams.has('token')) {
      const nextToken = (searchParams.get('token') ?? '').trim();
      if (nextToken) {
        setToken(nextToken);
        setFromLink(true);
        setCompleted(false);
        setError(null);
      }
      navigate('/reset-password', { replace: true });
    }
  }, [searchParams, navigate]);

  useEffect(() => {
    if (completed) {
      completedHeadingRef.current?.focus();
    }
  }, [completed]);

  const hasMixedPassword =
    newPassword.length >= 8 &&
    /[A-Za-z]/.test(newPassword) &&
    /[^A-Za-z\s]/.test(newPassword);
  const strengthLevel =
    newPassword.length === 0 ? 0 : newPassword.length < 8 ? 1 : hasMixedPassword ? 3 : 2;
  const strengthTone =
    strengthLevel === 1
      ? 'weak'
      : strengthLevel === 2
        ? 'good'
        : strengthLevel === 3
          ? 'strong'
          : 'empty';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedToken = token.trim();
    if (!trimmedToken) {
      setError('Enter the password reset token from your email or WhatsApp message.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword.includes('\0')) {
      setError('Password contains unsupported characters.');
      return;
    }
    if (getUtf8ByteLength(newPassword) > MAX_PASSWORD_UTF8_BYTES) {
      setError('Password exceeds the 72-byte limit. Use a shorter password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Re-enter both fields.');
      return;
    }

    setBusy(true);
    try {
      await api.auth.confirmPasswordReset({ token: trimmedToken, newPassword });
      clearStoredSession();
      setCompleted(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'This reset token is invalid or expired. Request a fresh reset link.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-shell safe-x safe-top safe-bottom">
      <Seo
        title="Choose a new password"
        description="Set a new password for your DIGIYAC account."
        path="/reset-password"
        noindex
      />
      <header className="signup-chooser__topbar">
        <Link to="/" aria-label="DIGIYAC home">
          <BrandLogo />
        </Link>
        <Link to="/login" className="signup-chooser__home-btn pressable">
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
          <span>Back to log in</span>
        </Link>
      </header>

      <main className="login-shell__stage dash-enter">
        <div className="login-card">
          <div className="login-flow login-step">
            {!completed ? (
              <>
                <h1 className="login-title font-display">Choose a new password</h1>
                <p className="login-subtitle">
                  Use at least 8 characters. Updating your password signs out all existing devices.
                </p>

                <form onSubmit={handleSubmit} className="login-form">
                  {fromLink ? (
                    <div className="login-id-pill">
                      <span className="login-id-pill__value">Reset token loaded from link</span>
                      <button
                        type="button"
                        className="login-id-pill__change"
                        onClick={() => setFromLink(false)}
                      >
                        Edit token
                      </button>
                    </div>
                  ) : (
                    <div className="login-field">
                      <label htmlFor="reset-token" className="login-label">
                        Reset token
                      </label>
                      <input
                        id="reset-token"
                        type="text"
                        required
                        autoFocus={!fromLink}
                        autoComplete="one-time-code"
                        autoCapitalize="none"
                        autoCorrect="off"
                        aria-invalid={Boolean(error)}
                        value={token}
                        onChange={(e) => {
                          setToken(e.target.value);
                          if (error) setError(null);
                        }}
                        placeholder="Paste your reset token"
                        className="login-input"
                      />
                    </div>
                  )}

                  <div className="login-field">
                    <label htmlFor="reset-new-password" className="login-label">
                      New password
                    </label>
                    <div className="relative">
                      <input
                        id="reset-new-password"
                        required
                        autoFocus={fromLink}
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        minLength={8}
                        maxLength={72}
                        aria-invalid={Boolean(error)}
                        value={newPassword}
                        onChange={(e) => {
                          setNewPassword(e.target.value);
                          if (error) setError(null);
                        }}
                        placeholder="At least 8 characters"
                        className="login-input login-input--password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide passwords' : 'Show passwords'}
                        aria-pressed={showPassword}
                        className="login-eye"
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <path
                            d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.7" />
                          {showPassword && (
                            <path
                              d="m4 4 16 16"
                              stroke="currentColor"
                              strokeWidth="1.7"
                              strokeLinecap="round"
                            />
                          )}
                        </svg>
                      </button>
                    </div>
                    <div className="wizard-strength" data-tone={strengthTone} aria-hidden="true">
                      {[1, 2, 3].map((segment) => (
                        <span
                          key={segment}
                          className={`wizard-strength__seg${
                            segment <= strengthLevel ? ' wizard-strength__seg--active' : ''
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="login-field">
                    <label htmlFor="reset-confirm-password" className="login-label">
                      Confirm new password
                    </label>
                    <input
                      id="reset-confirm-password"
                      required
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={72}
                      aria-invalid={Boolean(error)}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="Re-enter your new password"
                      className="login-input"
                    />
                  </div>

                  {error && (
                    <div role="alert" className="login-error">
                      {error}
                    </div>
                  )}

                  <button type="submit" disabled={busy} className="login-btn-primary">
                    {busy ? 'Updating password...' : 'Update password'}
                  </button>
                </form>

                <div className="login-card__footer">
                  <p className="login-card__guest-row">
                    Need a new token?{' '}
                    <Link to="/forgot-password" className="login-text-link">
                      Request another reset
                    </Link>
                  </p>
                </div>
              </>
            ) : (
              <div className="login-status-view" role="status" aria-live="polite">
                <div className="login-status-badge" aria-hidden="true">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M5 12.5 9.5 17 19 7.5"
                      stroke="currentColor"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <h1 ref={completedHeadingRef} tabIndex={-1} className="login-title font-display">
                  Password updated
                </h1>
                <p className="login-subtitle">
                  Your password has been changed and all previous sessions were signed out.
                </p>
                <div className="login-status-actions">
                  <Link to="/login" className="login-btn-primary">
                    Log in with new password
                  </Link>
                </div>
              </div>
            )}
          </div>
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
