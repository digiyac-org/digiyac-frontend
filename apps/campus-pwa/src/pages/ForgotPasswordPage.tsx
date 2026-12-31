import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '@digiyac/shared';
import { BrandLogo } from '../components/BrandLogo';
import { Seo } from '../components/Seo';

export function ForgotPasswordPage() {
  const location = useLocation();
  const prefilled =
    typeof (location.state as { identifier?: unknown } | null)?.identifier === 'string'
      ? ((location.state as { identifier: string }).identifier || '').trim()
      : '';

  const [identifier, setIdentifier] = useState(prefilled);
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const statusHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (submitted) {
      statusHeadingRef.current?.focus();
    }
  }, [submitted]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = identifier.trim();
    if (!trimmed) {
      setError('Enter the email address or WhatsApp number on your account.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await api.auth.requestPasswordReset({ identifier: trimmed });
      setSubmitted(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not process your request right now. Please try again shortly.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-shell safe-x safe-top safe-bottom">
      <Seo
        title="Reset your password"
        description="Request password reset instructions for your DIGIYAC account."
        path="/forgot-password"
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
            {!submitted ? (
              <>
                <h1 className="login-title font-display">Reset your password</h1>
                <p className="login-subtitle">
                  Enter your email or WhatsApp phone number and we will send reset instructions.
                </p>

                <form onSubmit={handleSubmit} className="login-form">
                  <div className="login-field">
                    <label htmlFor="forgot-identifier" className="login-label">
                      Email or WhatsApp phone
                    </label>
                    <div className="login-input-wrap">
                      <span className="login-input-icon" aria-hidden="true">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                          <path
                            d="M20 21a8 8 0 0 0-16 0"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                          />
                          <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.8" />
                        </svg>
                      </span>
                      <input
                        id="forgot-identifier"
                        type="text"
                        required
                        autoFocus
                        autoComplete="username"
                        autoCapitalize="none"
                        autoCorrect="off"
                        aria-invalid={Boolean(error)}
                        value={identifier}
                        onChange={(e) => {
                          setIdentifier(e.target.value);
                          if (error) setError(null);
                        }}
                        placeholder="ama@example.com or +233241234567"
                        className="login-input login-input--with-icon"
                      />
                    </div>
                  </div>

                  {error && (
                    <div role="alert" className="login-error">
                      {error}
                    </div>
                  )}

                  <button type="submit" disabled={busy} className="login-btn-primary">
                    {busy ? 'Sending...' : 'Send reset instructions'}
                  </button>
                </form>

                <div className="login-card__footer">
                  <p className="login-card__guest-row">
                    Already have a reset token?{' '}
                    <Link to="/reset-password" className="login-text-link">
                      Enter reset token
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
                <h1 ref={statusHeadingRef} tabIndex={-1} className="login-title font-display">
                  Check your inbox or WhatsApp
                </h1>
                <p className="login-subtitle">
                  If an account matches <strong>{identifier.trim()}</strong>, password reset
                  instructions have been sent. Reset tokens expire after 15 minutes.
                </p>

                <div className="login-status-actions">
                  <Link to="/reset-password" className="login-btn-primary">
                    Enter reset token
                  </Link>
                  <button
                    type="button"
                    className="login-btn-outline"
                    onClick={() => {
                      setSubmitted(false);
                      setError(null);
                    }}
                  >
                    Try another email or phone
                  </button>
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
