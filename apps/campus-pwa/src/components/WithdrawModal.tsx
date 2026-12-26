import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  api,
  formatMinorCurrency,
  type PayoutChannel,
  type PayoutRecipientResponse,
  type PayoutWithdrawalResponse,
} from '@digiyac/shared';
import { AtMoneyBadge, MtnMomoBadge, TelecelCashBadge } from './PaymentMethodIcons';
import { formatGhanaPhoneInput, isValidGhanaPhone, maskPhoneNumber, parseMajorToMinor } from '../lib/fintechMock';

interface WithdrawModalProps {
  open: boolean;
  availableBalanceMinor: number;
  recipients: PayoutRecipientResponse[];
  defaultAccountName: string;
  defaultPhone?: string;
  initialView?: 'WITHDRAW' | 'ADD_RECIPIENT';
  onClose: () => void;
  onRecipientCreated: (recipient: PayoutRecipientResponse) => void;
  onWithdrawalRequested: (withdrawal: PayoutWithdrawalResponse) => void;
}

type ModalStep = 'WITHDRAW' | 'ADD_RECIPIENT' | 'CONFIRM' | 'SUBMITTING' | 'RESULT';

const MIN_WITHDRAWAL_MINOR = 2_000;
const MAX_WITHDRAWAL_MINOR = 500_000;

const PAYOUT_CHANNELS: Array<{ id: PayoutChannel; label: string }> = [
  { id: 'MTN_MOMO', label: 'MTN MoMo' },
  { id: 'TELECEL_CASH', label: 'Telecel Cash' },
  { id: 'AT_MONEY', label: 'AT Money' },
];

function channelLabel(channel: PayoutChannel): string {
  if (channel === 'MTN_MOMO') return 'MTN Mobile Money';
  if (channel === 'TELECEL_CASH') return 'Telecel Cash';
  return 'AT Money';
}

function renderChannelBadge(channel: PayoutChannel) {
  if (channel === 'MTN_MOMO') return <MtnMomoBadge />;
  if (channel === 'TELECEL_CASH') return <TelecelCashBadge />;
  return <AtMoneyBadge />;
}

export function WithdrawModal({
  open,
  availableBalanceMinor,
  recipients,
  defaultAccountName,
  defaultPhone = '',
  initialView,
  onClose,
  onRecipientCreated,
  onWithdrawalRequested,
}: WithdrawModalProps) {
  const [step, setStep] = useState<ModalStep>('WITHDRAW');
  const [selectedRecipientId, setSelectedRecipientId] = useState<string>('');
  const [amountInput, setAmountInput] = useState('');
  const [reason, setReason] = useState('');

  // Add payout recipient state
  const [newChannel, setNewChannel] = useState<PayoutChannel>('MTN_MOMO');
  const [newPhone, setNewPhone] = useState('');
  const [newAccountName, setNewAccountName] = useState('');
  const [savingRecipient, setSavingRecipient] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<PayoutWithdrawalResponse | null>(null);

  const mountedRef = useRef(true);
  const submittingRef = useRef(false);
  const stepRef = useRef<ModalStep>(step);
  const onCloseRef = useRef(onClose);

  stepRef.current = step;
  onCloseRef.current = onClose;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!open) {
      submittingRef.current = false;
      return;
    }

    const activeRecipients = recipients.filter((r) => r.active);
    const desiredStep: ModalStep =
      initialView ?? (activeRecipients.length > 0 ? 'WITHDRAW' : 'ADD_RECIPIENT');

    setStep(desiredStep);
    setSelectedRecipientId(activeRecipients[0]?.id ?? '');
    setAmountInput('');
    setReason('');
    setNewChannel('MTN_MOMO');
    setNewPhone(defaultPhone ? formatGhanaPhoneInput(defaultPhone) : '');
    setNewAccountName(defaultAccountName);
    setError(null);
    setReceipt(null);
    setSavingRecipient(false);
    submittingRef.current = false;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && stepRef.current !== 'SUBMITTING') {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, initialView]);

  if (!open) return null;

  const activeRecipients = recipients.filter((r) => r.active);
  const selectedRecipient =
    activeRecipients.find((r) => r.id === selectedRecipientId) ?? activeRecipients[0] ?? null;

  const parsedAmountMinor = parseMajorToMinor(amountInput);
  const amountMinor = parsedAmountMinor ?? 0;

  function setQuickPct(pct: number) {
    const minor = Math.floor((Math.max(0, availableBalanceMinor) * pct) / 100);
    const whole = Math.floor(minor / 100);
    const frac = String(minor % 100).padStart(2, '0');
    setAmountInput(`${whole}.${frac}`);
    setError(null);
  }

  async function handleSaveRecipient(e: FormEvent) {
    e.preventDefault();
    if (!newAccountName.trim()) {
      setError('Enter the registered mobile money account name.');
      return;
    }
    if (!isValidGhanaPhone(newPhone)) {
      setError('Enter a valid Ghanaian mobile money number (e.g. 024 123 4567).');
      return;
    }
    setSavingRecipient(true);
    setError(null);
    try {
      const normalizedDigits = newPhone.replace(/\D/g, '');
      const res = await api.payouts.registerRecipient({
        channel: newChannel,
        accountNumber: normalizedDigits,
        accountName: newAccountName.trim(),
      });
      if (!mountedRef.current || !res.data) return;
      onRecipientCreated(res.data);
      setSelectedRecipientId(res.data.id);
      setStep('WITHDRAW');
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err instanceof Error ? err.message : 'Unable to save payout account.');
    } finally {
      if (mountedRef.current) {
        setSavingRecipient(false);
      }
    }
  }

  function handleReview(e: FormEvent) {
    e.preventDefault();
    if (!selectedRecipient) {
      setError('Add a mobile money payout account first.');
      return;
    }
    if (parsedAmountMinor === null || parsedAmountMinor <= 0) {
      setError('Enter a valid withdrawal amount in GHS (up to 2 decimal places).');
      return;
    }
    if (parsedAmountMinor < MIN_WITHDRAWAL_MINOR) {
      setError(`Minimum withdrawal is ${formatMinorCurrency(MIN_WITHDRAWAL_MINOR, 'GHS')}.`);
      return;
    }
    if (parsedAmountMinor > MAX_WITHDRAWAL_MINOR) {
      setError(`Maximum single withdrawal is ${formatMinorCurrency(MAX_WITHDRAWAL_MINOR, 'GHS')}.`);
      return;
    }
    if (parsedAmountMinor > availableBalanceMinor) {
      setError('Insufficient available balance for this withdrawal amount.');
      return;
    }
    setError(null);
    setStep('CONFIRM');
  }

  async function handleConfirmWithdrawal() {
    if (!selectedRecipient || submittingRef.current) return;
    submittingRef.current = true;
    setError(null);
    setStep('SUBMITTING');
    try {
      const res = await api.payouts.requestWithdrawal({
        recipientId: selectedRecipient.id,
        amountMinor,
        reason: reason.trim() || undefined,
      });
      if (!mountedRef.current) return;
      if (!res.data) {
        setError('Withdrawal request returned an empty response. Please check your payout history.');
        setStep('CONFIRM');
        return;
      }
      setReceipt(res.data);
      setStep('RESULT');
      onWithdrawalRequested(res.data);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err instanceof Error ? err.message : 'Unable to submit withdrawal request.');
      setStep('CONFIRM');
    } finally {
      submittingRef.current = false;
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="withdraw-modal-title"
      onClick={() => stepRef.current !== 'SUBMITTING' && onCloseRef.current()}
    >
      <div
        className="sheet-enter max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="withdraw-modal-title" className="font-display text-xl font-extrabold text-[var(--ink)]">
              {step === 'ADD_RECIPIENT' ? 'Add MoMo Payout Account' : 'Withdraw Funds'}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              {step === 'ADD_RECIPIENT'
                ? 'Register a Ghanaian mobile money wallet for courier payouts'
                : 'Transfer earnings directly to your registered mobile money account'}
            </p>
          </div>
          {step !== 'SUBMITTING' && (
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

        {(step === 'WITHDRAW' || step === 'ADD_RECIPIENT') && activeRecipients.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-1 rounded-full border border-[var(--border)] bg-[var(--bg)] p-1">
            <button
              type="button"
              onClick={() => {
                setStep('WITHDRAW');
                setError(null);
              }}
              className={`rounded-full py-1.5 text-xs font-bold transition-colors ${
                step === 'WITHDRAW'
                  ? 'bg-[#7356ed] text-white'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              Withdraw
            </button>
            <button
              type="button"
              onClick={() => {
                setStep('ADD_RECIPIENT');
                setError(null);
              }}
              className={`rounded-full py-1.5 text-xs font-bold transition-colors ${
                step === 'ADD_RECIPIENT'
                  ? 'bg-[#7356ed] text-white'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              Add account
            </button>
          </div>
        )}

        {step === 'ADD_RECIPIENT' && (
          <form onSubmit={handleSaveRecipient} className="mt-5 space-y-4">
            <div>
              <div className="mb-1.5 text-xs font-extrabold text-[var(--ink)]">Mobile money network</div>
              <div className="grid grid-cols-3 gap-2">
                {PAYOUT_CHANNELS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setNewChannel(opt.id)}
                    className={`flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-[11px] font-bold transition-colors ${
                      newChannel === opt.id
                        ? 'border-[#7356ed] bg-[var(--brand-tint)]/60 text-[var(--ink)]'
                        : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {renderChannelBadge(opt.id)}
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="recipient-name" className="mb-1.5 block text-xs font-extrabold text-[var(--ink)]">
                Registered account name
              </label>
              <input
                id="recipient-name"
                required
                value={newAccountName}
                onChange={(e) => {
                  setNewAccountName(e.target.value);
                  setError(null);
                }}
                placeholder="Full name on mobile money wallet"
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm font-semibold text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[#7356ed]"
              />
            </div>

            <div>
              <label htmlFor="recipient-phone" className="mb-1.5 block text-xs font-extrabold text-[var(--ink)]">
                Mobile money number
              </label>
              <input
                id="recipient-phone"
                required
                type="tel"
                inputMode="tel"
                value={newPhone}
                onChange={(e) => {
                  setNewPhone(formatGhanaPhoneInput(e.target.value));
                  setError(null);
                }}
                placeholder="024 123 4567"
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm font-semibold text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[#7356ed]"
              />
            </div>

            {error && (
              <div role="alert" className="rounded-xl bg-[var(--danger-tint)] px-3.5 py-2.5 text-xs font-semibold text-[var(--danger)]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={savingRecipient}
              className="pressable h-12 w-full rounded-full bg-[#7356ed] text-sm font-extrabold text-white hover:bg-[#5d43df] disabled:opacity-60"
            >
              {savingRecipient ? 'Saving account...' : 'Save payout account'}
            </button>
          </form>
        )}

        {step === 'WITHDRAW' && (
          <form onSubmit={handleReview} className="mt-5 space-y-4">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4">
              <div className="text-[11px] font-semibold text-[var(--ink-muted)]">Available Balance</div>
              <div className="font-display mt-0.5 text-2xl font-extrabold text-[var(--ink)] tabular-nums">
                {formatMinorCurrency(availableBalanceMinor, 'GHS')}
              </div>
            </div>

            <div>
              <label htmlFor="withdraw-recipient" className="mb-1.5 block text-xs font-extrabold text-[var(--ink)]">
                Destination account
              </label>
              <select
                id="withdraw-recipient"
                value={selectedRecipient?.id ?? ''}
                onChange={(e) => {
                  setSelectedRecipientId(e.target.value);
                  setError(null);
                }}
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none focus:border-[#7356ed]"
              >
                {activeRecipients.map((r) => (
                  <option key={r.id} value={r.id}>
                    {channelLabel(r.channel)} · {maskPhoneNumber(r.accountNumber)} ({r.accountName})
                  </option>
                ))}
              </select>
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
                className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 font-display text-lg font-extrabold text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[#7356ed] tabular-nums"
              />
              <div className="mt-2 flex gap-2">
                {[25, 50, 75, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setQuickPct(pct)}
                    className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] py-1.5 text-[11px] font-bold text-[var(--ink-muted)] hover:border-[#7356ed] hover:text-[var(--ink)]"
                  >
                    {pct === 100 ? 'Max' : `${pct}%`}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-[var(--ink-muted)]">
                Min: {formatMinorCurrency(MIN_WITHDRAWAL_MINOR, 'GHS')} · Max:{' '}
                {formatMinorCurrency(MAX_WITHDRAWAL_MINOR, 'GHS')}
              </p>
            </div>

            <div>
              <label htmlFor="withdraw-reason" className="mb-1.5 block text-xs font-extrabold text-[var(--ink)]">
                Note (optional)
              </label>
              <input
                id="withdraw-reason"
                maxLength={120}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="DIGIYAC courier payout"
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[#7356ed]"
              />
            </div>

            {error && (
              <div role="alert" className="rounded-xl bg-[var(--danger-tint)] px-3.5 py-2.5 text-xs font-semibold text-[var(--danger)]">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="pressable h-12 w-full rounded-full bg-[#7356ed] text-sm font-extrabold text-white hover:bg-[#5d43df]"
            >
              Review withdrawal
            </button>
          </form>
        )}

        {step === 'CONFIRM' && selectedRecipient && (
          <div className="mt-5 space-y-4">
            <div className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-muted)]">Amount</span>
                <span className="font-display text-lg font-extrabold text-[var(--ink)] tabular-nums">
                  {formatMinorCurrency(amountMinor, 'GHS')}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-muted)]">Destination</span>
                <span className="font-bold text-[var(--ink)]">{channelLabel(selectedRecipient.channel)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-muted)]">Account name</span>
                <span className="font-semibold text-[var(--ink)]">{selectedRecipient.accountName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-muted)]">Number</span>
                <span className="font-mono font-semibold text-[var(--ink)]">
                  {maskPhoneNumber(selectedRecipient.accountNumber)}
                </span>
              </div>
            </div>

            {error && (
              <div role="alert" className="rounded-xl bg-[var(--danger-tint)] px-3.5 py-2.5 text-xs font-semibold text-[var(--danger)]">
                {error}
              </div>
            )}

            <p className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[11px] text-[var(--ink-muted)]">
              Confirming places a ledger hold on your available wallet balance and initiates a live Paystack transfer to your mobile money wallet.
            </p>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setStep('WITHDRAW')}
                className="pressable h-11 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg)] text-xs font-bold text-[var(--ink)]"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmWithdrawal()}
                className="pressable h-11 flex-1 rounded-full bg-[#7356ed] text-xs font-extrabold text-white hover:bg-[#5d43df]"
              >
                Confirm withdrawal
              </button>
            </div>
          </div>
        )}

        {step === 'SUBMITTING' && (
          <div className="py-10 text-center">
            <div className="mx-auto h-12 w-12 animate-spin rounded-full border-[3px] border-[#7356ed] border-t-transparent" />
            <p className="mt-4 text-sm font-bold text-[var(--ink)]">Initiating payout transfer...</p>
          </div>
        )}

        {step === 'RESULT' && receipt && (
          <div className="mt-5 space-y-4 text-center">
            <span
              className={`inline-block rounded-full px-3 py-1 text-[10px] font-extrabold tracking-wider uppercase ${
                receipt.status === 'SUCCESS'
                  ? 'bg-[var(--ok-tint)] text-[var(--ok)]'
                  : receipt.status === 'PENDING' || receipt.status === 'PROCESSING'
                    ? 'bg-[var(--warn-tint)] text-[var(--warn)]'
                    : 'bg-[var(--danger-tint)] text-[var(--danger)]'
              }`}
            >
              {receipt.status}
            </span>
            <h3 className="font-display text-2xl font-extrabold text-[var(--ink)] tabular-nums">
              {formatMinorCurrency(receipt.amountMinor, receipt.currency)}
            </h3>
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
              {receipt.failureReason ||
                receipt.reason ||
                'Your payout request has been recorded on the DIGIYAC ledger.'}
            </p>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-[11px] text-[var(--ink-muted)]">
              Ref: {receipt.reference}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="pressable h-11 w-full rounded-full bg-[#7356ed] text-sm font-bold text-white hover:bg-[#5d43df]"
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
