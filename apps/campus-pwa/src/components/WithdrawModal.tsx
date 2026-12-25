import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { formatMinorCurrency } from '@digiyac/shared';
import { MtnMomoBadge, TelecelCashBadge } from './PaymentMethodIcons';
import {
  formatGhanaPhoneInput,
  isValidGhanaPhone,
  MOCK_WITHDRAWAL_CONFIG,
  parseMajorToMinor,
  simulateCourierWithdrawal,
  type WithdrawResponse,
} from '../lib/fintechMock';

interface WithdrawModalProps {
  open: boolean;
  availableBalanceMinor: number;
  onClose: () => void;
  onCompleted: (receipt: WithdrawResponse) => void;
}

type ModalStep = 'FORM' | 'CONFIRM' | 'PROCESSING' | 'RESULT';

export function WithdrawModal({
  open,
  availableBalanceMinor,
  onClose,
  onCompleted,
}: WithdrawModalProps) {
  const [step, setStep] = useState<ModalStep>('FORM');
  const [channel, setChannel] = useState<'MTN_MOMO' | 'TELECEL_CASH'>('MTN_MOMO');
  const [amountInput, setAmountInput] = useState('');
  const [phone, setPhone] = useState('');
  const [simulatedOutcome, setSimulatedOutcome] = useState<'SUCCESS' | 'PENDING' | 'FAILED'>('SUCCESS');
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<WithdrawResponse | null>(null);

  const mountedRef = useRef(true);
  const submittingRef = useRef(false);
  const runIdRef = useRef(0);
  const stepRef = useRef<ModalStep>(step);
  const onCloseRef = useRef(onClose);

  stepRef.current = step;
  onCloseRef.current = onClose;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      runIdRef.current += 1;
    };
  }, []);

  useEffect(() => {
    if (!open) {
      runIdRef.current += 1;
      submittingRef.current = false;
      return;
    }
    setStep('FORM');
    setAmountInput('');
    setPhone('');
    setError(null);
    setReceipt(null);
    submittingRef.current = false;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && stepRef.current !== 'PROCESSING') {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!open) return null;

  const parsedAmountMinor = parseMajorToMinor(amountInput);
  const amountMinor = parsedAmountMinor ?? 0;

  function setQuickPct(pct: number) {
    const minor = Math.floor((availableBalanceMinor * pct) / 100);
    const whole = Math.floor(minor / 100);
    const frac = String(minor % 100).padStart(2, '0');
    setAmountInput(`${whole}.${frac}`);
    setError(null);
  }

  function handleReview(e: FormEvent) {
    e.preventDefault();
    if (parsedAmountMinor === null || parsedAmountMinor <= 0) {
      setError('Enter a valid withdrawal amount in GHS (up to 2 decimal places).');
      return;
    }
    if (parsedAmountMinor < MOCK_WITHDRAWAL_CONFIG.minWithdrawalMinor) {
      setError(
        `Minimum withdrawal is ${formatMinorCurrency(MOCK_WITHDRAWAL_CONFIG.minWithdrawalMinor)}.`,
      );
      return;
    }
    if (parsedAmountMinor > MOCK_WITHDRAWAL_CONFIG.maxSingleWithdrawalMinor) {
      setError(
        `Maximum single withdrawal is ${formatMinorCurrency(MOCK_WITHDRAWAL_CONFIG.maxSingleWithdrawalMinor)}.`,
      );
      return;
    }
    if (parsedAmountMinor > availableBalanceMinor) {
      setError('Insufficient available balance for this withdrawal amount.');
      return;
    }
    if (!isValidGhanaPhone(phone)) {
      setError('Enter a valid Ghanaian mobile money number (e.g. 024 123 4567).');
      return;
    }
    setError(null);
    setStep('CONFIRM');
  }

  async function handleConfirm() {
    if (submittingRef.current) return;
    submittingRef.current = true;
    const runId = ++runIdRef.current;
    setStep('PROCESSING');
    try {
      const res = await simulateCourierWithdrawal({
        amountMinor,
        channel,
        phoneNumber: phone,
        simulatedOutcome,
      });
      if (!mountedRef.current || runIdRef.current !== runId) return;
      setReceipt(res);
      setStep('RESULT');
      onCompleted(res);
    } finally {
      if (runIdRef.current === runId) {
        submittingRef.current = false;
      }
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="withdraw-modal-title"
      onClick={() => stepRef.current !== 'PROCESSING' && onCloseRef.current()}
    >
      <div
        className="sheet-enter max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="withdraw-modal-title" className="font-display text-xl font-extrabold text-[var(--ink)]">
              Withdraw Funds
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              Simulated payout preview · No real transfer occurs
            </p>
          </div>
          {step !== 'PROCESSING' && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close withdrawal dialog"
              className="grid h-8 w-8 place-items-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-xs font-bold text-[var(--ink-muted)] hover:text-[var(--ink)]"
            >
              ✕
            </button>
          )}
        </div>

        {step === 'FORM' && (
          <form onSubmit={handleReview} className="mt-5 space-y-4">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4">
              <div className="text-[11px] font-semibold text-[var(--ink-muted)]">
                Available Balance
              </div>
              <div className="font-display mt-0.5 text-2xl font-extrabold text-[var(--ink)] tabular-nums">
                {formatMinorCurrency(availableBalanceMinor)}
              </div>
            </div>

            <div>
              <label htmlFor="withdraw-amount" className="mb-1.5 block text-xs font-extrabold text-[var(--ink)]">
                Amount (GHS)
              </label>
              <input
                id="withdraw-amount"
                type="number"
                step="0.01"
                min="0"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setError(null);
                }}
                placeholder="0.00"
                className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 font-display text-lg font-extrabold text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[var(--brand)] tabular-nums"
              />
              <div className="mt-2 flex gap-2">
                {[25, 50, 75, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setQuickPct(pct)}
                    className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] py-1.5 text-[11px] font-bold text-[var(--ink-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]"
                  >
                    {pct === 100 ? 'Max' : `${pct}%`}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-[var(--ink-muted)]">
                Min: {formatMinorCurrency(MOCK_WITHDRAWAL_CONFIG.minWithdrawalMinor)} · Max:{' '}
                {formatMinorCurrency(MOCK_WITHDRAWAL_CONFIG.maxSingleWithdrawalMinor)} · Fee:{' '}
                {formatMinorCurrency(MOCK_WITHDRAWAL_CONFIG.withdrawalFeeMinor)}
              </p>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-extrabold text-[var(--ink)]">
                Destination network
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setChannel('MTN_MOMO')}
                  className={`flex flex-col items-center gap-2 rounded-2xl border p-3 text-xs font-bold transition-[border-color,background-color,color] ${
                    channel === 'MTN_MOMO'
                      ? 'border-[var(--brand)] bg-[var(--brand-tint)]/60 text-[var(--ink)]'
                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]'
                  }`}
                >
                  <MtnMomoBadge />
                  <span>MTN MoMo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setChannel('TELECEL_CASH')}
                  className={`flex flex-col items-center gap-2 rounded-2xl border p-3 text-xs font-bold transition-[border-color,background-color,color] ${
                    channel === 'TELECEL_CASH'
                      ? 'border-[var(--brand)] bg-[var(--brand-tint)]/60 text-[var(--ink)]'
                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]'
                  }`}
                >
                  <TelecelCashBadge />
                  <span>Telecel Cash</span>
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="withdraw-phone" className="mb-1.5 block text-xs font-extrabold text-[var(--ink)]">
                Mobile money number
              </label>
              <input
                id="withdraw-phone"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(formatGhanaPhoneInput(e.target.value));
                  setError(null);
                }}
                placeholder="024 123 4567"
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm font-semibold text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[var(--brand)]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg)] px-3 py-2">
              <span className="text-[10px] font-bold text-[var(--ink-muted)] uppercase">
                Simulate result:
              </span>
              <div className="flex gap-1.5">
                {(['SUCCESS', 'PENDING', 'FAILED'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSimulatedOutcome(s)}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                      simulatedOutcome === s
                        ? 'bg-[var(--brand)] text-white'
                        : 'bg-[var(--surface-2)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div role="alert" className="rounded-xl bg-[var(--danger-tint)] px-3.5 py-2.5 text-xs font-semibold text-[var(--danger)]">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="pressable h-12 w-full rounded-full bg-[var(--brand)] text-sm font-extrabold text-white hover:bg-[var(--brand-hover)]"
            >
              Review withdrawal
            </button>
          </form>
        )}

        {step === 'CONFIRM' && (
          <div className="mt-5 space-y-4">
            <div className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-muted)]">Amount</span>
                <span className="font-display text-lg font-extrabold text-[var(--ink)] tabular-nums">
                  {formatMinorCurrency(amountMinor)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-muted)]">Destination</span>
                <span className="font-bold text-[var(--ink)]">
                  {channel === 'MTN_MOMO' ? 'MTN Mobile Money' : 'Telecel Cash'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-muted)]">Phone</span>
                <span className="font-mono font-semibold text-[var(--ink)]">{phone}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-muted)]">Network fee</span>
                <span className="font-semibold text-[var(--ok)] tabular-nums">
                  {formatMinorCurrency(MOCK_WITHDRAWAL_CONFIG.withdrawalFeeMinor)}
                </span>
              </div>
            </div>
            <p className="rounded-xl bg-[var(--warn-tint)] px-3.5 py-2 text-[11px] font-medium text-[var(--warn)]">
              Preview only: confirming simulates a withdrawal response in the frontend.
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setStep('FORM')}
                className="pressable h-11 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg)] text-xs font-bold text-[var(--ink)]"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => void handleConfirm()}
                className="pressable h-11 flex-1 rounded-full bg-[var(--brand)] text-xs font-extrabold text-white hover:bg-[var(--brand-hover)]"
              >
                Confirm withdrawal
              </button>
            </div>
          </div>
        )}

        {step === 'PROCESSING' && (
          <div className="py-10 text-center">
            <div className="mx-auto h-12 w-12 animate-spin rounded-full border-[3px] border-[var(--brand)] border-t-transparent" />
            <p className="mt-4 text-sm font-bold text-[var(--ink)]">Simulating payout request…</p>
          </div>
        )}

        {step === 'RESULT' && receipt && (
          <div className="mt-5 space-y-4 text-center">
            <span
              className={`inline-block rounded-full px-3 py-1 text-[10px] font-extrabold tracking-wider uppercase ${
                receipt.status === 'SUCCESS'
                  ? 'bg-[var(--ok-tint)] text-[var(--ok)]'
                  : receipt.status === 'PENDING'
                    ? 'bg-[var(--warn-tint)] text-[var(--warn)]'
                    : 'bg-[var(--danger-tint)] text-[var(--danger)]'
              }`}
            >
              Simulated {receipt.status}
            </span>
            <h3 className="font-display text-2xl font-extrabold text-[var(--ink)] tabular-nums">
              {formatMinorCurrency(receipt.amountMinor)}
            </h3>
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">{receipt.message}</p>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-[11px] text-[var(--ink-muted)]">
              Ref: {receipt.reference}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="pressable h-11 w-full rounded-full bg-[var(--brand)] text-sm font-bold text-white hover:bg-[var(--brand-hover)]"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
