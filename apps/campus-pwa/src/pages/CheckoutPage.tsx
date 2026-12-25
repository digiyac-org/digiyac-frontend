import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { formatMinorCurrency } from '@digiyac/shared';
import {
  CardBrandsBadge,
  MtnMomoBadge,
  ShieldCheckIcon,
  TelecelCashBadge,
} from '../components/PaymentMethodIcons';
import { Seo } from '../components/Seo';
import { useSession } from '../hooks/useSession';
import {
  detectCardBrand,
  formatCardNumber,
  formatExpiryInput,
  formatGhanaPhoneInput,
  getMockCheckoutOrder,
  isValidGhanaPhone,
  simulatePaystackPayment,
  type FintechPaymentMethod,
  type FintechPaymentStatus,
  type SimulatePaymentResponse,
} from '../lib/fintechMock';

const PAYMENT_OPTIONS: Array<{
  id: FintechPaymentMethod;
  title: string;
  subtitle: string;
  badge: string;
}> = [
  {
    id: 'MTN_MOMO',
    title: 'MTN Mobile Money',
    subtitle: 'Approve instant prompt on your MTN phone',
    badge: 'Popular in GH',
  },
  {
    id: 'TELECEL_CASH',
    title: 'Telecel Cash',
    subtitle: 'Fast push authorization via Telecel',
    badge: 'Instant',
  },
  {
    id: 'CARD',
    title: 'Debit / Credit Card',
    subtitle: 'Visa and Mastercard secured checkout',
    badge: '3DS',
  },
];

interface CheckoutPageProps {
  onRequireAuth: () => void;
}

export function CheckoutPage({ onRequireAuth }: CheckoutPageProps) {
  const session = useSession();
  const { orderRef } = useParams<{ orderRef?: string }>();
  const order = useMemo(() => getMockCheckoutOrder(orderRef), [orderRef]);

  const mountedRef = useRef(true);
  const copyTimerRef = useRef<number | null>(null);
  const recheckTimerRef = useRef<number | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
      if (recheckTimerRef.current !== null) {
        window.clearTimeout(recheckTimerRef.current);
        recheckTimerRef.current = null;
      }
    };
  }, []);

  const [method, setMethod] = useState<FintechPaymentMethod>('MTN_MOMO');
  const [status, setStatus] = useState<FintechPaymentStatus>('IDLE');
  const [summaryOpen, setSummaryOpen] = useState(true);
  const [simulatedOutcome, setSimulatedOutcome] = useState<'SUCCESS' | 'PENDING' | 'FAILED'>('SUCCESS');
  const [receipt, setReceipt] = useState<SimulatePaymentResponse | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  // MoMo form
  const [momoPhone, setMomoPhone] = useState('');

  // Card form
  const [cardHolder, setCardHolder] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');

  const [formError, setFormError] = useState<string | null>(null);
  const cardBrand = detectCardBrand(cardNumber);

  function validateForm(): boolean {
    if (method === 'MTN_MOMO' || method === 'TELECEL_CASH') {
      if (!momoPhone.trim()) {
        setFormError('Enter your Ghanaian mobile money number to continue.');
        return false;
      }
      if (!isValidGhanaPhone(momoPhone)) {
        setFormError('Enter a valid 10-digit Ghana number (e.g. 024 123 4567 or +233 24 123 4567).');
        return false;
      }
    } else {
      const digits = cardNumber.replace(/\D/g, '');
      if (cardHolder.trim().length < 2) {
        setFormError('Enter the cardholder name.');
        return false;
      }
      if (digits.length < 15 || digits.length > 16) {
        setFormError('Enter a valid 15 or 16-digit card number.');
        return false;
      }
      const expiryMatch = /^(\d{2})\/(\d{2})$/.exec(cardExpiry);
      if (!expiryMatch) {
        setFormError('Enter card expiry as MM/YY.');
        return false;
      }
      const expMonth = Number(expiryMatch[1]);
      const expYear = 2000 + Number(expiryMatch[2]);
      if (expMonth < 1 || expMonth > 12) {
        setFormError('Enter a valid expiry month between 01 and 12.');
        return false;
      }
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;
      if (expYear < currentYear || (expYear === currentYear && expMonth < currentMonth)) {
        setFormError('This card has expired. Enter a future expiry date.');
        return false;
      }
      if (cardCvv.replace(/\D/g, '').length < 3) {
        setFormError('Enter a valid 3 or 4-digit CVV.');
        return false;
      }
    }
    setFormError(null);
    return true;
  }

  async function handlePay(e?: FormEvent) {
    e?.preventDefault();
    if (!validateForm()) return;

    setStatus('PROCESSING');
    setReceipt(null);
    setCopiedRef(false);

    const digits = cardNumber.replace(/\D/g, '');
    const res = await simulatePaystackPayment({
      orderId: order.orderId,
      trackingCode: order.trackingCode,
      amountMinor: order.totalMinor,
      method,
      phoneNumber: momoPhone,
      cardLast4: digits.slice(-4) || '4242',
      simulatedOutcome,
    });

    if (!mountedRef.current) return;
    setReceipt(res);
    setStatus(res.status);
  }

  function handleRetry(nextMethod?: FintechPaymentMethod) {
    if (nextMethod) setMethod(nextMethod);
    setFormError(null);
    setStatus('IDLE');
  }

  async function handleCopyRef() {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.reference);
      if (!mountedRef.current) return;
      setCopiedRef(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        if (mountedRef.current) setCopiedRef(false);
      }, 1800);
    } catch {
      // ignore clipboard restrictions
    }
  }

  if (!session) {
    return (
      <>
        <Seo
          title="Checkout - Fund Delivery Escrow"
          description="Sign in to preview DIGIYAC delivery escrow checkout supporting MTN Mobile Money, Telecel Cash, and Visa/Mastercard in Ghana Cedis (GHS)."
          path="/checkout"
          noindex
        />
        <div className="mx-auto max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center sm:p-8">
          <h1 className="font-display text-xl font-bold text-[var(--ink)]">
            Sign in to continue to checkout
          </h1>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">
            Sign in to fund delivery escrow and preview MTN Mobile Money, Telecel Cash, and card payments.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="pressable mt-5 min-h-11 rounded-full bg-[#7356ed] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#5d43df]"
          >
            Sign in to checkout
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <Seo
        title="Checkout - Fund Delivery Escrow"
        description="Simulated Paystack checkout UI supporting MTN Mobile Money, Telecel Cash, and Visa/Mastercard in Ghana Cedis (GHS)."
        path="/checkout"
        noindex
      />

      <div className="dash-enter mx-auto w-full min-w-0 max-w-5xl space-y-4 sm:space-y-6">
        {/* Top Merchant Bar */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5 sm:py-4">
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
                Payment for escrow order · {order.trackingCode}
              </div>
              <div className="font-display truncate text-sm font-extrabold text-[var(--ink)] sm:text-base">
                DIGIYAC Delivery (GH)
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--warn)]/40 bg-[var(--warn-tint)] px-2.5 py-1 text-[10px] font-bold text-[var(--warn)] sm:px-3 sm:text-[11px]">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--warn)]" aria-hidden="true" />
              <span>Simulated Preview · No Real Charge</span>
            </span>
            <Link
              to="/wallet"
              className="pressable inline-flex h-8 items-center rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 text-[11px] font-bold text-[var(--ink)] hover:bg-[var(--surface-2)] sm:px-3.5"
            >
              Courier Wallet
            </Link>
          </div>
        </div>

        {/* Result / Processing Screens */}
        {status !== 'IDLE' ? (
          <section
            aria-live="polite"
            className="mx-auto max-w-lg rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-7 text-center shadow-sm sm:p-9"
          >
            {status === 'PROCESSING' && (
              <>
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[var(--brand-tint)]">
                  <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-[var(--brand)] border-t-transparent" />
                </div>
                <h1 className="font-display mt-5 text-2xl font-extrabold text-[var(--ink)]">
                  {method === 'CARD' ? 'Authorizing card…' : 'Waiting for MoMo prompt…'}
                </h1>
                <p className="mt-2 text-sm text-[var(--ink-muted)]">
                  Simulating secure checkout for{' '}
                  <strong className="text-[var(--ink)] tabular-nums">
                    {formatMinorCurrency(order.totalMinor, order.currency)}
                  </strong>
                  . Please don&apos;t close this preview.
                </p>
              </>
            )}

            {status === 'SUCCESS' && receipt && (
              <>
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[var(--ok-tint)] text-[var(--ok)]">
                  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m5 13 4 4L19 7" />
                  </svg>
                </div>
                <span className="mt-4 inline-block rounded-full bg-[var(--ok-tint)] px-3 py-1 text-[10px] font-extrabold tracking-wider text-[var(--ok)] uppercase">
                  Simulated Success
                </span>
                <h1 className="font-display mt-3 text-2xl font-extrabold text-[var(--ink)]">
                  Escrow Funded
                </h1>
                <p className="mt-2 text-sm text-[var(--ink-muted)]">{receipt.message}</p>

                <div className="mt-6 space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 text-left text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[var(--ink-muted)]">Amount</span>
                    <span className="font-display text-sm font-extrabold text-[var(--ink)] tabular-nums">
                      {formatMinorCurrency(receipt.amountMinor, receipt.currency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[var(--ink-muted)]">Payment method</span>
                    <span className="font-semibold text-[var(--ink)]">{receipt.channelLabel}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[var(--ink-muted)]">Reference</span>
                    <button
                      type="button"
                      onClick={() => void handleCopyRef()}
                      className="font-mono text-[11px] font-bold text-[var(--brand-ink)] hover:underline"
                    >
                      {receipt.reference} {copiedRef ? '(Copied)' : ''}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[var(--ink-muted)]">Order</span>
                    <span className="font-semibold text-[var(--ink)]">{receipt.trackingCode}</span>
                  </div>
                </div>

                <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                  <Link
                    to={`/d/${order.trackingCode}`}
                    className="pressable inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-[var(--brand)] px-5 text-sm font-bold text-white hover:bg-[var(--brand-hover)]"
                  >
                    Track delivery
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleRetry()}
                    className="pressable inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] px-5 text-sm font-bold text-[var(--ink)] hover:bg-[var(--surface-2)]"
                  >
                    New simulation
                  </button>
                </div>
              </>
            )}

            {status === 'PENDING' && receipt && (
              <>
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[var(--warn-tint)] text-[var(--warn)]">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3 2" />
                  </svg>
                </div>
                <span className="mt-4 inline-block rounded-full bg-[var(--warn-tint)] px-3 py-1 text-[10px] font-extrabold tracking-wider text-[var(--warn)] uppercase">
                  Simulated Pending
                </span>
                <h1 className="font-display mt-3 text-2xl font-extrabold text-[var(--ink)]">
                  Confirmation Pending
                </h1>
                <p className="mt-2 text-sm text-[var(--ink-muted)]">{receipt.message}</p>
                <div className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-xs text-[var(--ink-muted)]">
                  Ref: {receipt.reference}
                </div>
                <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => {
                      setSimulatedOutcome('SUCCESS');
                      setStatus('PROCESSING');
                      if (recheckTimerRef.current !== null) {
                        window.clearTimeout(recheckTimerRef.current);
                      }
                      recheckTimerRef.current = window.setTimeout(() => {
                        recheckTimerRef.current = null;
                        if (!mountedRef.current) return;
                        setReceipt({
                          ...receipt,
                          status: 'SUCCESS',
                          message: 'Simulated payment confirmed after verification.',
                        });
                        setStatus('SUCCESS');
                      }, 900);
                    }}
                    className="pressable inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-[var(--brand)] px-5 text-sm font-bold text-white hover:bg-[var(--brand-hover)]"
                  >
                    Re-check status
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRetry()}
                    className="pressable inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] px-5 text-sm font-bold text-[var(--ink)] hover:bg-[var(--surface-2)]"
                  >
                    Back to checkout
                  </button>
                </div>
              </>
            )}

            {status === 'FAILED' && receipt && (
              <>
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[var(--danger-tint)] text-[var(--danger)]">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </div>
                <span className="mt-4 inline-block rounded-full bg-[var(--danger-tint)] px-3 py-1 text-[10px] font-extrabold tracking-wider text-[var(--danger)] uppercase">
                  Simulated Failure
                </span>
                <h1 className="font-display mt-3 text-2xl font-extrabold text-[var(--ink)]">
                  Payment Not Completed
                </h1>
                <p className="mt-2 text-sm text-[var(--ink-muted)]">{receipt.message}</p>
                <div className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-xs text-[var(--ink-muted)]">
                  Ref: {receipt.reference}
                </div>
                <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => {
                      setSimulatedOutcome('SUCCESS');
                      handleRetry();
                    }}
                    className="pressable inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-[var(--brand)] px-5 text-sm font-bold text-white hover:bg-[var(--brand-hover)]"
                  >
                    Retry payment
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRetry(method === 'CARD' ? 'MTN_MOMO' : 'CARD')}
                    className="pressable inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] px-5 text-sm font-bold text-[var(--ink)] hover:bg-[var(--surface-2)]"
                  >
                    Switch method
                  </button>
                </div>
              </>
            )}
          </section>
        ) : (
          <form onSubmit={handlePay} className="grid min-w-0 grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
            {/* Left Column - Payment Methods & Form */}
            <div className="min-w-0 space-y-4 sm:space-y-5 lg:col-span-7">
              <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h1 className="font-display text-lg font-extrabold text-[var(--ink)] sm:text-2xl">
                      Select payment method
                    </h1>
                    <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                      Fund delivery escrow securely in Ghanaian Cedis (GHS).
                    </p>
                  </div>
                </div>

                {/* Method Cards */}
                <div className="mt-4 space-y-2.5 sm:mt-5 sm:space-y-3" role="radiogroup" aria-label="Payment method">
                  {PAYMENT_OPTIONS.map((opt) => {
                    const selected = method === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => {
                          setMethod(opt.id);
                          setFormError(null);
                        }}
                        className={`pressable flex w-full min-w-0 items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-[border-color,background-color,color] sm:gap-4 sm:p-4 ${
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
                            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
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
                        ) : (
                          <CardBrandsBadge />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Inline Method Details Form */}
                <div className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
                  {method === 'MTN_MOMO' || method === 'TELECEL_CASH' ? (
                    <div className="space-y-3">
                      <label
                        htmlFor="checkout-momo-phone"
                        className="block text-xs font-extrabold text-[var(--ink)]"
                      >
                        {method === 'MTN_MOMO' ? 'MTN Mobile Money number' : 'Telecel Cash number'}
                      </label>
                      <input
                        id="checkout-momo-phone"
                        type="tel"
                        inputMode="tel"
                        value={momoPhone}
                        onChange={(e) => {
                          setMomoPhone(formatGhanaPhoneInput(e.target.value));
                          setFormError(null);
                        }}
                        placeholder="024 123 4567"
                        className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[var(--brand)]"
                      />
                      <p className="text-[11px] leading-relaxed text-[var(--ink-muted)]">
                        In production, a Paystack USSD prompt will appear on this handset to enter
                        your MoMo PIN. Nothing is charged in this simulated preview.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      <div>
                        <label
                          htmlFor="checkout-card-holder"
                          className="mb-1.5 block text-xs font-extrabold text-[var(--ink)]"
                        >
                          Cardholder name
                        </label>
                        <input
                          id="checkout-card-holder"
                          value={cardHolder}
                          onChange={(e) => {
                            setCardHolder(e.target.value);
                            setFormError(null);
                          }}
                          placeholder="Ama Mensah"
                          className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[var(--brand)]"
                        />
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <label
                            htmlFor="checkout-card-number"
                            className="text-xs font-extrabold text-[var(--ink)]"
                          >
                            Card number
                          </label>
                          {cardBrand !== 'UNKNOWN' && (
                            <span className="text-[10px] font-extrabold tracking-wider text-[var(--brand-ink)] uppercase">
                              {cardBrand}
                            </span>
                          )}
                        </div>
                        <input
                          id="checkout-card-number"
                          inputMode="numeric"
                          value={cardNumber}
                          onChange={(e) => {
                            setCardNumber(formatCardNumber(e.target.value));
                            setFormError(null);
                          }}
                          placeholder="4242 4242 4242 4242"
                          className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 font-mono text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[var(--brand)]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="checkout-card-expiry"
                            className="mb-1.5 block text-xs font-extrabold text-[var(--ink)]"
                          >
                            Expiry (MM/YY)
                          </label>
                          <input
                            id="checkout-card-expiry"
                            inputMode="numeric"
                            value={cardExpiry}
                            onChange={(e) => {
                              setCardExpiry(formatExpiryInput(e.target.value));
                              setFormError(null);
                            }}
                            placeholder="08/29"
                            className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 font-mono text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[var(--brand)]"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="checkout-card-cvv"
                            className="mb-1.5 block text-xs font-extrabold text-[var(--ink)]"
                          >
                            CVV
                          </label>
                          <input
                            id="checkout-card-cvv"
                            inputMode="numeric"
                            maxLength={4}
                            value={cardCvv}
                            onChange={(e) => {
                              setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4));
                              setFormError(null);
                            }}
                            placeholder="123"
                            className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 font-mono text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[var(--brand)]"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Test Outcome Selector (for frontend preview) */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg)] px-4 py-3">
                  <span className="text-[11px] font-bold text-[var(--ink-muted)]">
                    Demo outcome simulator:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(['SUCCESS', 'PENDING', 'FAILED'] as const).map((state) => (
                      <button
                        key={state}
                        type="button"
                        onClick={() => setSimulatedOutcome(state)}
                        className={`rounded-full px-3 py-1 text-[10px] font-extrabold transition-colors ${
                          simulatedOutcome === state
                            ? state === 'SUCCESS'
                              ? 'bg-[var(--ok-tint)] text-[var(--ok)]'
                              : state === 'PENDING'
                                ? 'bg-[var(--warn-tint)] text-[var(--warn)]'
                                : 'bg-[var(--danger-tint)] text-[var(--danger)]'
                            : 'bg-[var(--surface-2)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {state}
                      </button>
                    ))}
                  </div>
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="mt-4 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger-tint)] px-4 py-3 text-xs font-semibold text-[var(--danger)]"
                  >
                    {formError}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column - Crisp Fintech Total Summary Card (Reference-inspired) */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm lg:sticky lg:top-24">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[var(--ink-muted)]">Total amount</div>
                    <div className="font-display mt-1 text-3xl font-extrabold tracking-tight text-[var(--ink)] tabular-nums sm:text-4xl">
                      {formatMinorCurrency(order.totalMinor, order.currency)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSummaryOpen((v) => !v)}
                    aria-expanded={summaryOpen}
                    aria-label="Toggle order breakdown"
                    className="grid h-9 w-9 place-items-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className={`transition-transform ${summaryOpen ? 'rotate-180' : ''}`}
                    >
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </button>
                </div>

                <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-tint)] px-3 py-1 text-[11px] font-bold text-[var(--brand-ink)]">
                  <span>Escrow protected until 4-digit OTP handoff</span>
                </div>

                {summaryOpen && (
                  <div className="mt-5 space-y-3 border-t border-[var(--border)] pt-4 text-xs">
                    <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                      <div className="font-bold text-[var(--ink)]">{order.packageDescription}</div>
                      <div className="mt-1.5 space-y-1 text-[11px] text-[var(--ink-muted)]">
                        <div>
                          <span className="font-semibold text-[var(--ink)]">Pickup:</span>{' '}
                          {order.pickupLabel}
                        </div>
                        <div>
                          <span className="font-semibold text-[var(--ink)]">Dropoff:</span>{' '}
                          {order.dropoffLabel}
                        </div>
                        <div>
                          <span className="font-semibold text-[var(--ink)]">Recipient:</span>{' '}
                          {order.receiverName}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[var(--ink-muted)]">
                      <span>Delivery fee</span>
                      <span className="font-semibold text-[var(--ink)] tabular-nums">
                        {formatMinorCurrency(order.deliveryFeeMinor, order.currency)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[var(--ink-muted)]">
                      <span>Escrow protection fee</span>
                      <span className="font-semibold text-[var(--ink)] tabular-nums">
                        {formatMinorCurrency(order.escrowFeeMinor, order.currency)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[var(--ink-muted)]">
                      <span>Gateway fee</span>
                      <span className="font-semibold text-[var(--ok)] tabular-nums">
                        {formatMinorCurrency(order.serviceFeeMinor, order.currency)}
                      </span>
                    </div>
                  </div>
                )}

                {/* Shield + Bold Rounded Continue CTA (mirrors uploaded reference) */}
                <div className="mt-6 flex items-center gap-3">
                  <div
                    title="Escrow & simulated checkout protection"
                    className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--brand-ink)]"
                  >
                    <ShieldCheckIcon />
                  </div>
                  <button
                    type="submit"
                    className="pressable inline-flex h-12 flex-1 items-center justify-center rounded-full bg-[var(--brand)] px-6 text-sm font-extrabold text-white shadow-sm hover:bg-[var(--brand-hover)]"
                  >
                    Pay {formatMinorCurrency(order.totalMinor, order.currency)}
                  </button>
                </div>

                <p className="mt-4 text-center text-[11px] text-[var(--ink-muted)]">
                  UI Preview inspired by Paystack checkout ·{' '}
                  <Link to="/payment-policy" className="underline hover:text-[var(--ink)]">
                    Payment Info
                  </Link>
                </p>
              </div>
            </div>
          </form>
        )}
      </div>
    </>
  );
}
