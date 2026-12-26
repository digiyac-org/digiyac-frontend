import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  api,
  formatMinorCurrency,
  type PaymentTransactionResponse,
} from '@digiyac/shared';
import { Seo } from '../components/Seo';
import { useSession } from '../hooks/useSession';

export function PaymentCallbackPage() {
  const session = useSession();
  const [searchParams] = useSearchParams();
  const reference = searchParams.get('reference') || searchParams.get('trxref') || '';

  const [payment, setPayment] = useState<PaymentTransactionResponse | null>(null);
  const [loading, setLoading] = useState(Boolean(reference && session));
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  async function verify() {
    if (!reference || !session) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.payments.verify(reference);
      if (mountedRef.current) setPayment(res.data);
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Unable to verify payment.');
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }

  useEffect(() => {
    if (!reference || !session) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    api.payments
      .verify(reference)
      .then((res) => {
        if (!cancelled) setPayment(res.data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to verify payment.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reference, session?.user.id]);

  const isSettled =
    payment?.status === 'SUCCESS' || payment?.status === 'CREDITED_TO_WALLET';

  return (
    <>
      <Seo
        title="Payment Verification"
        description="Verifying your Paystack transaction with the DIGIYAC backend."
        path="/payment/callback"
        noindex
      />

      <div className="mx-auto max-w-lg rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center sm:p-8">
        {!reference ? (
          <>
            <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">
              Missing payment reference
            </h1>
            <p className="mt-2 text-sm text-[var(--ink-muted)]">
              Return to checkout to view your recent payments and verify a transaction.
            </p>
            <Link
              to="/checkout"
              className="pressable mt-5 inline-flex min-h-10 items-center rounded-full bg-[var(--brand)] px-5 text-xs font-extrabold text-white"
            >
              Back to checkout
            </Link>
          </>
        ) : !session ? (
          <>
            <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">
              Sign in to verify payment
            </h1>
            <p className="mt-2 text-sm text-[var(--ink-muted)]">
              Reference <span className="break-all font-mono font-bold">{reference}</span> requires
              your authenticated session to verify.
            </p>
            <Link
              to="/login"
              state={{ from: `/payment/callback?reference=${encodeURIComponent(reference)}` }}
              className="pressable mt-5 inline-flex min-h-11 items-center rounded-full bg-[var(--brand)] px-6 text-sm font-bold text-white"
            >
              Sign in
            </Link>
          </>
        ) : loading ? (
          <>
            <div className="mx-auto h-12 w-12 animate-spin rounded-full border-[3px] border-[var(--brand)] border-t-transparent" />
            <h1 className="font-display mt-4 text-xl font-extrabold text-[var(--ink)]">
              Verifying payment with Paystack…
            </h1>
            <p className="mt-1 break-all font-mono text-xs text-[var(--ink-muted)]">{reference}</p>
          </>
        ) : error ? (
          <>
            <h1 className="font-display text-2xl font-extrabold text-[var(--danger)]">
              Verification error
            </h1>
            <p className="mt-2 text-sm text-[var(--ink-muted)]">{error}</p>
            <button
              type="button"
              disabled={loading}
              onClick={() => void verify()}
              className="pressable mt-5 inline-flex min-h-11 items-center rounded-full bg-[var(--brand)] px-6 text-sm font-bold text-white disabled:opacity-50"
            >
              Retry verification
            </button>
          </>
        ) : payment ? (
          <>
            <span
              className={`inline-block rounded-full px-3 py-1 text-[10px] font-extrabold tracking-wider uppercase ${
                isSettled
                  ? 'bg-[var(--ok-tint)] text-[var(--ok)]'
                  : payment.status === 'PENDING' || payment.status === 'INITIALIZED'
                    ? 'bg-[var(--warn-tint)] text-[var(--warn)]'
                    : 'bg-[var(--danger-tint)] text-[var(--danger)]'
              }`}
            >
              {payment.status === 'SUCCESS'
                ? 'Payment Verified'
                : payment.status === 'CREDITED_TO_WALLET'
                  ? 'Credited to Wallet'
                  : payment.status}
            </span>
            <h1 className="font-display mt-3 text-2xl font-extrabold text-[var(--ink)]">
              {payment.status === 'SUCCESS'
                ? 'Payment Verified'
                : payment.status === 'CREDITED_TO_WALLET'
                  ? 'Credited to Wallet'
                  : payment.status === 'PENDING' || payment.status === 'INITIALIZED'
                    ? 'Payment Still Pending'
                    : 'Payment Failed'}
            </h1>
            {payment.status === 'CREDITED_TO_WALLET' && (
              <p className="mt-2 text-sm text-[var(--ink-muted)]">
                This order was already funded or cancelled, so your funds were safely added to your
                DIGIYAC wallet.
              </p>
            )}
            <div className="mt-4 space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 text-left text-xs">
              <div className="flex justify-between gap-3">
                <span className="shrink-0 text-[var(--ink-muted)]">Amount</span>
                <span className="font-bold text-[var(--ink)] tabular-nums">
                  {formatMinorCurrency(payment.amountMinor, payment.currency)}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="shrink-0 text-[var(--ink-muted)]">Reference</span>
                <span className="break-all text-right font-mono font-bold text-[var(--ink)]">
                  {payment.reference}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="shrink-0 text-[var(--ink-muted)]">Purpose</span>
                <span className="font-bold text-[var(--ink)]">{payment.purpose}</span>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-2.5">
              {!isSettled && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void verify()}
                  className="pressable inline-flex min-h-10 items-center rounded-full border border-[var(--brand)] bg-[var(--brand-tint)] px-5 text-xs font-extrabold text-[var(--brand-ink)] disabled:opacity-50"
                >
                  Re-check status
                </button>
              )}
              {(payment.purpose === 'WALLET_TOPUP' || payment.status === 'CREDITED_TO_WALLET') && (
                <Link
                  to="/wallet"
                  className="pressable inline-flex min-h-10 items-center rounded-full bg-[var(--brand)] px-5 text-xs font-extrabold text-white"
                >
                  Open wallet
                </Link>
              )}
              <Link
                to="/checkout"
                className={`pressable inline-flex min-h-10 items-center rounded-full px-5 text-xs font-extrabold ${
                  payment.purpose === 'WALLET_TOPUP' || payment.status === 'CREDITED_TO_WALLET'
                    ? 'border border-[var(--border)] bg-[var(--bg)] text-[var(--ink)]'
                    : 'bg-[var(--brand)] text-white'
                }`}
              >
                Back to checkout
              </Link>
              <Link
                to="/orders"
                className="pressable inline-flex min-h-10 items-center rounded-full border border-[var(--border)] bg-[var(--bg)] px-5 text-xs font-bold text-[var(--ink)]"
              >
                View orders
              </Link>
            </div>
          </>
        ) : null}
      </div>
    </>
  );
}
