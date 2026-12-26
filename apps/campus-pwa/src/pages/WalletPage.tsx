import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  api,
  formatMinorCurrency,
  type LedgerReferenceType,
  type PayoutChannel,
  type PayoutRecipientResponse,
  type PayoutWithdrawalResponse,
  type PostingDirection,
  type WalletSummaryResponse,
  type WalletTransactionResponse,
  type WithdrawalStatus,
} from '@digiyac/shared';
import { Seo } from '../components/Seo';
import { WithdrawModal } from '../components/WithdrawModal';
import { useSession } from '../hooks/useSession';
import { maskPhoneNumber } from '../lib/fintechMock';

const REFERENCE_TYPE_LABELS: Record<LedgerReferenceType, string> = {
  ORDER_ESCROW_LOCK: 'Escrow Lock',
  ORDER_SETTLEMENT: 'Delivery Settlement',
  ORDER_ESCROW_REFUND: 'Escrow Refund',
  WALLET_TOPUP: 'Wallet Top-up',
  PAYOUT_HOLD: 'Payout Hold',
  PAYOUT_SETTLED: 'Payout Settled',
  PAYOUT_REVERSED: 'Payout Reversed',
};

function referenceLabel(refType: LedgerReferenceType | null, direction: PostingDirection): string {
  if (refType) return REFERENCE_TYPE_LABELS[refType] ?? refType;
  return direction === 'CREDIT' ? 'Wallet Credit' : 'Wallet Debit';
}

function withdrawalStatusClasses(status: WithdrawalStatus): string {
  if (status === 'SUCCESS') return 'bg-[var(--ok-tint)] text-[var(--ok)]';
  if (status === 'PENDING' || status === 'PROCESSING') return 'bg-[var(--warn-tint)] text-[var(--warn)]';
  return 'bg-[var(--danger-tint)] text-[var(--danger)]';
}

function channelName(channel: PayoutChannel): string {
  if (channel === 'MTN_MOMO') return 'MTN Mobile Money';
  if (channel === 'TELECEL_CASH') return 'Telecel Cash';
  return 'AT Money';
}

interface WalletPageProps {
  onRequireAuth: () => void;
}

export function WalletPage({ onRequireAuth }: WalletPageProps) {
  const session = useSession();

  const [wallet, setWallet] = useState<WalletSummaryResponse | null>(null);
  const [transactions, setTransactions] = useState<WalletTransactionResponse[]>([]);
  const [recipients, setRecipients] = useState<PayoutRecipientResponse[]>([]);
  const [withdrawals, setWithdrawals] = useState<PayoutWithdrawalResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifyingRef, setVerifyingRef] = useState<string | null>(null);

  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawInitialView, setWithdrawInitialView] = useState<'WITHDRAW' | 'ADD_RECIPIENT'>('WITHDRAW');
  const [selectedTx, setSelectedTx] = useState<WalletTransactionResponse | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [directionFilter, setDirectionFilter] = useState<'ALL' | PostingDirection>('ALL');
  const [refTypeFilter, setRefTypeFilter] = useState<'ALL' | LedgerReferenceType>('ALL');
  const [dateFilter, setDateFilter] = useState<'ALL' | '7D' | '30D'>('ALL');
  const [visibleCount, setVisibleCount] = useState(8);

  const canWithdraw =
    session?.user.role === 'RUNNER' ||
    session?.user.role === 'ADMIN' ||
    session?.user.role === 'SUPER_ADMIN';

  async function loadWalletData(silent = false) {
    if (!session) return;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const [walletRes, txRes, recRes, wdlRes] = await Promise.allSettled([
        api.wallets.me('GHS'),
        api.wallets.myTransactions('GHS'),
        api.payouts.myRecipients(),
        api.payouts.myWithdrawals(),
      ]);

      const errors: string[] = [];

      if (walletRes.status === 'fulfilled') {
        setWallet(walletRes.value.data);
      } else {
        errors.push(
          walletRes.reason instanceof Error
            ? walletRes.reason.message
            : 'Unable to load wallet balance.',
        );
      }

      if (txRes.status === 'fulfilled') {
        setTransactions(txRes.value.data ?? []);
      } else {
        errors.push(
          txRes.reason instanceof Error
            ? txRes.reason.message
            : 'Unable to load wallet transactions.',
        );
      }

      if (recRes.status === 'fulfilled') {
        setRecipients(recRes.value.data ?? []);
      } else if (canWithdraw) {
        errors.push(
          recRes.reason instanceof Error
            ? recRes.reason.message
            : 'Unable to load payout accounts.',
        );
      }

      if (wdlRes.status === 'fulfilled') {
        setWithdrawals(wdlRes.value.data ?? []);
      } else if (canWithdraw) {
        errors.push(
          wdlRes.reason instanceof Error
            ? wdlRes.reason.message
            : 'Unable to load withdrawal history.',
        );
      }

      if (!silent && errors.length > 0) {
        setError(errors[0]);
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    if (!session) {
      setWallet(null);
      setTransactions([]);
      setRecipients([]);
      setWithdrawals([]);
      setSelectedTx(null);
      setWithdrawOpen(false);
      setError(null);
      return;
    }
    void loadWalletData();
  }, [session?.user.id]);

  const totalCreditsMinor = useMemo(
    () =>
      transactions.reduce(
        (sum, tx) => (tx.signedDeltaMinor > 0 ? sum + tx.signedDeltaMinor : sum),
        0,
      ),
    [transactions],
  );

  const totalDebitsMinor = useMemo(
    () =>
      transactions.reduce(
        (sum, tx) => (tx.signedDeltaMinor < 0 ? sum + Math.abs(tx.signedDeltaMinor) : sum),
        0,
      ),
    [transactions],
  );

  const filteredTx = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    return transactions.filter((tx) => {
      if (directionFilter !== 'ALL' && tx.direction !== directionFilter) return false;
      if (refTypeFilter !== 'ALL' && tx.referenceType !== refTypeFilter) return false;
      if (dateFilter !== 'ALL') {
        const ageDays = (now - new Date(tx.createdAt).getTime()) / (1000 * 60 * 60 * 24);
        if (dateFilter === '7D' && ageDays > 7) return false;
        if (dateFilter === '30D' && ageDays > 30) return false;
      }
      if (q) {
        const hay = `${tx.postingId} ${tx.referenceId ?? ''} ${tx.description} ${referenceLabel(tx.referenceType, tx.direction)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, search, directionFilter, refTypeFilter, dateFilter]);

  const visibleTx = filteredTx.slice(0, visibleCount);
  const activeRecipients = recipients.filter((r) => r.active);

  useEffect(() => {
    if (!selectedTx) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedTx(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedTx]);

  async function handleVerifyWithdrawal(reference: string) {
    setVerifyingRef(reference);
    setError(null);
    try {
      const res = await api.payouts.verifyWithdrawal(reference);
      if (res.data) {
        setWithdrawals((prev) =>
          prev.map((item) => (item.reference === reference ? res.data! : item)),
        );
      }
      await loadWalletData(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify withdrawal status.');
    } finally {
      setVerifyingRef(null);
    }
  }

  if (!session) {
    return (
      <>
        <Seo
          title="DIGIYAC Wallet & Payouts"
          description="Sign in to view your live DIGIYAC GHS wallet balance, ledger postings, top-ups, and mobile money payouts."
          path="/wallet"
          noindex
        />
        <div className="mx-auto max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center sm:p-8">
          <h1 className="font-display text-xl font-bold text-[var(--ink)]">
            Sign in to view your wallet
          </h1>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">
            Access your live GHS balance, ledger history, wallet top-ups, and courier mobile money payouts.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="pressable mt-5 min-h-11 rounded-full bg-[#7356ed] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#5d43df]"
          >
            Sign in to view wallet
          </button>
        </div>
      </>
    );
  }

  const currency = wallet?.currency ?? 'GHS';

  return (
    <>
      <Seo
        title="DIGIYAC Wallet & Payouts"
        description="Manage your live DIGIYAC GHS wallet balance, ledger history, Paystack top-ups, and mobile money withdrawals across Ghana."
        path="/wallet"
        noindex
      />

      <div className="dash-enter space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[var(--ink)] sm:text-3xl">
              Wallet
            </h1>
            <p className="mt-0.5 text-sm text-[var(--ink-muted)]">
              Live GHS balance, ledger history, Paystack top-ups, and mobile money payouts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadWalletData()}
              className="pressable inline-flex h-10 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--ink)] hover:bg-[var(--surface-2)] disabled:opacity-50"
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
            <Link
              to="/checkout"
              className="pressable inline-flex h-10 items-center rounded-full bg-[#7356ed] px-4 text-xs font-bold text-white hover:bg-[#5d43df]"
            >
              Top up wallet
            </Link>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-tint)] px-4 py-3 text-xs font-semibold text-[var(--danger)]"
          >
            {error}
          </div>
        )}

        {/* Hero Available Balance Card */}
        <section className="relative overflow-hidden rounded-3xl border border-[var(--brand)]/25 bg-[linear-gradient(135deg,#252248_0%,#172640_58%,#1e304a_100%)] p-6 text-white shadow-sm sm:p-8">
          <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="text-xs font-semibold text-white/75">Available Balance</div>
              <div className="font-display mt-1.5 text-4xl font-extrabold tracking-tight tabular-nums sm:text-5xl">
                {wallet ? formatMinorCurrency(wallet.availableBalanceMinor, currency) : 'GH₵0.00'}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/75">
                <span>{session.user.fullName}</span>
                <span>·</span>
                <span>
                  Locked: {wallet ? formatMinorCurrency(wallet.lockedBalanceMinor, currency) : 'GH₵0.00'}
                </span>
                {wallet?.cashDeliveriesLocked && (
                  <>
                    <span>·</span>
                    <span className="font-semibold text-amber-200">Cash deliveries paused</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Link
                to="/checkout"
                className="pressable inline-flex h-11 items-center justify-center rounded-full bg-[#7356ed] px-6 text-sm font-extrabold text-white shadow-sm hover:bg-[#5d43df]"
              >
                Top up wallet
              </Link>
              {canWithdraw ? (
                <button
                  type="button"
                  onClick={() => {
                    setWithdrawInitialView(activeRecipients.length > 0 ? 'WITHDRAW' : 'ADD_RECIPIENT');
                    setWithdrawOpen(true);
                  }}
                  className="pressable inline-flex h-11 items-center justify-center rounded-full border border-white/25 bg-white/10 px-5 text-sm font-bold text-white hover:bg-white/15"
                >
                  Withdraw Funds
                </button>
              ) : (
                <Link
                  to="/runner"
                  className="pressable inline-flex h-11 items-center justify-center rounded-full border border-white/25 bg-white/10 px-5 text-sm font-bold text-white hover:bg-white/15"
                >
                  Become a courier
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* Summary Metric Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
            <div className="text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
              Available
            </div>
            <div className="font-display mt-2 text-2xl font-extrabold text-[var(--ink)] tabular-nums">
              {wallet ? formatMinorCurrency(wallet.availableBalanceMinor, currency) : 'GH₵0.00'}
            </div>
            <div className="mt-1 text-[11px] text-[var(--ink-muted)]">Ready for escrow or payout</div>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
            <div className="text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
              Locked
            </div>
            <div className="font-display mt-2 text-2xl font-extrabold text-[var(--warn)] tabular-nums">
              {wallet ? formatMinorCurrency(wallet.lockedBalanceMinor, currency) : 'GH₵0.00'}
            </div>
            <div className="mt-1 text-[11px] text-[var(--ink-muted)]">Escrow &amp; pending payouts</div>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
            <div className="text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
              Total Credits
            </div>
            <div className="font-display mt-2 text-2xl font-extrabold text-[var(--ok)] tabular-nums">
              {formatMinorCurrency(totalCreditsMinor, currency)}
            </div>
            <div className="mt-1 text-[11px] text-[var(--ink-muted)]">Across loaded postings</div>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
            <div className="text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
              Total Debits
            </div>
            <div className="font-display mt-2 text-2xl font-extrabold text-[var(--ink)] tabular-nums">
              {formatMinorCurrency(totalDebitsMinor, currency)}
            </div>
            <div className="mt-1 text-[11px] text-[var(--ink-muted)]">Across loaded postings</div>
          </div>
        </div>

        {/* Payout Accounts & Withdrawals */}
        {canWithdraw ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <section className="space-y-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
                  Payout Accounts
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setWithdrawInitialView('ADD_RECIPIENT');
                    setWithdrawOpen(true);
                  }}
                  className="pressable rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1 text-xs font-bold text-[var(--ink)] hover:bg-[var(--surface-2)]"
                >
                  + Add MoMo
                </button>
              </div>

              {activeRecipients.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg)] p-4 text-xs text-[var(--ink-muted)]">
                  No mobile money payout accounts registered yet. Add an MTN MoMo, Telecel Cash, or AT Money number to withdraw earnings.
                </div>
              ) : (
                <div className="space-y-2">
                  {activeRecipients.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-bold text-[var(--ink)]">{r.accountName}</div>
                        <div className="text-[11px] text-[var(--ink-muted)]">
                          {channelName(r.channel)} ·{' '}
                          <span className="font-mono">{maskPhoneNumber(r.accountNumber)}</span>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-[var(--ok-tint)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--ok)] uppercase">
                        Active
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
                  Recent Withdrawals
                </h2>
                <span className="text-xs text-[var(--ink-muted)]">{withdrawals.length} record(s)</span>
              </div>

              {withdrawals.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg)] p-4 text-xs text-[var(--ink-muted)]">
                  No withdrawals requested yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {withdrawals.slice(0, 6).map((w) => (
                    <div
                      key={w.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-[11px] font-bold text-[var(--ink)]">
                          {w.reference}
                        </div>
                        <div className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                          {new Date(w.createdAt).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-bold text-[var(--ink)] tabular-nums">
                          {formatMinorCurrency(w.amountMinor, w.currency)}
                        </span>
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${withdrawalStatusClasses(
                            w.status,
                          )}`}
                        >
                          {w.status}
                        </span>
                        {(w.status === 'PENDING' || w.status === 'PROCESSING') && (
                          <button
                            type="button"
                            disabled={verifyingRef === w.reference}
                            onClick={() => void handleVerifyWithdrawal(w.reference)}
                            className="pressable rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[10px] font-bold text-[var(--ink)] hover:bg-[var(--surface-2)] disabled:opacity-50"
                          >
                            {verifyingRef === w.reference ? 'Checking...' : 'Verify'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : (
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4">
            <div className="text-xs text-[var(--ink-muted)]">
              <strong className="text-[var(--ink)]">Mobile money withdrawals</strong> are available for approved DIGIYAC couriers. Use{' '}
              <Link to="/checkout" className="font-bold text-[#7356ed] hover:underline">
                Top up wallet
              </Link>{' '}
              to fund your GHS balance via Paystack.
            </div>
            <Link
              to="/runner"
              className="pressable inline-flex h-9 items-center rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 text-xs font-bold text-[var(--ink)] hover:bg-[var(--surface-2)]"
            >
              Courier onboarding
            </Link>
          </section>
        )}

        {/* Ledger Transaction History */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
              Transaction History
            </h2>
            <span className="text-xs text-[var(--ink-muted)]">{filteredTx.length} posting(s)</span>
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:grid-cols-2 lg:grid-cols-4">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search posting ID or description..."
              className="h-10 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[#7356ed]"
            />
            <select
              value={directionFilter}
              onChange={(e) => setDirectionFilter(e.target.value as 'ALL' | PostingDirection)}
              className="h-10 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[#7356ed]"
            >
              <option value="ALL">All directions</option>
              <option value="CREDIT">Credits</option>
              <option value="DEBIT">Debits</option>
            </select>
            <select
              value={refTypeFilter}
              onChange={(e) => setRefTypeFilter(e.target.value as 'ALL' | LedgerReferenceType)}
              className="h-10 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[#7356ed]"
            >
              <option value="ALL">All types</option>
              {(Object.keys(REFERENCE_TYPE_LABELS) as LedgerReferenceType[]).map((rt) => (
                <option key={rt} value={rt}>
                  {REFERENCE_TYPE_LABELS[rt]}
                </option>
              ))}
            </select>
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as 'ALL' | '7D' | '30D')}
              className="h-10 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[#7356ed]"
            >
              <option value="ALL">All time</option>
              <option value="7D">Last 7 days</option>
              <option value="30D">Last 30 days</option>
            </select>
          </div>

          {visibleTx.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-10 text-center text-xs text-[var(--ink-muted)]">
              {loading
                ? 'Loading wallet ledger postings...'
                : 'No wallet ledger postings match your current filters.'}
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead className="border-b border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)]">
                    <tr>
                      <th className="px-4 py-3 font-bold">Posting</th>
                      <th className="px-4 py-3 font-bold">Type</th>
                      <th className="px-4 py-3 font-bold">Description</th>
                      <th className="px-4 py-3 font-bold">Date</th>
                      <th className="px-4 py-3 font-bold">Direction</th>
                      <th className="px-4 py-3 text-right font-bold">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {visibleTx.map((tx) => (
                      <tr
                        key={tx.postingId}
                        onClick={() => setSelectedTx(tx)}
                        className="cursor-pointer text-[var(--ink)] transition-colors hover:bg-[var(--surface)]/75"
                      >
                        <td className="px-4 py-3 font-mono text-[11px] font-semibold text-[var(--brand-ink)]">
                          {tx.postingId.slice(0, 8)}
                        </td>
                        <td className="px-4 py-3 font-semibold">
                          {referenceLabel(tx.referenceType, tx.direction)}
                        </td>
                        <td className="max-w-[260px] truncate px-4 py-3 text-[var(--ink-muted)]">
                          {tx.description}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-[var(--ink-muted)] tabular-nums">
                          {new Date(tx.createdAt).toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                              tx.direction === 'CREDIT'
                                ? 'bg-[var(--ok-tint)] text-[var(--ok)]'
                                : 'bg-[var(--surface-2)] text-[var(--ink-muted)]'
                            }`}
                          >
                            {tx.direction}
                          </span>
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-3 text-right font-extrabold tabular-nums ${
                            tx.signedDeltaMinor >= 0 ? 'text-[var(--ok)]' : 'text-[var(--ink)]'
                          }`}
                        >
                          {tx.signedDeltaMinor >= 0 ? '+' : ''}
                          {formatMinorCurrency(tx.signedDeltaMinor, tx.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {visibleCount < filteredTx.length && (
                <div className="border-t border-[var(--border)] bg-[var(--surface)] p-3 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((c) => c + 8)}
                    className="pressable rounded-full border border-[var(--border)] bg-[var(--bg)] px-5 py-1.5 text-xs font-bold text-[var(--ink)] hover:bg-[var(--surface-2)]"
                  >
                    Load more ({filteredTx.length - visibleCount} remaining)
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Transaction Detail Modal */}
      {selectedTx &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tx-detail-modal-title"
            onClick={() => setSelectedTx(null)}
          >
            <div
              className="w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 id="tx-detail-modal-title" className="font-display text-lg font-extrabold text-[var(--ink)]">
                    Posting Details
                  </h3>
                  <p className="break-all font-mono text-[11px] text-[var(--ink-muted)]">
                    {selectedTx.postingId}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTx(null)}
                  aria-label="Close posting details"
                  className="grid h-8 w-8 place-items-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-xs font-bold text-[var(--ink-muted)]"
                >
                  ✕
                </button>
              </div>

              <div className="mt-5 space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--ink-muted)]">Amount</span>
                  <span
                    className={`font-display text-lg font-extrabold tabular-nums ${
                      selectedTx.signedDeltaMinor >= 0 ? 'text-[var(--ok)]' : 'text-[var(--ink)]'
                    }`}
                  >
                    {selectedTx.signedDeltaMinor >= 0 ? '+' : ''}
                    {formatMinorCurrency(selectedTx.signedDeltaMinor, selectedTx.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--ink-muted)]">Type</span>
                  <span className="font-bold text-[var(--ink)]">
                    {referenceLabel(selectedTx.referenceType, selectedTx.direction)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--ink-muted)]">Direction</span>
                  <span className="font-bold text-[var(--ink)]">{selectedTx.direction}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[var(--ink-muted)]">Date</span>
                  <span className="font-semibold text-[var(--ink)] tabular-nums">
                    {new Date(selectedTx.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[var(--ink-muted)]">Ledger Entry</span>
                  <span className="break-all text-right font-mono text-[11px] text-[var(--ink)]">
                    {selectedTx.ledgerEntryId}
                  </span>
                </div>
                {selectedTx.referenceId && (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[var(--ink-muted)]">Reference ID</span>
                    <span className="break-all text-right font-mono text-[11px] text-[var(--ink)]">
                      {selectedTx.referenceId}
                    </span>
                  </div>
                )}
                <div className="border-t border-[var(--border)] pt-2 text-[var(--ink)]">
                  {selectedTx.description}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="pressable mt-5 h-11 w-full rounded-full bg-[#7356ed] text-sm font-bold text-white hover:bg-[#5d43df]"
              >
                Close
              </button>
            </div>
          </div>,
          document.body,
        )}

      <WithdrawModal
        open={withdrawOpen}
        availableBalanceMinor={wallet?.availableBalanceMinor ?? 0}
        recipients={recipients}
        defaultAccountName={session.user.fullName}
        defaultPhone={session.user.phone}
        initialView={withdrawInitialView}
        onClose={() => setWithdrawOpen(false)}
        onRecipientCreated={(recipient) => {
          setRecipients((prev) => [recipient, ...prev.filter((r) => r.id !== recipient.id)]);
        }}
        onWithdrawalRequested={(withdrawal) => {
          setWithdrawals((prev) => [withdrawal, ...prev.filter((w) => w.id !== withdrawal.id)]);
          void loadWalletData(true);
        }}
      />
    </>
  );
}
