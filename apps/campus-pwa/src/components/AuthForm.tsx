import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, DEFAULT_UNIVERSITY_ID, saveStoredSession } from '@digiyac/shared';
import { LegalModal, type LegalDoc } from './LegalModal';

export type AuthMode = 'login' | 'register' | 'guest';
export type SignupIntent = 'customer' | 'courier';

interface AuthFormProps {
  mode: AuthMode;
  signupIntent?: SignupIntent;
  onSignupIntentChange?: (intent: SignupIntent) => void;
  onModeChange: (mode: AuthMode) => void;
  onBackToRole?: () => void;
  onNavigateAway?: () => void;
  onSuccess: (intent: SignupIntent) => void;
  headingId?: string;
  appearance?: 'default' | 'split' | 'focused';
  hideIntentToggle?: boolean;
}

type WizardStep = 1 | 2 | 3 | 4 | 5;
type LoginStep = 1 | 2;
type RegisteredSession = NonNullable<Awaited<ReturnType<typeof api.auth.register>>['data']>;

const INPUT_CLASS =
  'h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-medium text-[#0b2230] placeholder:text-slate-500 outline-none transition-[border-color,background-color] duration-150 focus:border-[#7356ed]';

const CITY_OPTIONS = [
  'Takoradi, Ghana',
  'Cape Coast, Ghana',
  'Kumasi, Ghana',
  'Accra, Ghana',
] as const;

const TERMS_ERROR_MESSAGE =
  'Please agree to the DIGIYAC Terms of Service and Privacy Policy to create your account.';

export function AuthForm({
  mode,
  signupIntent = 'customer',
  onSignupIntentChange,
  onModeChange,
  onBackToRole,
  onNavigateAway,
  onSuccess,
  headingId,
  appearance = 'default',
  hideIntentToggle = false,
}: AuthFormProps) {
  const isSplitAppearance = appearance === 'split';
  const isFocusedAppearance = appearance === 'focused';
  const inputClass = `${INPUT_CLASS} ${isSplitAppearance ? 'auth-form__input' : 'focus:bg-white'}`;
  const [wizardStep, setWizardStep] = useState<WizardStep>(1);
  const [loginStep, setLoginStep] = useState<LoginStep>(1);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [city, setCity] = useState<string>(CITY_OPTIONS[0]);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDoc>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [completedSession, setCompletedSession] = useState<RegisteredSession | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function finishSignupRedirect() {
    if (!completedSession) return;
    saveStoredSession(completedSession);
    onSuccess(signupIntent);
  }

  function goToWizardStep(nextStep: WizardStep) {
    setError(null);
    setWizardStep(nextStep);
  }

  function handleContactSubmit(e: FormEvent) {
    e.preventDefault();
    if (!phone.trim() || !email.trim()) {
      return;
    }
    goToWizardStep(2);
  }

  function handleNameSubmit(e: FormEvent) {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      return;
    }
    goToWizardStep(3);
  }

  function handlePasswordSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      return;
    }
    goToWizardStep(4);
  }

  function switchMode(next: AuthMode) {
    setError(null);
    setShowPassword(false);
    setLoginStep(1);
    onModeChange(next);
  }

  function handleLoginIdentifierSubmit(e: FormEvent) {
    e.preventDefault();
    if (!identifier.trim()) {
      setError('Please enter your email or WhatsApp phone number.');
      return;
    }
    setError(null);
    setLoginStep(2);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (isFocusedAppearance && mode === 'register' && !agreedToTerms) {
      setError(TERMS_ERROR_MESSAGE);
      return;
    }
    setBusy(true);
    const resolvedFullName =
      isFocusedAppearance && mode === 'register'
        ? `${firstName.trim()} ${lastName.trim()}`.trim()
        : fullName.trim();
    try {
      const res =
        mode === 'login'
          ? await api.auth.login({ identifier: identifier.trim(), password })
          : mode === 'register'
            ? await api.auth.register({
                fullName: resolvedFullName,
                phone: phone.trim(),
                email: email.trim(),
                password,
                universityId: DEFAULT_UNIVERSITY_ID,
              })
            : await api.auth.guest({
                fullName: resolvedFullName,
                phone: phone.trim(),
                universityId: DEFAULT_UNIVERSITY_ID,
              });

      if (res.data) {
        if (isFocusedAppearance && mode === 'register') {
          setCompletedSession(res.data);
          goToWizardStep(5);
          return;
        }
        saveStoredSession(res.data);
        onSuccess(mode === 'register' ? signupIntent : 'customer');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Check your details and try again.');
    } finally {
      setBusy(false);
    }
  }

  if (isFocusedAppearance && mode === 'register') {
    const hasMixedPassword =
      password.length >= 8 &&
      /[A-Za-z]/.test(password) &&
      /[^A-Za-z\s]/.test(password);
    const passwordStrengthLevel =
      password.length === 0
        ? 0
        : password.length < 8
          ? 1
          : hasMixedPassword
            ? 3
            : 2;
    const passwordStrengthTone =
      passwordStrengthLevel === 1
        ? 'weak'
        : passwordStrengthLevel === 2
          ? 'good'
          : passwordStrengthLevel === 3
            ? 'strong'
            : 'empty';
    const progressFraction = Math.min(wizardStep, 4) / 4;
    const canAdvanceName = Boolean(firstName.trim() && lastName.trim());
    const canAdvancePassword = password.length >= 8;

    const backArrowIcon = (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path
          d="M15.833 10H4.167m0 0L9.167 5m-5 5 5 5"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );

    const nextArrowIcon = (
      <svg
        className="wizard-nav__arrow"
        width="17"
        height="17"
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M4.167 10h11.666m0 0L10.833 5m5 5-5 5"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );

    return (
      <div className="wizard">
        <div
          className="wizard-progress"
          role="progressbar"
          aria-label="Sign-up progress"
          aria-valuemin={1}
          aria-valuemax={4}
          aria-valuenow={Math.min(wizardStep, 4)}
        >
          <div
            className="wizard-progress__fill"
            style={{ transform: `scaleX(${progressFraction})` }}
          />
        </div>

        {wizardStep === 1 && (
          <div key={1} className="wizard-step">
            <h1 id={headingId} className="wizard-title font-display">
              What&apos;s your phone number and email?
            </h1>

            <form onSubmit={handleContactSubmit} className="wizard-form">
              <div className="wizard-field">
                <label htmlFor="auth-phone" className="wizard-label">
                  WhatsApp phone
                </label>
                <input
                  id="auth-phone"
                  required
                  autoFocus
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+233241234567"
                  className="wizard-input"
                />
              </div>

              <div className="wizard-field">
                <label htmlFor="auth-email" className="wizard-label">
                  Email address
                </label>
                <input
                  id="auth-email"
                  required
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ama@example.com"
                  className="wizard-input"
                />
              </div>

              <button type="submit" className="wizard-btn-primary">
                Continue
              </button>
            </form>

            <div className="wizard-divider" aria-hidden="true">
              <span />
              <span className="wizard-divider__text">or</span>
              <span />
            </div>

            <div className="wizard-social" aria-label="Social sign-up options">
              <button
                type="button"
                disabled
                title="Social sign-up is coming soon"
                className="wizard-social__btn"
              >
                <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.87c-.58 2.96-2.27 5.48-4.79 7.18l7.73 6C44.31 37.85 46.98 31.7 46.98 24.55Z" />
                  <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.88.93 7.55 2.56 10.78l7.97-6.19Z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.14 1.44-4.89 2.3-8.17 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
                </svg>
                <span>Continue with Google</span>
              </button>
              <button
                type="button"
                disabled
                title="Social sign-up is coming soon"
                className="wizard-social__btn"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M16.37 12.26c.02 2.15 1.89 2.87 1.91 2.88-.02.05-.3 1.03-.99 2.04-.6.88-1.22 1.75-2.2 1.77-.96.02-1.27-.57-2.37-.57s-1.45.55-2.36.59c-.94.04-1.65-.95-2.26-1.82-1.24-1.78-2.19-5.02-.91-7.21.64-1.09 1.79-1.78 3.04-1.8.95-.02 1.85.64 2.43.64.58 0 1.67-.79 2.82-.67.48.02 1.83.19 2.7 1.47-.07.04-1.61.94-1.6 2.68ZM14.52 5.5c.5-.6.84-1.44.75-2.28-.72.03-1.6.48-2.12 1.08-.47.54-.88 1.4-.77 2.22.81.06 1.64-.41 2.14-1.02Z" />
                </svg>
                <span>Continue with Apple</span>
              </button>
            </div>
            <p className="wizard-social__note">
              Social sign-up is coming soon. Continue with your phone and email above.
            </p>

            <div className="wizard-footer">
              <p className="wizard-footer__row">
                <span>Already have an account?</span>{' '}
                <button
                  type="button"
                  className="signup-chooser__login-btn"
                  onClick={() => switchMode('login')}
                >
                  Log in
                </button>
              </p>
              {onBackToRole && (
                <button
                  type="button"
                  onClick={onBackToRole}
                  className="wizard-change-role"
                >
                  <span className="wizard-change-role__arrow" aria-hidden="true">
                    ←
                  </span>
                  <span>Change account type</span>
                </button>
              )}
            </div>
          </div>
        )}

        {wizardStep === 2 && (
          <div key={2} className="wizard-step">
            <h1 id={headingId} className="wizard-title font-display">
              What&apos;s your name?
            </h1>
            <p className="wizard-subtitle">Let us know how to properly address you</p>

            <form onSubmit={handleNameSubmit} className="wizard-form wizard-form--airy">
              <div className="wizard-field">
                <label htmlFor="auth-firstname" className="wizard-label">
                  First name
                </label>
                <input
                  id="auth-firstname"
                  required
                  autoFocus
                  autoComplete="given-name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Please enter first name"
                  className="wizard-input"
                />
              </div>

              <div className="wizard-field">
                <label htmlFor="auth-lastname" className="wizard-label">
                  Last name
                </label>
                <input
                  id="auth-lastname"
                  required
                  autoComplete="family-name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Please enter surname"
                  className="wizard-input"
                />
              </div>

              <p className="wizard-notice">
                By continuing, you agree to receive delivery updates via WhatsApp or SMS from DIGIYAC.
              </p>

              <div className="wizard-nav">
                <button
                  type="button"
                  aria-label="Go back"
                  className="wizard-nav__back"
                  onClick={() => goToWizardStep(1)}
                >
                  {backArrowIcon}
                </button>
                <button
                  type="submit"
                  disabled={!canAdvanceName}
                  className="wizard-nav__next"
                >
                  <span>Next</span>
                  {nextArrowIcon}
                </button>
              </div>
            </form>
          </div>
        )}

        {wizardStep === 3 && (
          <div key={3} className="wizard-step">
            <h1 id={headingId} className="wizard-title font-display">
              Create your password
            </h1>
            <p className="wizard-subtitle">Use 8 or more characters and choose your city</p>

            <form onSubmit={handlePasswordSubmit} className="wizard-form wizard-form--airy">
              <div className="wizard-field">
                <label htmlFor="auth-password" className="wizard-label">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    required
                    autoFocus
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password (8 or more characters)"
                    className="wizard-input wizard-input--password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="wizard-eye"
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
                <div
                  className="wizard-strength"
                  data-tone={passwordStrengthTone}
                  aria-hidden="true"
                >
                  {[1, 2, 3].map((segment) => (
                    <span
                      key={segment}
                      className={`wizard-strength__seg${
                        segment <= passwordStrengthLevel
                          ? ' wizard-strength__seg--active'
                          : ''
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="wizard-field">
                <label htmlFor="auth-city" className="wizard-label">
                  City
                </label>
                <select
                  id="auth-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="wizard-input wizard-select"
                >
                  {CITY_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>

              <div className="wizard-nav">
                <button
                  type="button"
                  aria-label="Go back"
                  className="wizard-nav__back"
                  onClick={() => goToWizardStep(2)}
                >
                  {backArrowIcon}
                </button>
                <button
                  type="submit"
                  disabled={!canAdvancePassword}
                  className="wizard-nav__next"
                >
                  <span>Next</span>
                  {nextArrowIcon}
                </button>
              </div>
            </form>
          </div>
        )}

        {wizardStep === 4 && (
          <div key={4} className="wizard-step">
            <h1 id={headingId} className="wizard-title font-display">
              Accept DIGIYAC&apos;s Terms &amp; Review Privacy Notice
            </h1>

            <p className="wizard-legal-copy">
              By selecting &ldquo;I agree&rdquo; below, I have reviewed and agree to the{' '}
              <button
                type="button"
                className="wizard-legal-link"
                onClick={() => setLegalDoc('terms')}
              >
                Terms of Service
              </button>{' '}
              and acknowledge the{' '}
              <button
                type="button"
                className="wizard-legal-link"
                onClick={() => setLegalDoc('privacy')}
              >
                Privacy Policy
              </button>
              . I am at least 18 years of age.
            </p>

            <hr className="wizard-rule" />

            <form onSubmit={handleSubmit} className="wizard-form wizard-form--terms">
              <div className="wizard-agree-row">
                <span id="auth-terms-text" className="wizard-agree-label">
                  I agree
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={agreedToTerms}
                  aria-labelledby="auth-terms-text"
                  onClick={() => {
                    setAgreedToTerms((prev) => {
                      const next = !prev;
                      if (next && error === TERMS_ERROR_MESSAGE) {
                        setError(null);
                      }
                      return next;
                    });
                  }}
                  className="wizard-switch"
                >
                  <span className="wizard-switch__thumb" aria-hidden="true" />
                </button>
              </div>

              {error && (
                <div id="auth-focused-error" role="alert" className="wizard-error">
                  {error}
                </div>
              )}

              <div className="wizard-nav">
                <button
                  type="button"
                  aria-label="Go back"
                  disabled={busy}
                  className="wizard-nav__back"
                  onClick={() => goToWizardStep(3)}
                >
                  {backArrowIcon}
                </button>
                <button
                  type="submit"
                  disabled={!agreedToTerms || busy}
                  className="wizard-nav__next"
                >
                  <span>
                    {busy ? 'Creating...' : 'Create account'}
                  </span>
                  {!busy && nextArrowIcon}
                </button>
              </div>
            </form>
          </div>
        )}

        {wizardStep === 5 && (
          <div key={5} className="wizard-step wizard-done">
            <div className="wizard-done__badge" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                <path
                  d="M5 12.5 9.5 17 19 7.5"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <h1 id={headingId} className="wizard-title font-display">
              You&apos;re all set{firstName.trim() ? `, ${firstName.trim()}` : ''}!
            </h1>
            <p className="wizard-subtitle">
              {signupIntent === 'courier'
                ? 'Your DIGIYAC account is ready. Complete your quick courier KYC next to start earning on deliveries.'
                : 'Your DIGIYAC account is ready. Start sending parcels across Takoradi and inter-city routes across Ghana.'}
            </p>

            <dl className="wizard-done__summary">
              <div>
                <dt>Email</dt>
                <dd>{email.trim()}</dd>
              </div>
              <div>
                <dt>WhatsApp</dt>
                <dd>{phone.trim()}</dd>
              </div>
              <div>
                <dt>City</dt>
                <dd>{city}</dd>
              </div>
            </dl>

            <button
              type="button"
              autoFocus
              onClick={finishSignupRedirect}
              className="wizard-btn-primary wizard-done__cta"
            >
              <span>
                {signupIntent === 'courier'
                  ? 'Continue to courier KYC'
                  : 'Start sending parcels'}
              </span>
              {nextArrowIcon}
            </button>
          </div>
        )}

        <LegalModal doc={legalDoc} onClose={() => setLegalDoc(null)} />
      </div>
    );
  }

  if (isFocusedAppearance && mode === 'login') {
    return (
      <div className="login-flow">
        {loginStep === 1 ? (
          <div key="login-step-1" className="login-step">
            <h1 id={headingId} className="login-title font-display">
              Log in to DIGIYAC
            </h1>

            <form onSubmit={handleLoginIdentifierSubmit} className="login-form">
              <div className="login-field">
                <label htmlFor="auth-identifier" className="sr-only">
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
                    id="auth-identifier"
                    type="text"
                    required
                    autoFocus
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Email or WhatsApp phone"
                    className="login-input login-input--with-icon"
                  />
                </div>
              </div>

              {error && (
                <div role="alert" className="login-error">
                  {error}
                </div>
              )}

              <button type="submit" className="login-btn-primary">
                Continue
              </button>
            </form>

            <div className="login-divider" aria-hidden="true">
              <span />
              <span className="login-divider__text">or</span>
              <span />
            </div>

            <div className="login-social" aria-label="Social sign-in options">
              <button
                type="button"
                disabled
                title="Social sign-in is coming soon"
                className="login-social__btn"
              >
                <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.87c-.58 2.96-2.27 5.48-4.79 7.18l7.73 6C44.31 37.85 46.98 31.7 46.98 24.55Z" />
                  <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.88.93 7.55 2.56 10.78l7.97-6.19Z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.14 1.44-4.89 2.3-8.17 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
                </svg>
                <span>Continue with Google</span>
              </button>
              <button
                type="button"
                disabled
                title="Social sign-in is coming soon"
                className="login-social__btn"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M16.37 12.26c.02 2.15 1.89 2.87 1.91 2.88-.02.05-.3 1.03-.99 2.04-.6.88-1.22 1.75-2.2 1.77-.96.02-1.27-.57-2.37-.57s-1.45.55-2.36.59c-.94.04-1.65-.95-2.26-1.82-1.24-1.78-2.19-5.02-.91-7.21.64-1.09 1.79-1.78 3.04-1.8.95-.02 1.85.64 2.43.64.58 0 1.67-.79 2.82-.67.48.02 1.83.19 2.7 1.47-.07.04-1.61.94-1.6 2.68ZM14.52 5.5c.5-.6.84-1.44.75-2.28-.72.03-1.6.48-2.12 1.08-.47.54-.88 1.4-.77 2.22.81.06 1.64-.41 2.14-1.02Z" />
                </svg>
                <span>Continue with Apple</span>
              </button>
            </div>
            <p className="login-social__note">Social sign-in is coming soon.</p>

            <div className="login-card__footer">
              <p className="login-card__signup-prompt">Don&apos;t have a DIGIYAC account?</p>
              <button
                type="button"
                className="login-btn-outline"
                onClick={() => switchMode('register')}
              >
                Sign up
              </button>
              <p className="login-card__guest-row">
                Sending one parcel?{' '}
                <button
                  type="button"
                  className="login-text-link"
                  onClick={() => switchMode('guest')}
                >
                  Continue as guest
                </button>
              </p>
            </div>
          </div>
        ) : (
          <div key="login-step-2" className="login-step">
            <h1 id={headingId} className="login-title font-display">
              Welcome back
            </h1>

            <div className="login-id-pill">
              <span className="login-id-pill__value" title={identifier.trim()}>
                {identifier.trim()}
              </span>
              <button
                type="button"
                className="login-id-pill__change"
                onClick={() => {
                  setError(null);
                  setShowPassword(false);
                  setLoginStep(1);
                }}
              >
                Change
              </button>
            </div>

            <form onSubmit={handleSubmit} className="login-form">
              <div className="login-field">
                <div className="login-label-row">
                  <label htmlFor="auth-password" className="login-label">
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    state={{ identifier: identifier.trim() }}
                    onClick={onNavigateAway}
                    className="login-forgot-link"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    required
                    autoFocus
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="login-input login-input--password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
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
              </div>

              {error && (
                <div role="alert" className="login-error">
                  {error}
                </div>
              )}

              <button type="submit" disabled={busy} className="login-btn-primary">
                {busy ? 'Logging in...' : 'Log in'}
              </button>
            </form>
          </div>
        )}
      </div>
    );
  }

  if (isFocusedAppearance && mode === 'guest') {
    return (
      <div className="login-flow login-step">
        <h1 id={headingId} className="login-title font-display">
          Quick guest pass
        </h1>
        <p className="login-subtitle">
          Send a parcel right away using your WhatsApp number.
        </p>

        <form onSubmit={handleSubmit} className="login-form">
          <div className="login-field">
            <label htmlFor="auth-fullname" className="login-label">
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
              className="login-input"
            />
          </div>

          <div className="login-field">
            <label htmlFor="auth-phone" className="login-label">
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
              className="login-input"
            />
          </div>

          {error && (
            <div role="alert" className="login-error">
              {error}
            </div>
          )}

          <button type="submit" disabled={busy} className="login-btn-primary">
            {busy ? 'Continuing...' : 'Continue as guest'}
          </button>
        </form>

        <div className="login-guest-back-wrap">
          <button
            type="button"
            className="login-back-link"
            onClick={() => switchMode('login')}
          >
            <span className="login-back-link__arrow" aria-hidden="true">
              ←
            </span>
            <span>Back to log in</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={isSplitAppearance ? 'auth-form auth-form--split' : undefined}>
      <div>
        <h1
          id={headingId}
          className={`font-display text-2xl font-extrabold tracking-[-0.025em] text-[#0b2230] sm:text-3xl ${
            isSplitAppearance ? 'auth-form__heading' : ''
          }`}
        >
          {mode === 'login'
            ? 'Welcome back'
            : mode === 'register'
              ? signupIntent === 'courier'
                ? 'Apply as a DIGIYAC courier'
                : 'Create your account'
              : 'Quick guest pass'}
        </h1>
        <p className={`mt-2 text-sm leading-relaxed text-slate-600 ${isSplitAppearance ? 'auth-form__description' : ''}`}>
          {mode === 'login'
            ? 'Sign in to send packages or track your deliveries.'
            : mode === 'register'
              ? signupIntent === 'courier'
                ? 'Create your account first, then complete quick courier KYC to keep 80% per delivery.'
                : 'Send documents, parcels, or essentials across Takoradi, Ghana.'
              : 'Send a package right away using just your WhatsApp number.'}
        </p>
      </div>

      {!isSplitAppearance &&
        (mode !== 'guest' ? (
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
              className="text-xs font-semibold text-[#4c35c8] underline decoration-[#4c35c8]/40 underline-offset-4 hover:decoration-[#4c35c8]"
            >
              Back to Log in or Sign up
            </button>
          </div>
        ))}

      <form
        onSubmit={handleSubmit}
        className={`mt-6 space-y-4 ${isSplitAppearance ? 'auth-form__fields' : ''}`}
      >
        {mode === 'register' && onSignupIntentChange && !hideIntentToggle && (
          <div role="group" aria-label="Account purpose" className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              aria-pressed={signupIntent === 'customer'}
              onClick={() => onSignupIntentChange('customer')}
              className={`pressable rounded-xl border p-3 text-left ${
                signupIntent === 'customer'
                  ? 'border-[#7356ed] bg-[#f4f1ff] text-[#0b2230]'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              <div className="text-xs font-bold text-[#0b2230]">Send packages</div>
              <div className="mt-0.5 text-[11px] text-slate-600">Sender account</div>
            </button>
            <button
              type="button"
              aria-pressed={signupIntent === 'courier'}
              onClick={() => onSignupIntentChange('courier')}
              className={`pressable rounded-xl border p-3 text-left ${
                signupIntent === 'courier'
                  ? 'border-[#7356ed] bg-[#f4f1ff] text-[#0b2230]'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              <div className="text-xs font-bold text-[#0b2230]">Deliver &amp; earn</div>
              <div className="mt-0.5 text-[11px] text-slate-600">Apply as courier</div>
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
              className={inputClass}
            />
          </div>
        )}

        {mode === 'login' ? (
          <div>
            <label
              htmlFor="auth-identifier"
              className={`mb-1.5 block text-xs font-semibold text-[#0b2230] ${
                isSplitAppearance ? 'auth-form__label' : ''
              }`}
            >
              Email or phone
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
              placeholder={
                isSplitAppearance ? 'Your email or phone' : '+233241234567 or ama@example.com'
              }
              className={inputClass}
            />
          </div>
        ) : (
          <div>
            <label
              htmlFor="auth-phone"
              className={`mb-1.5 block text-xs font-semibold text-[#0b2230] ${
                isSplitAppearance ? 'auth-form__label' : ''
              }`}
            >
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
              className={inputClass}
            />
          </div>
        )}

        {mode === 'register' && (
          <div>
            <label
              htmlFor="auth-email"
              className={`mb-1.5 block text-xs font-semibold text-[#0b2230] ${
                isSplitAppearance ? 'auth-form__label' : ''
              }`}
            >
              Email address
            </label>
            <input
              id="auth-email"
              required
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ama@example.com"
              className={inputClass}
            />
          </div>
        )}

        {mode !== 'guest' && (
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="auth-password"
                className={`text-xs font-semibold text-[#0b2230] ${
                  isSplitAppearance ? 'auth-form__label' : ''
                }`}
              >
                Password
              </label>
              {mode === 'register' ? (
                <span className="text-xs text-slate-500">8+ characters</span>
              ) : (
                <Link
                  to="/forgot-password"
                  state={{ identifier: identifier.trim() }}
                  onClick={onNavigateAway}
                  className="text-xs font-semibold text-[#4c35c8] hover:underline"
                >
                  Forgot password?
                </Link>
              )}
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
                className={`${inputClass} pr-16`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className={`absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-semibold text-slate-600 hover:text-[#0b2230] ${
                  isSplitAppearance ? 'auth-form__password-toggle' : ''
                }`}
              >
                {isSplitAppearance ? (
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
                ) : (
                  showPassword ? 'Hide' : 'Show'
                )}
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
          className={`pressable mt-1 min-h-12 w-full rounded-full bg-[#7356ed] px-6 text-sm font-bold text-white hover:bg-[#5d43df] disabled:opacity-60 ${
            isSplitAppearance ? 'auth-form__submit' : ''
          }`}
        >
          {busy
            ? 'Signing in...'
            : mode === 'login'
              ? 'Log in'
              : mode === 'register'
                ? signupIntent === 'courier'
                  ? 'Continue to courier KYC'
                  : 'Create account'
                : 'Continue as guest'}
        </button>
      </form>

      {isSplitAppearance && mode === 'login' && (
        <div className="auth-form__social" aria-label="Other sign-in options">
          <div className="auth-form__social-divider">
            <span />
            <span>Or continue with</span>
            <span />
          </div>
          <div className="auth-form__social-buttons">
            <button type="button" disabled title="Google sign-in is coming soon">
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.87c-.58 2.96-2.27 5.48-4.79 7.18l7.73 6C44.31 37.85 46.98 31.7 46.98 24.55Z" />
                <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.88.93 7.55 2.56 10.78l7.97-6.19Z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.14 1.44-4.89 2.3-8.17 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
              </svg>
              <span>Continue with Google</span>
            </button>
            <button type="button" disabled title="Apple sign-in is coming soon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M16.37 12.26c.02 2.15 1.89 2.87 1.91 2.88-.02.05-.3 1.03-.99 2.04-.6.88-1.22 1.75-2.2 1.77-.96.02-1.27-.57-2.37-.57s-1.45.55-2.36.59c-.94.04-1.65-.95-2.26-1.82-1.24-1.78-2.19-5.02-.91-7.21.64-1.09 1.79-1.78 3.04-1.8.95-.02 1.85.64 2.43.64.58 0 1.67-.79 2.82-.67.48.02 1.83.19 2.7 1.47-.07.04-1.61.94-1.6 2.68ZM14.52 5.5c.5-.6.84-1.44.75-2.28-.72.03-1.6.48-2.12 1.08-.47.54-.88 1.4-.77 2.22.81.06 1.64-.41 2.14-1.02Z" />
              </svg>
              <span>Continue with Apple</span>
            </button>
          </div>
          <p>Provider sign-in isn't set up yet. Use your email or phone for now.</p>
        </div>
      )}

      {mode !== 'guest' && !isSplitAppearance && (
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
      {isSplitAppearance && (
        <div className="auth-form__footer">
          {mode === 'guest' ? (
            <button className="auth-form__back-link" type="button" onClick={() => switchMode('login')}>
              Back to log in or sign up
            </button>
          ) : mode === 'login' ? (
            <>
              <div className="auth-form__account-cta">
                <span className="auth-form__cta-icon" aria-hidden="true">
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M16 20v-1.5a4.5 4.5 0 0 0-4.5-4.5h-3A4.5 4.5 0 0 0 4 18.5V20m15-13v6m-3-3h6M10 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <span className="auth-form__cta-copy">
                  <strong>New to DIGIYAC?</strong>
                  <small>Create an account to get started.</small>
                </span>
                <button type="button" onClick={() => switchMode('register')}>
                  Create account
                  <span aria-hidden="true">→</span>
                </button>
              </div>
              <button
                className="auth-form__guest"
                type="button"
                onClick={() => switchMode('guest')}
              >
                <span>
                  <strong>Just sending one package?</strong>
                  <small>Skip account creation and continue as a guest.</small>
                </span>
                <span className="auth-form__guest-action">
                  Continue as guest
                  <span aria-hidden="true">→</span>
                </span>
              </button>
            </>
          ) : (
            <div className="auth-form__existing-account">
              <span>Already have an account?</span>
              <button type="button" onClick={() => switchMode('login')}>
                Log in
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
