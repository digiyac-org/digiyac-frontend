import { useEffect, useState } from 'react';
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

  async function verify() {
    if (!reference || !session) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.payments.verify(reference);
      setPayment(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify payment.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void verify();
  }, [reference, session?.user.id]);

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
              Reference <span className="font-mono font-bold">{reference}</span> requires your
              authenticated session to verify.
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
            <p className="mt-1 font-mono text-xs text-[var(--ink-muted)]">{reference}</p>
          </>
        ) : error ? (
          <>
            <h1 className="font-display text-2xl font-extrabold text-[var(--danger)]">
              Verification error
            </h1>
            <p className="mt-2 text-sm text-[var(--ink-muted)]">{error}</p>
            <button
              type="button"
              onClick={() => void verify()}
              className="pressable mt-5 inline-flex min-h-11 items-center rounded-full bg-[var(--brand)] px-6 text-sm font-bold text-white"
            >
              Retry verification
            </button>
          </>
        ) : payment ? (
          <>
            <span
              className={`inline-block rounded-full px-3 py-1 text-[10px] font-extrabold tracking-wider uppercase ${
                payment.status === 'SUCCESS'
                  ? 'bg-[var(--ok-tint)] text-[var(--ok)]'
                  : payment.status === 'PENDING' || payment.status === 'INITIALIZED'
                    ? 'bg-[var(--warn-tint)] text-[var(--warn)]'
                    : 'bg-[var(--danger-tint)] text-[var(--danger)]'
              }`}
            >
              {payment.status}
            </span>
            <h1 className="font-display mt-3 text-2xl font-extrabold text-[var(--ink)]">
              {payment.status === 'SUCCESS'
                ? 'Payment Confirmed'
                : payment.status === 'PENDING' || payment.status === 'INITIALIZED'
                  ? 'Payment Still Pending'
                  : 'Payment Failed'}
            </h1>
            <div className="mt-4 space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 text-left text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--ink-muted)]">Amount</span>
                <span className="font-bold text-[var(--ink)] tabular-nums">
                  {formatMinorCurrency(payment.amountMinor, payment.currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--ink-muted)]">Reference</span>
                <span className="font-mono font-bold text-[var(--ink)]">{payment.reference}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--ink-muted)]">Purpose</span>
                <span className="font-bold text-[var(--ink)]">{payment.purpose}</span>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-2.5">
              {payment.status !== 'SUCCESS' && (
                <button
                  type="button"
                  onClick={() => void verify()}
                  className="pressable inline-flex min-h-10 items-center rounded-full border border-[var(--brand)] bg-[var(--brand-tint)] px-5 text-xs font-extrabold text-[var(--brand-ink)]"
                >
                  Re-check status
                </button>
              )}
              <Link
                to="/checkout"
                className="pressable inline-flex min-h-10 items-center rounded-full bg-[var(--brand)] px-5 text-xs font-extrabold text-white"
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
