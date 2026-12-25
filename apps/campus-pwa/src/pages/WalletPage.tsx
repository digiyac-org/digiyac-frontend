import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { formatMinorCurrency } from '@digiyac/shared';
import { Seo } from '../components/Seo';
import { WithdrawModal } from '../components/WithdrawModal';
import { useSession } from '../hooks/useSession';
import {
  getMockCourierWallet,
  maskPhoneNumber,
  type MockWalletTransaction,
  type WalletTxStatus,
  type WalletTxType,
  type WithdrawResponse,
} from '../lib/fintechMock';

const TX_TYPE_LABELS: Record<WalletTxType, string> = {
  DELIVERY_EARNING: 'Delivery Earning',
  ESCROW_RELEASE: 'Escrow Release',
  WITHDRAWAL: 'Withdrawal',
  COMMISSION: 'Commission',
  BONUS: 'Bonus',
};

function txStatusClasses(status: WalletTxStatus): string {
  if (status === 'SUCCESS') return 'bg-[var(--ok-tint)] text-[var(--ok)]';
  if (status === 'PENDING') return 'bg-[var(--warn-tint)] text-[var(--warn)]';
  return 'bg-[var(--danger-tint)] text-[var(--danger)]';
}

interface WalletPageProps {
  onRequireAuth: () => void;
}

export function WalletPage({ onRequireAuth }: WalletPageProps) {
  const session = useSession();
  const [wallet, setWallet] = useState(() => getMockCourierWallet());
  const [chartRange, setChartRange] = useState<'weekly' | 'monthly'>('weekly');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState<MockWalletTransaction | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | WalletTxType>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | WalletTxStatus>('ALL');
  const [dateFilter, setDateFilter] = useState<'ALL' | '7D' | '30D'>('ALL');
  const [visibleCount, setVisibleCount] = useState(6);

  const series = chartRange === 'weekly' ? wallet.weeklySeries : wallet.monthlySeries;
  const maxPoint = Math.max(...series.map((p) => p.amountMinor), 1);
  const periodTotal = series.reduce((sum, p) => sum + p.amountMinor, 0);
  const periodDeliveries = series.reduce((sum, p) => sum + p.deliveries, 0);

  const filteredTx = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    return wallet.transactions.filter((tx) => {
      if (typeFilter !== 'ALL' && tx.type !== typeFilter) return false;
      if (statusFilter !== 'ALL' && tx.status !== statusFilter) return false;
      if (dateFilter !== 'ALL') {
        const ageDays = (now - new Date(tx.createdAt).getTime()) / (1000 * 60 * 60 * 24);
        if (dateFilter === '7D' && ageDays > 7) return false;
        if (dateFilter === '30D' && ageDays > 30) return false;
      }
      if (q) {
        const hay = `${tx.reference} ${tx.description} ${TX_TYPE_LABELS[tx.type]}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [wallet.transactions, search, typeFilter, statusFilter, dateFilter]);

  const visibleTx = filteredTx.slice(0, visibleCount);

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

  if (!session) {
    return (
      <>
        <Seo
          title="Courier Wallet & Earnings"
          description="Sign in to view your DIGIYAC courier balance, earnings analytics, transaction history, and MoMo withdrawal preview."
          path="/wallet"
          noindex
        />
        <div className="mx-auto max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center sm:p-8">
          <h1 className="font-display text-xl font-bold text-[var(--ink)]">
            Sign in to view your courier wallet
          </h1>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">
            Sign in to access delivery earnings, escrow releases, transaction history, and simulated MoMo withdrawals.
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

  function handleWithdrawalCompleted(receipt: WithdrawResponse) {
    const newTx: MockWalletTransaction = {
      id: `tx-sim-${Date.now()}`,
      reference: receipt.reference,
      type: 'WITHDRAWAL',
      description: `${receipt.channel === 'MTN_MOMO' ? 'MTN MoMo' : 'Telecel Cash'} withdrawal (simulated)`,
      amountMinor: -receipt.amountMinor,
      currency: 'GHS',
      status: receipt.status,
      createdAt: receipt.timestamp,
      meta: {
        channel: receipt.channel === 'MTN_MOMO' ? 'MTN Mobile Money' : 'Telecel Cash',
        phone: maskPhoneNumber(receipt.phoneNumber),
      },
    };

    setWallet((prev) => ({
      ...prev,
      availableBalanceMinor:
        receipt.status === 'FAILED'
          ? prev.availableBalanceMinor
          : Math.max(0, prev.availableBalanceMinor - receipt.amountMinor),
      totalWithdrawalsMinor:
        receipt.status === 'SUCCESS'
          ? prev.totalWithdrawalsMinor + receipt.amountMinor
          : prev.totalWithdrawalsMinor,
      transactions: [newTx, ...prev.transactions],
    }));
  }

  return (
    <>
      <Seo
        title="Courier Wallet & Earnings"
        description="View your simulated DIGIYAC courier balance, weekly and monthly earnings analytics, transaction history, and MoMo withdrawal preview."
        path="/wallet"
        noindex
      />

      <div className="dash-enter space-y-6">
        {/* Top Heading */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-extrabold text-[var(--ink)] sm:text-3xl">
                Courier Wallet
              </h1>
              <span className="rounded-full border border-[var(--warn)]/40 bg-[var(--warn-tint)] px-2.5 py-0.5 text-[10px] font-extrabold text-[var(--warn)] uppercase">
                Mock Preview
              </span>
            </div>
            <p className="mt-0.5 text-sm text-[var(--ink-muted)]">
              Track delivery earnings, escrow releases, and simulated MoMo withdrawals.
            </p>
          </div>
          <Link
            to="/checkout"
            className="pressable inline-flex h-10 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--ink)] hover:bg-[var(--surface-2)]"
          >
            Preview Checkout →
          </Link>
        </div>

        {/* Hero Available Balance Card */}
        <section className="relative overflow-hidden rounded-3xl border border-[var(--brand)]/25 bg-[linear-gradient(135deg,#252248_0%,#172640_58%,#1e304a_100%)] p-6 text-white shadow-sm sm:p-8">
          <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="text-xs font-semibold text-white/75">Available Balance</div>
              <div className="font-display mt-1.5 text-4xl font-extrabold tracking-tight tabular-nums sm:text-5xl">
                {formatMinorCurrency(wallet.availableBalanceMinor, wallet.currency)}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/75">
                <span>{wallet.courierName}</span>
                <span>·</span>
                <span>Pending escrow: {formatMinorCurrency(wallet.pendingEarningsMinor)}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => setWithdrawOpen(true)}
                className="pressable inline-flex h-11 items-center justify-center rounded-full bg-[#7356ed] px-6 text-sm font-extrabold text-white shadow-sm hover:bg-[#5d43df]"
              >
                Withdraw Funds
              </button>
              <Link
                to="/runner"
                className="pressable inline-flex h-11 items-center justify-center rounded-full border border-white/25 bg-white/10 px-5 text-sm font-bold text-white hover:bg-white/15"
              >
                Courier Hub
              </Link>
            </div>
          </div>
        </section>

        {/* 4 Summary Metric Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            {
              label: 'Total Earnings',
              value: formatMinorCurrency(wallet.totalEarningsMinor),
              tone: 'text-[var(--ok)]',
              sub: 'Lifetime gross payout',
            },
            {
              label: 'Pending Earnings',
              value: formatMinorCurrency(wallet.pendingEarningsMinor),
              tone: 'text-[var(--warn)]',
              sub: 'Awaiting OTP handoff',
            },
            {
              label: 'Total Withdrawals',
              value: formatMinorCurrency(wallet.totalWithdrawalsMinor),
              tone: 'text-[var(--ink)]',
              sub: 'Simulated MoMo payouts',
            },
            {
              label: 'Completed Deliveries',
              value: String(wallet.completedDeliveries),
              tone: 'text-[var(--brand-ink)]',
              sub: 'Verified dropoffs',
            },
          ].map((card) => (
            <div
              key={card.label}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5"
            >
              <div className="text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
                {card.label}
              </div>
              <div className={`font-display mt-2 text-2xl font-extrabold tabular-nums ${card.tone}`}>
                {card.value}
              </div>
              <div className="mt-1 text-[11px] text-[var(--ink-muted)]">{card.sub}</div>
            </div>
          ))}
        </div>

        {/* Interactive Earnings Analytics Chart */}
        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
                Earnings Overview
              </h2>
              <p className="text-xs text-[var(--ink-muted)] tabular-nums">
                {formatMinorCurrency(periodTotal)} across {periodDeliveries} deliveries (
                {chartRange === 'weekly' ? 'this week' : 'last 4 weeks'})
              </p>
            </div>
            <div className="inline-flex rounded-full border border-[var(--border)] bg-[var(--bg)] p-1">
              {(['weekly', 'monthly'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setChartRange(r);
                    setHoveredIdx(null);
                  }}
                  className={`rounded-full px-3.5 py-1 text-xs font-bold capitalize transition-colors ${
                    chartRange === r
                      ? 'bg-[var(--brand)] text-white'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 flex h-52 items-end gap-3 sm:gap-5">
            {series.map((point, idx) => {
              const pct = Math.max(10, Math.round((point.amountMinor / maxPoint) * 100));
              const active = hoveredIdx === idx;
              return (
                <button
                  key={point.label}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onFocus={() => setHoveredIdx(idx)}
                  onBlur={() => setHoveredIdx(null)}
                  className="group relative flex h-full flex-1 flex-col items-center justify-end gap-2 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7356ed] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
                >
                  {active && (
                    <div className="absolute -top-2 z-10 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-[10px] font-bold text-[var(--ink)] shadow-md tabular-nums">
                      {formatMinorCurrency(point.amountMinor)} · {point.deliveries} trips
                    </div>
                  )}
                  <div className="flex w-full flex-1 items-end justify-center">
                    <div
                      style={{ height: `${pct}%` }}
                      className={`w-full max-w-[54px] rounded-t-xl transition-[height,background-color] duration-200 ${
                        active
                          ? 'bg-[var(--brand)] shadow-md'
                          : 'bg-[var(--brand)]/55 group-hover:bg-[var(--brand)]'
                      }`}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                    {point.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Transaction History */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
              Transaction History
            </h2>
            <span className="text-xs text-[var(--ink-muted)]">
              {filteredTx.length} record(s)
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:grid-cols-2 lg:grid-cols-4">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search reference or description..."
              className="h-10 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[var(--brand)]"
            />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'ALL' | WalletTxType)}
              className="h-10 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
            >
              <option value="ALL">All types</option>
              {(Object.keys(TX_TYPE_LABELS) as WalletTxType[]).map((t) => (
                <option key={t} value={t}>
                  {TX_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | WalletTxStatus)}
              className="h-10 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
            >
              <option value="ALL">All statuses</option>
              <option value="SUCCESS">Success</option>
              <option value="PENDING">Pending</option>
              <option value="FAILED">Failed</option>
            </select>
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as 'ALL' | '7D' | '30D')}
              className="h-10 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
            >
              <option value="ALL">All time</option>
              <option value="7D">Last 7 days</option>
              <option value="30D">Last 30 days</option>
            </select>
          </div>

          {visibleTx.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-10 text-center text-xs text-[var(--ink-muted)]">
              No transactions match your current filters.
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead className="border-b border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)]">
                    <tr>
                      <th className="px-4 py-3 font-bold">Reference</th>
                      <th className="px-4 py-3 font-bold">Type</th>
                      <th className="px-4 py-3 font-bold">Description</th>
                      <th className="px-4 py-3 font-bold">Date</th>
                      <th className="px-4 py-3 font-bold">Status</th>
                      <th className="px-4 py-3 text-right font-bold">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {visibleTx.map((tx) => (
                      <tr
                        key={tx.id}
                        onClick={() => setSelectedTx(tx)}
                        className="cursor-pointer text-[var(--ink)] transition-colors hover:bg-[var(--surface)]/75"
                      >
                        <td className="px-4 py-3 font-mono text-[11px] font-semibold text-[var(--brand-ink)]">
                          {tx.reference}
                        </td>
                        <td className="px-4 py-3 font-semibold">{TX_TYPE_LABELS[tx.type]}</td>
                        <td className="max-w-[260px] truncate px-4 py-3 text-[var(--ink-muted)]">
                          {tx.description}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-[var(--ink-muted)] tabular-nums">
                          {new Date(tx.createdAt).toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${txStatusClasses(
                              tx.status,
                            )}`}
                          >
                            {tx.status}
                          </span>
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-3 text-right font-extrabold tabular-nums ${
                            tx.amountMinor >= 0 ? 'text-[var(--ok)]' : 'text-[var(--ink)]'
                          }`}
                        >
                          {tx.amountMinor >= 0 ? '+' : ''}
                          {formatMinorCurrency(tx.amountMinor, tx.currency)}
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
                    onClick={() => setVisibleCount((c) => c + 6)}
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
                    Transaction Details
                  </h3>
                  <p className="font-mono text-xs text-[var(--ink-muted)]">{selectedTx.reference}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTx(null)}
                  aria-label="Close transaction details"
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
                      selectedTx.amountMinor >= 0 ? 'text-[var(--ok)]' : 'text-[var(--ink)]'
                    }`}
                  >
                    {selectedTx.amountMinor >= 0 ? '+' : ''}
                    {formatMinorCurrency(selectedTx.amountMinor, selectedTx.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--ink-muted)]">Type</span>
                  <span className="font-bold text-[var(--ink)]">{TX_TYPE_LABELS[selectedTx.type]}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--ink-muted)]">Status</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${txStatusClasses(
                      selectedTx.status,
                    )}`}
                  >
                    {selectedTx.status}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[var(--ink-muted)]">Date</span>
                  <span className="font-semibold text-[var(--ink)]">
                    {new Date(selectedTx.createdAt).toLocaleString()}
                  </span>
                </div>
                {selectedTx.meta?.channel && (
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--ink-muted)]">Channel</span>
                    <span className="font-semibold text-[var(--ink)]">{selectedTx.meta.channel}</span>
                  </div>
                )}
                {selectedTx.meta?.phone && (
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--ink-muted)]">Phone</span>
                    <span className="font-mono font-semibold text-[var(--ink)]">
                      {selectedTx.meta.phone}
                    </span>
                  </div>
                )}
                {selectedTx.meta?.route && (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[var(--ink-muted)]">Route</span>
                    <span className="text-right font-semibold text-[var(--ink)]">
                      {selectedTx.meta.route}
                    </span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="pressable mt-5 h-11 w-full rounded-full bg-[var(--brand)] text-sm font-bold text-white hover:bg-[var(--brand-hover)]"
              >
                Close
              </button>
            </div>
          </div>,
          document.body,
        )}

      <WithdrawModal
        open={withdrawOpen}
        availableBalanceMinor={wallet.availableBalanceMinor}
        onClose={() => setWithdrawOpen(false)}
        onCompleted={handleWithdrawalCompleted}
      />
    </>
  );
}
