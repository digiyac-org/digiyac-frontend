import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  api,
  formatMinorCurrency,
  type DeliveryOrderResponse,
  type PaymentChannel,
  type PaymentPurpose,
  type PaymentTransactionResponse,
  type PaystackPaymentStatus,
} from '@digiyac/shared';
import {
  AtMoneyBadge,
  CardBrandsBadge,
  MtnMomoBadge,
  ShieldCheckIcon,
  TelecelCashBadge,
} from '../components/PaymentMethodIcons';
import { Seo } from '../components/Seo';
import { useSession } from '../hooks/useSession';
import { formatGhanaPhoneInput, isValidGhanaPhone, parseMajorToMinor } from '../lib/fintechMock';

const PAYMENT_OPTIONS: Array<{
  id: PaymentChannel;
  title: string;
  subtitle: string;
  badge: string;
}> = [
  {
    id: 'MTN_MOMO',
    title: 'MTN Mobile Money',
    subtitle: 'Paystack Ghana MoMo prompt (mtn)',
    badge: 'Popular in GH',
  },
  {
    id: 'TELECEL_CASH',
    title: 'Telecel Cash',
    subtitle: 'Paystack Telecel prompt (vod)',
    badge: 'Instant',
  },
  {
    id: 'AT_MONEY',
    title: 'AT Money (AirtelTigo)',
    subtitle: 'Paystack AT Money prompt (atl)',
    badge: 'MoMo',
  },
  {
    id: 'CARD',
    title: 'Debit / Credit Card',
    subtitle: 'Redirect to Paystack hosted checkout (Visa / Mastercard)',
    badge: 'Hosted',
  },
];

function isPaymentSettled(status: PaystackPaymentStatus): boolean {
  return status === 'SUCCESS' || status === 'CREDITED_TO_WALLET';
}

function paymentStatusLabel(status: PaystackPaymentStatus): string {
  if (status === 'CREDITED_TO_WALLET') return 'Credited to Wallet';
  return status;
}

function paymentStatusBadgeClass(status: PaystackPaymentStatus): string {
  if (isPaymentSettled(status)) return 'bg-[var(--ok-tint)] text-[var(--ok)]';
  if (status === 'PENDING' || status === 'INITIALIZED') return 'bg-[var(--warn-tint)] text-[var(--warn)]';
  return 'bg-[var(--danger-tint)] text-[var(--danger)]';
}

function isSafeHttpsUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim());
}

interface CheckoutPageProps {
  onRequireAuth: () => void;
}

export function CheckoutPage({ onRequireAuth }: CheckoutPageProps) {
  const session = useSession();
  const { orderRef } = useParams<{ orderRef?: string }>();

  const [purpose, setPurpose] = useState<PaymentPurpose>(
    orderRef ? 'ORDER_ESCROW' : 'WALLET_TOPUP',
  );
  const [channel, setChannel] = useState<PaymentChannel>('MTN_MOMO');
  const [amountGhs, setAmountGhs] = useState('10.00');
  const [email, setEmail] = useState(session?.user.email ?? '');
  const [phone, setPhone] = useState(
    session?.user.phone ? formatGhanaPhoneInput(session.user.phone) : '',
  );

  const [awaitingOrders, setAwaitingOrders] = useState<DeliveryOrderResponse[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<string>(
    orderRef && isUuid(orderRef) ? orderRef : '',
  );
  const [selectedOrder, setSelectedOrder] = useState<DeliveryOrderResponse | null>(null);
  const [latestEscrowPayment, setLatestEscrowPayment] = useState<PaymentTransactionResponse | null>(null);

  const [activePayment, setActivePayment] = useState<PaymentTransactionResponse | null>(null);
  const [history, setHistory] = useState<PaymentTransactionResponse[]>([]);
  const [walletBalanceMinor, setWalletBalanceMinor] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [verifyingRef, setVerifyingRef] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const copyTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current !== null) {
        window.clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (session?.user.email && !email) setEmail(session.user.email);
    if (session?.user.phone && !phone) setPhone(formatGhanaPhoneInput(session.user.phone));
  }, [session?.user.email, session?.user.phone]);

  async function refreshAccountData() {
    if (!session) return;
    const [payResult, walletResult, ordersResult] = await Promise.allSettled([
      api.payments.my(),
      api.wallets.me('GHS'),
      api.deliveries.myOrders(),
    ]);

    if (payResult.status === 'fulfilled') {
      setHistory(payResult.value.data ?? []);
    } else {
      setError(
        payResult.reason instanceof Error
          ? payResult.reason.message
          : 'Unable to load payment history.',
      );
    }

    if (walletResult.status === 'fulfilled') {
      setWalletBalanceMinor(walletResult.value.data?.availableBalanceMinor ?? null);
    }

    const escrowOrders =
      ordersResult.status === 'fulfilled'
        ? (ordersResult.value.data ?? []).filter(
            (o) => o.paymentMode === 'ESCROW' && o.status === 'AWAITING_PAYMENT',
          )
        : [];
    setAwaitingOrders(escrowOrders);

    if (orderRef && isUuid(orderRef)) {
      const direct = escrowOrders.find((o) => o.id === orderRef);
      if (direct) {
        setSelectedOrder(direct);
        setSelectedOrderId(direct.id);
        setPurpose('ORDER_ESCROW');
      } else {
        try {
          const ordRes = await api.deliveries.getById(orderRef);
          if (ordRes.data) {
            setSelectedOrder(ordRes.data);
            setSelectedOrderId(ordRes.data.id);
            setPurpose('ORDER_ESCROW');
          }
        } catch {
          // ignore if order is inaccessible
        }
      }
    } else if (!selectedOrderId && escrowOrders.length > 0) {
      setSelectedOrderId(escrowOrders[0].id);
      setSelectedOrder(escrowOrders[0]);
    }
  }

  useEffect(() => {
    void refreshAccountData();
  }, [session?.user.id, orderRef]);

  useEffect(() => {
    const match = awaitingOrders.find((o) => o.id === selectedOrderId) ?? null;
    if (match) setSelectedOrder(match);
  }, [selectedOrderId, awaitingOrders]);

  useEffect(() => {
    if (!session || purpose !== 'ORDER_ESCROW' || !selectedOrderId) {
      setLatestEscrowPayment(null);
      return;
    }
    let cancelled = false;
    api.payments
      .latestEscrow(selectedOrderId)
      .then((res) => {
        if (!cancelled) setLatestEscrowPayment(res.data ?? null);
      })
      .catch(() => {
        if (!cancelled) setLatestEscrowPayment(null);
      });
    return () => {
      cancelled = true;
    };
  }, [session?.user.id, purpose, selectedOrderId, activePayment?.reference]);

  const parsedTopUpMinor = parseMajorToMinor(amountGhs);
  const payableMinor =
    purpose === 'WALLET_TOPUP' ? (parsedTopUpMinor ?? 0) : (selectedOrder?.deliveryFeeMinor ?? 0);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!session || submitting) return;
    setError(null);

    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address for Paystack receipt and verification.');
      return;
    }

    if (channel !== 'CARD' && !isValidGhanaPhone(phone)) {
      setError('Enter a valid 10-digit Ghana mobile money number (e.g. 055 123 4987).');
      return;
    }

    if (purpose === 'WALLET_TOPUP') {
      if (parsedTopUpMinor === null || parsedTopUpMinor < 100) {
        setError('Enter a valid wallet top-up amount of at least GH₵1.00 (up to 2 decimal places).');
        return;
      }
    } else if (!selectedOrderId) {
      setError('Select a delivery order awaiting escrow payment.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        channel,
        email: email.trim().toLowerCase(),
        phoneNumber: channel !== 'CARD' ? phone.replace(/\s+/g, '') : undefined,
        amountMinor: purpose === 'WALLET_TOPUP' ? (parsedTopUpMinor ?? undefined) : undefined,
      };
      const res =
        purpose === 'WALLET_TOPUP'
          ? await api.payments.walletTopUp(payload)
          : await api.payments.fundOrderEscrow(selectedOrderId, payload);

      if (res.data) {
        setActivePayment(res.data);
        await refreshAccountData();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to initialize payment.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerify(reference: string) {
    setVerifyingRef(reference);
    setError(null);
    try {
      const res = await api.payments.verify(reference);
      if (res.data) {
        setActivePayment(res.data);
        await refreshAccountData();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setVerifyingRef(null);
    }
  }

  async function handleCopyRef(reference: string) {
    try {
      await navigator.clipboard.writeText(reference);
      setCopiedRef(true);
      if (copyTimeoutRef.current !== null) {
        window.clearTimeout(copyTimeoutRef.current);
      }
      copyTimeoutRef.current = window.setTimeout(() => {
        setCopiedRef(false);
        copyTimeoutRef.current = null;
      }, 1800);
    } catch {
      // ignore clipboard restrictions
    }
  }

  if (!session) {
    return (
      <>
        <Seo
          title="Paystack Checkout | Sign In Required"
          description="Sign in to top up your DIGIYAC GHS wallet or fund delivery escrow via Paystack Ghana Mobile Money and Cards."
          path="/checkout"
          noindex
        />
        <div className="mx-auto max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-7 text-center">
          <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">
            Sign in to make a payment
          </h1>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">
            Paystack Test Mode payments require your authenticated DIGIYAC account JWT so your
            wallet or order escrow is credited accurately.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="pressable mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--brand)] px-6 text-sm font-bold text-white hover:bg-[var(--brand-hover)]"
          >
            Sign in to continue
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <Seo
        title="Checkout | Paystack Test Mode"
        description="Fund your DIGIYAC GHS wallet or delivery escrow with MTN MoMo, Telecel Cash, AT Money, or Visa/Mastercard via Paystack Test Mode."
        path="/checkout"
        noindex
      />

      <div className="dash-enter mx-auto w-full min-w-0 max-w-5xl space-y-5 sm:space-y-6">
        {/* Merchant Header */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[var(--border)] bg-[var(--bg)] sm:h-11 sm:w-11">
              <img
                src="/images/digiyac-logo.png"
                alt="DIGIYAC"
                width={28}
                height={28}
                className="h-6 w-6 object-contain sm:h-7 sm:w-7"
              />
            </div>
            <div className="min-w-0">
              <div className="truncate text-[11px] font-semibold text-[var(--ink-muted)]">
                Paystack Ghana MoMo &amp; Card Checkout
              </div>
              <div className="font-display truncate text-sm font-extrabold text-[var(--ink)] sm:text-base">
                DIGIYAC Delivery (GH)
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
            {walletBalanceMinor !== null && (
              <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1 text-[11px] font-bold text-[var(--ink)] tabular-nums">
                Wallet: {formatMinorCurrency(walletBalanceMinor, 'GHS')}
              </span>
            )}
            <Link
              to="/wallet"
              className="pressable inline-flex h-8 items-center rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 text-[11px] font-bold text-[var(--ink)] hover:bg-[var(--surface-2)]"
            >
              Courier Wallet
            </Link>
          </div>
        </div>

        {/* Active Payment Result / Pending / Card Redirect Card */}
        {activePayment && (
          <section
            aria-live="polite"
            className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-[10px] font-extrabold tracking-wider uppercase ${paymentStatusBadgeClass(
                    activePayment.status,
                  )}`}
                >
                  {paymentStatusLabel(activePayment.status)}
                </span>
                <h2 className="font-display mt-2 text-xl font-extrabold text-[var(--ink)]">
                  {activePayment.status === 'CREDITED_TO_WALLET'
                    ? 'Payment Credited to Wallet'
                    : activePayment.status === 'SUCCESS'
                      ? activePayment.purpose === 'WALLET_TOPUP'
                        ? 'Wallet Top-Up Verified & Credited'
                        : 'Order Escrow Verified & Funded'
                      : activePayment.status === 'FAILED' || activePayment.status === 'ABANDONED'
                        ? 'Payment Not Completed'
                        : activePayment.channel === 'CARD'
                          ? 'Complete Card Payment on Paystack'
                          : 'Authorize Mobile Money Prompt'}
                </h2>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  {activePayment.status === 'CREDITED_TO_WALLET'
                    ? activePayment.displayText ||
                      'This order was already funded or cancelled, so your funds were safely added to your DIGIYAC wallet.'
                    : activePayment.displayText ||
                      activePayment.failureReason ||
                      activePayment.gatewayResponse ||
                      (activePayment.channel === 'CARD'
                        ? 'Open the Paystack hosted checkout page below, then click Verify payment status.'
                        : 'Approve the prompt on your handset, then click Verify payment status.')}
                </p>
              </div>
              <div className="font-display text-2xl font-extrabold text-[var(--ink)] tabular-nums">
                {formatMinorCurrency(activePayment.amountMinor, activePayment.currency)}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 text-xs sm:grid-cols-2">
              <div className="flex items-center justify-between gap-2 sm:block">
                <div className="text-[var(--ink-muted)]">Reference</div>
                <button
                  type="button"
                  onClick={() => void handleCopyRef(activePayment.reference)}
                  className="break-all text-left font-mono font-bold text-[var(--brand-ink)] hover:underline"
                >
                  {activePayment.reference} {copiedRef ? '(Copied)' : ''}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 sm:block">
                <div className="text-[var(--ink-muted)]">Channel</div>
                <div className="font-bold text-[var(--ink)]">{activePayment.channel}</div>
              </div>
              {activePayment.ledgerEntryId && (
                <div className="sm:col-span-2">
                  <div className="text-[var(--ink-muted)]">Ledger Entry ID</div>
                  <div className="break-all font-mono text-[11px] text-[var(--ink)]">
                    {activePayment.ledgerEntryId}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-2.5">
              {isSafeHttpsUrl(activePayment.authorizationUrl) &&
                !isPaymentSettled(activePayment.status) && (
                  <a
                    href={activePayment.authorizationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pressable inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--brand)] px-6 text-xs font-extrabold text-white hover:bg-[var(--brand-hover)]"
                  >
                    Open Paystack Checkout ↗
                  </a>
                )}

              {!isPaymentSettled(activePayment.status) && (
                <button
                  type="button"
                  disabled={verifyingRef === activePayment.reference}
                  onClick={() => void handleVerify(activePayment.reference)}
                  className="pressable inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--brand)] bg-[var(--brand-tint)] px-6 text-xs font-extrabold text-[var(--brand-ink)] hover:opacity-90 disabled:opacity-50"
                >
                  {verifyingRef === activePayment.reference
                    ? 'Verifying with Paystack...'
                    : 'Verify payment status'}
                </button>
              )}

              {activePayment.status === 'CREDITED_TO_WALLET' && (
                <Link
                  to="/wallet"
                  className="pressable inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--brand)] px-6 text-xs font-extrabold text-white hover:bg-[var(--brand-hover)]"
                >
                  Open wallet
                </Link>
              )}

              {activePayment.status === 'SUCCESS' && activePayment.deliveryOrderId && (
                <Link
                  to="/orders"
                  className="pressable inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--brand)] px-6 text-xs font-extrabold text-white hover:bg-[var(--brand-hover)]"
                >
                  View order activity
                </Link>
              )}

              <button
                type="button"
                onClick={() => setActivePayment(null)}
                className="pressable inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] px-5 text-xs font-bold text-[var(--ink)] hover:bg-[var(--surface-2)]"
              >
                New payment
              </button>
            </div>
          </section>
        )}

        {/* Main Checkout Form */}
        <form onSubmit={handleSubmit} className="grid min-w-0 grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
          <div className="min-w-0 space-y-4 sm:space-y-5 lg:col-span-7">
            <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-7">
              <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setPurpose('WALLET_TOPUP');
                    setError(null);
                  }}
                  className={`rounded-xl py-2.5 text-xs font-extrabold transition-colors ${
                    purpose === 'WALLET_TOPUP'
                      ? 'bg-[var(--brand)] text-white'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  Wallet Top-Up
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPurpose('ORDER_ESCROW');
                    setError(null);
                  }}
                  className={`rounded-xl py-2.5 text-xs font-extrabold transition-colors ${
                    purpose === 'ORDER_ESCROW'
                      ? 'bg-[var(--brand)] text-white'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  Fund Order Escrow
                </button>
              </div>

              <div className="mt-5">
                <h1 className="font-display text-lg font-extrabold text-[var(--ink)] sm:text-2xl">
                  {purpose === 'WALLET_TOPUP' ? 'Top up GHS wallet' : 'Fund delivery escrow'}
                </h1>
                <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                  Initiates a real Paystack Test Mode request through the DIGIYAC backend.
                </p>
              </div>

              <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4">
                {purpose === 'WALLET_TOPUP' ? (
                  <div className="space-y-3">
                    <label htmlFor="topup-amount" className="block text-xs font-extrabold text-[var(--ink)]">
                      Top-up amount (GHS)
                    </label>
                    <input
                      id="topup-amount"
                      type="number"
                      step="0.01"
                      min="1"
                      value={amountGhs}
                      onChange={(e) => setAmountGhs(e.target.value)}
                      className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 font-display text-lg font-extrabold text-[var(--ink)] outline-none focus:border-[var(--brand)] tabular-nums"
                    />
                    <div className="grid grid-cols-4 gap-2">
                      {['10.00', '25.00', '50.00', '100.00'].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setAmountGhs(val)}
                          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] py-1.5 text-[11px] font-bold text-[var(--ink)] hover:border-[var(--brand)]"
                        >
                          GH₵{val.split('.')[0]}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : awaitingOrders.length === 0 && !selectedOrder ? (
                  <div className="space-y-2 text-xs text-[var(--ink-muted)]">
                    <p className="font-semibold text-[var(--ink)]">
                      No escrow orders awaiting payment.
                    </p>
                    <p>
                      Create an <strong>ESCROW</strong> delivery order on the Send page first, then
                      return here to fund it.
                    </p>
                    <Link
                      to="/send"
                      className="inline-flex pt-1 font-bold text-[var(--brand-ink)] underline"
                    >
                      Send a package →
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <label htmlFor="escrow-order" className="block text-xs font-extrabold text-[var(--ink)]">
                      Select order awaiting escrow
                    </label>
                    <select
                      id="escrow-order"
                      value={selectedOrderId}
                      onChange={(e) => setSelectedOrderId(e.target.value)}
                      className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                    >
                      {awaitingOrders.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.trackingCode} · {o.pickupLabel} → {o.dropoffLabel} (
                          {formatMinorCurrency(o.deliveryFeeMinor, o.currency)})
                        </option>
                      ))}
                      {selectedOrder && !awaitingOrders.some((o) => o.id === selectedOrder.id) && (
                        <option value={selectedOrder.id}>
                          {selectedOrder.trackingCode} · {selectedOrder.status} (
                          {formatMinorCurrency(selectedOrder.deliveryFeeMinor, selectedOrder.currency)})
                        </option>
                      )}
                    </select>
                    {latestEscrowPayment && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[11px]">
                        <span className="text-[var(--ink-muted)]">
                          Latest escrow attempt:{' '}
                          <span className="break-all font-mono font-bold text-[var(--ink)]">
                            {latestEscrowPayment.reference}
                          </span>
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${paymentStatusBadgeClass(
                            latestEscrowPayment.status,
                          )}`}
                        >
                          {paymentStatusLabel(latestEscrowPayment.status)}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-4 space-y-2.5" role="radiogroup" aria-label="Payment method">
                {PAYMENT_OPTIONS.map((opt) => {
                  const selected = channel === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        setChannel(opt.id);
                        setError(null);
                      }}
                      className={`pressable flex w-full min-w-0 items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all sm:p-4 ${
                        selected
                          ? 'border-[var(--brand)] bg-[var(--brand-tint)]/60 shadow-xs'
                          : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--brand)]/50'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3.5">
                        <span
                          className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${
                            selected ? 'border-[var(--brand)]' : 'border-[var(--ink-muted)]/40'
                          }`}
                        >
                          {selected && <span className="h-2.5 w-2.5 rounded-full bg-[var(--brand)]" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-extrabold text-[var(--ink)] sm:text-sm">
                              {opt.title}
                            </span>
                            <span className="hidden rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-muted)] sm:inline-flex">
                              {opt.badge}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-[var(--ink-muted)] sm:text-xs">
                            {opt.subtitle}
                          </p>
                        </div>
                      </div>

                      {opt.id === 'MTN_MOMO' ? (
                        <MtnMomoBadge />
                      ) : opt.id === 'TELECEL_CASH' ? (
                        <TelecelCashBadge />
                      ) : opt.id === 'AT_MONEY' ? (
                        <AtMoneyBadge />
                      ) : (
                        <CardBrandsBadge />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:grid-cols-2">
                <div className={channel === 'CARD' ? 'sm:col-span-2' : ''}>
                  <label htmlFor="paystack-email" className="mb-1.5 block text-xs font-extrabold text-[var(--ink)]">
                    Receipt email
                  </label>
                  <input
                    id="paystack-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                  />
                </div>

                {channel !== 'CARD' && (
                  <div>
                    <label htmlFor="paystack-phone" className="mb-1.5 block text-xs font-extrabold text-[var(--ink)]">
                      Mobile Money number
                    </label>
                    <input
                      id="paystack-phone"
                      type="tel"
                      inputMode="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(formatGhanaPhoneInput(e.target.value))}
                      placeholder="055 123 4987"
                      className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                    />
                  </div>
                )}
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-tint)] px-4 py-3 text-xs font-semibold text-[var(--danger)]"
                >
                  {error}
                </div>
              )}
            </div>
          </div>

          <div className="min-w-0 lg:col-span-5">
            <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm sm:p-6 lg:sticky lg:top-24">
              <div className="text-xs font-semibold text-[var(--ink-muted)]">
                {purpose === 'WALLET_TOPUP' ? 'Wallet top-up amount' : 'Order escrow total'}
              </div>
              <div className="font-display mt-1 text-3xl font-extrabold tracking-tight text-[var(--ink)] tabular-nums sm:text-4xl">
                {formatMinorCurrency(payableMinor, 'GHS')}
              </div>

              <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-tint)] px-3 py-1 text-[11px] font-bold text-[var(--brand-ink)]">
                <span>Server-side Paystack verification enabled</span>
              </div>

              <div className="mt-5 space-y-2 border-t border-[var(--border)] pt-4 text-xs text-[var(--ink-muted)]">
                <div className="flex items-center justify-between">
                  <span>Purpose</span>
                  <span className="font-bold text-[var(--ink)]">{purpose}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Channel</span>
                  <span className="font-bold text-[var(--ink)]">{channel}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Amount (pesewas)</span>
                  <span className="font-mono font-bold text-[var(--ink)] tabular-nums">
                    {payableMinor}
                  </span>
                </div>
              </div>

              <div className="mt-6 flex items-center gap-3">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--brand-ink)]">
                  <ShieldCheckIcon />
                </div>
                <button
                  type="submit"
                  disabled={submitting || (purpose === 'ORDER_ESCROW' && !selectedOrderId)}
                  className="pressable inline-flex h-12 flex-1 items-center justify-center rounded-full bg-[var(--brand)] px-6 text-sm font-extrabold text-white shadow-sm hover:bg-[var(--brand-hover)] disabled:opacity-50"
                >
                  {submitting
                    ? 'Initializing...'
                    : `Pay ${formatMinorCurrency(payableMinor, 'GHS')}`}
                </button>
              </div>
              <p className="mt-4 text-center text-[11px] text-[var(--ink-muted)]">
                Test Mode only · Credits apply only after backend verification or webhook.
              </p>
            </div>
          </div>
        </form>

        {/* Recent Payments */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
              Recent Payments
            </h2>
            <button
              type="button"
              onClick={() => void refreshAccountData()}
              className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1 text-xs font-bold text-[var(--ink)] hover:bg-[var(--surface-2)]"
            >
              Refresh
            </button>
          </div>

          {history.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-5 py-8 text-center text-xs text-[var(--ink-muted)]">
              No Paystack payments recorded on this account yet.
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead className="border-b border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)]">
                    <tr>
                      <th className="px-4 py-3 font-bold">Reference</th>
                      <th className="px-4 py-3 font-bold">Purpose</th>
                      <th className="px-4 py-3 font-bold">Channel</th>
                      <th className="px-4 py-3 font-bold">Amount</th>
                      <th className="px-4 py-3 font-bold">Status</th>
                      <th className="px-4 py-3 text-right font-bold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {history.map((tx) => (
                      <tr key={tx.id} className="text-[var(--ink)]">
                        <td className="break-all px-4 py-3 font-mono text-[11px] font-bold text-[var(--brand-ink)]">
                          {tx.reference}
                        </td>
                        <td className="px-4 py-3 font-semibold">{tx.purpose}</td>
                        <td className="px-4 py-3 text-[var(--ink-muted)]">{tx.channel}</td>
                        <td className="px-4 py-3 font-bold tabular-nums">
                          {formatMinorCurrency(tx.amountMinor, tx.currency)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${paymentStatusBadgeClass(
                              tx.status,
                            )}`}
                          >
                            {paymentStatusLabel(tx.status)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {!isPaymentSettled(tx.status) ? (
                            <button
                              type="button"
                              disabled={verifyingRef === tx.reference}
                              onClick={() => void handleVerify(tx.reference)}
                              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[11px] font-bold text-[var(--ink)] hover:bg-[var(--surface-2)] disabled:opacity-50"
                            >
                              {verifyingRef === tx.reference ? 'Checking...' : 'Verify'}
                            </button>
                          ) : (
                            <span className="font-semibold text-[var(--ok)]">
                              {tx.status === 'CREDITED_TO_WALLET' ? 'Credited to Wallet' : 'Settled'}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
