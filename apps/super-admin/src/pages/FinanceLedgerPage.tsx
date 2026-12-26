import { useEffect, useMemo, useState } from 'react';
import {
  api,
  formatMinorCurrency,
  type AuthTokenResponse,
  type LedgerReferenceType,
  type PlatformFinanceSnapshot,
  type WalletSummaryResponse,
  type WalletTransactionResponse,
} from '@digiyac/shared';
import {
  ApiGapBanner,
  DetailModal,
  EmptyState,
  StatCard,
  StatusPill,
} from '../components/ui';

const REFERENCE_TYPES: LedgerReferenceType[] = [
  'ORDER_ESCROW_LOCK',
  'ORDER_SETTLEMENT',
  'ORDER_ESCROW_REFUND',
  'WALLET_TOPUP',
  'PAYOUT_HOLD',
  'PAYOUT_SETTLED',
  'PAYOUT_REVERSED',
];

export function FinanceLedgerPage({ session }: { session: AuthTokenResponse | null }) {
  const [currency, setCurrency] = useState('GHS');
  const [snapshot, setSnapshot] = useState<PlatformFinanceSnapshot | null>(null);
  const [myWallet, setMyWallet] = useState<WalletSummaryResponse | null>(null);
  const [transactions, setTransactions] = useState<WalletTransactionResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters & sorting
  const [search, setSearch] = useState('');
  const [directionFilter, setDirectionFilter] = useState<'ALL' | 'DEBIT' | 'CREDIT'>('ALL');
  const [refTypeFilter, setRefTypeFilter] = useState<string>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [selectedTx, setSelectedTx] = useState<WalletTransactionResponse | null>(null);

  async function loadFinance() {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const [sumRes, walletRes, txRes] = await Promise.all([
        api.wallets.systemSummary(currency),
        api.wallets.me(currency),
        api.wallets.myTransactions(currency),
      ]);
      setSnapshot(sumRes.data);
      setMyWallet(walletRes.data);
      setTransactions(txRes.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load finance ledger data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadFinance();
  }, [session?.user.id, currency]);

  const filteredTx = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...transactions]
      .filter((tx) => {
        if (directionFilter !== 'ALL' && tx.direction !== directionFilter) return false;
        if (refTypeFilter !== 'ALL' && tx.referenceType !== refTypeFilter) return false;
        if (dateFrom && new Date(tx.createdAt) < new Date(dateFrom)) return false;
        if (dateTo && new Date(tx.createdAt) > new Date(`${dateTo}T23:59:59`)) return false;
        if (q) {
          const hay = `${tx.postingId} ${tx.ledgerEntryId} ${tx.referenceId ?? ''} ${tx.description}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        return sortDir === 'desc' ? -diff : diff;
      });
  }, [transactions, search, directionFilter, refTypeFilter, dateFrom, dateTo, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredTx.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filteredTx.slice((safePage - 1) * pageSize, safePage * pageSize);

  function exportCsv() {
    if (filteredTx.length === 0) return;
    const headers = [
      'postingId',
      'ledgerEntryId',
      'direction',
      'referenceType',
      'referenceId',
      'amountMinor',
      'signedDeltaMinor',
      'currency',
      'description',
      'createdAt',
    ];
    const escape = (val: unknown) => {
      const str = String(val ?? '');
      const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
      return `"${neutralized.replaceAll('"', '""')}"`;
    };
    const rows = filteredTx.map((tx) =>
      [
        tx.postingId,
        tx.ledgerEntryId,
        tx.direction,
        tx.referenceType ?? '',
        tx.referenceId ?? '',
        tx.amountMinor,
        tx.signedDeltaMinor,
        tx.currency,
        tx.description,
        tx.createdAt,
      ]
        .map(escape)
        .join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `digiyac-ledger-${currency.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">
            Finance Ledger (Read-Only)
          </h1>
          <p className="mt-0.5 text-sm text-[var(--ink-muted)]">
            Real-time platform system balances and read-only double-entry ledger inspection.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            aria-label="Currency"
            className="h-9 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--ink)] outline-none focus:border-[var(--brand)]"
          >
            <option value="GHS">GHS</option>
          </select>
          <button
            type="button"
            disabled={loading || !session}
            onClick={() => void loadFinance()}
            className="pressable h-9 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--ink)] hover:bg-[var(--surface-2)] disabled:opacity-50"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            type="button"
            disabled={filteredTx.length === 0}
            onClick={exportCsv}
            className="pressable h-9 rounded-full bg-[#7c63f2] px-4 text-xs font-bold text-white hover:bg-[#6a4fe8] disabled:opacity-50"
          >
            Export CSV
          </button>
        </div>
      </div>

      <ApiGapBanner title="Read-only ledger & endpoint scope">
        Connected live endpoints:{' '}
        <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[11px]">
          GET /api/v1/wallets/system/summary
        </code>
        ,{' '}
        <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[11px]">
          GET /api/v1/wallets/me
        </code>
        , and{' '}
        <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[11px]">
          GET /api/v1/wallets/me/transactions
        </code>
        . A platform-wide posting history endpoint (all users&apos; transactions, gross volume,
        failed counts, and refund aggregates) is not yet available in the backend. The table below
        shows transactions for the <strong>signed-in admin wallet only</strong>.
      </ApiGapBanner>

      {!session && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--ink-muted)]">
          Sign in with an <strong className="text-[var(--ink)]">ADMIN</strong> or{' '}
          <strong className="text-[var(--ink)]">SUPER_ADMIN</strong> account to view live ledger
          balances.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-tint)] px-4 py-3 text-xs font-medium text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {/* Platform System Summary — Real vs Unavailable */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Escrow Liability Held"
          value={snapshot ? formatMinorCurrency(snapshot.escrowHeldMinor, snapshot.currency) : '—'}
          sublabel="Live system ledger account"
          tone="brand"
        />
        <StatCard
          label="Net Platform Revenue"
          value={snapshot ? formatMinorCurrency(snapshot.platformRevenueMinor, snapshot.currency) : '—'}
          sublabel="Live system revenue account"
          tone="ok"
        />
        <StatCard
          label="Gateway Clearing"
          value={snapshot ? formatMinorCurrency(snapshot.gatewayClearingMinor, snapshot.currency) : '—'}
          sublabel="Live clearing account"
        />
        <StatCard
          label="Admin Wallet Available"
          value={myWallet ? formatMinorCurrency(myWallet.availableBalanceMinor, myWallet.currency) : '—'}
          sublabel={
            myWallet
              ? `Locked: ${formatMinorCurrency(myWallet.lockedBalanceMinor, myWallet.currency)}`
              : 'Sign in required'
          }
        />
      </div>

      {/* Unavailable Metrics Row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total Volume" value="N/A" sublabel="No global ledger API" unavailable />
        <StatCard label="Gross Revenue" value="N/A" sublabel="No global ledger API" unavailable />
        <StatCard label="Total Refunds" value="N/A" sublabel="No global refund API" unavailable />
        <StatCard label="Failed Transactions" value="N/A" sublabel="No gateway log API" unavailable />
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:grid-cols-2 lg:grid-cols-5">
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search posting ID, ref, desc..."
          className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[var(--brand)]"
        />
        <select
          value={directionFilter}
          onChange={(e) => {
            setDirectionFilter(e.target.value as 'ALL' | 'DEBIT' | 'CREDIT');
            setPage(1);
          }}
          className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
        >
          <option value="ALL">All directions</option>
          <option value="CREDIT">CREDIT</option>
          <option value="DEBIT">DEBIT</option>
        </select>
        <select
          value={refTypeFilter}
          onChange={(e) => {
            setRefTypeFilter(e.target.value);
            setPage(1);
          }}
          className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
        >
          <option value="ALL">All reference types</option>
          {REFERENCE_TYPES.map((rt) => (
            <option key={rt} value={rt}>
              {rt}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => {
            setDateFrom(e.target.value);
            setPage(1);
          }}
          aria-label="Filter from date"
          className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
        />
        <div className="flex gap-2">
          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            aria-label="Filter to date"
            className="h-10 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
          />
          <button
            type="button"
            onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
            title="Toggle date sort order"
            className="pressable h-10 shrink-0 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--ink)]"
          >
            {sortDir === 'desc' ? '↓ New' : '↑ Old'}
          </button>
        </div>
      </div>

      {/* Ledger Table */}
      {filteredTx.length === 0 ? (
        <EmptyState
          title="No transactions found"
          description={
            session
              ? 'No ledger postings match your current filters for the signed-in admin wallet.'
              : 'Sign in as an ADMIN or SUPER_ADMIN to load ledger postings.'
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="border-b border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)]">
                <tr>
                  <th className="px-4 py-3 font-bold">Posting ID</th>
                  <th className="px-4 py-3 font-bold">Type</th>
                  <th className="px-4 py-3 font-bold">Direction</th>
                  <th className="px-4 py-3 font-bold">Amount</th>
                  <th className="px-4 py-3 font-bold">Description</th>
                  <th className="px-4 py-3 font-bold">Date</th>
                  <th className="px-4 py-3 text-right font-bold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {pageItems.map((tx) => (
                  <tr
                    key={tx.postingId}
                    className="text-[var(--ink)] transition-colors hover:bg-[var(--surface)]/70"
                  >
                    <td className="px-4 py-3 font-mono text-[11px] text-[var(--ink-muted)]">
                      {tx.postingId.slice(0, 8)}…
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill label={tx.referenceType ?? 'GENERAL'} tone="brand" />
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill
                        label={tx.direction}
                        tone={tx.direction === 'CREDIT' ? 'ok' : 'danger'}
                      />
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-3 font-bold tabular-nums ${
                        tx.signedDeltaMinor >= 0 ? 'text-[var(--ok)]' : 'text-[var(--danger)]'
                      }`}
                    >
                      {tx.signedDeltaMinor >= 0 ? '+' : ''}
                      {formatMinorCurrency(tx.signedDeltaMinor, tx.currency)}
                    </td>
                    <td className="max-w-[260px] truncate px-4 py-3 text-[var(--ink-muted)]">
                      {tx.description}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[var(--ink-muted)] tabular-nums">
                      {new Date(tx.createdAt).toLocaleString()}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedTx(tx)}
                        className="pressable rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-bold text-[var(--ink)] hover:bg-[var(--surface-2)]"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--ink-muted)]">
            <span>
              Showing {pageItems.length} of {filteredTx.length} posting(s)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 font-semibold text-[var(--ink)] disabled:opacity-40"
              >
                Prev
              </button>
              <span className="tabular-nums">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 font-semibold text-[var(--ink)] disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transaction Detail Modal */}
      <DetailModal
        open={Boolean(selectedTx)}
        title="Ledger Posting Details"
        subtitle={selectedTx?.postingId}
        onClose={() => setSelectedTx(null)}
      >
        {selectedTx && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill
                label={selectedTx.direction}
                tone={selectedTx.direction === 'CREDIT' ? 'ok' : 'danger'}
              />
              <StatusPill label={selectedTx.referenceType ?? 'GENERAL'} tone="brand" />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                <div className="text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                  Signed Delta
                </div>
                <div
                  className={`mt-1 font-display text-lg font-extrabold tabular-nums ${
                    selectedTx.signedDeltaMinor >= 0 ? 'text-[var(--ok)]' : 'text-[var(--danger)]'
                  }`}
                >
                  {selectedTx.signedDeltaMinor >= 0 ? '+' : ''}
                  {formatMinorCurrency(selectedTx.signedDeltaMinor, selectedTx.currency)}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                <div className="text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                  Ledger Entry ID
                </div>
                <div className="mt-1 break-all font-mono text-[11px] text-[var(--ink)]">
                  {selectedTx.ledgerEntryId}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                <div className="text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                  Reference ID
                </div>
                <div className="mt-1 break-all font-mono text-[11px] text-[var(--ink)]">
                  {selectedTx.referenceId ?? 'None'}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                <div className="text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                  Timestamp
                </div>
                <div className="mt-1 text-[var(--ink)]">
                  {new Date(selectedTx.createdAt).toLocaleString()}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
              <div className="text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                Description
              </div>
              <p className="mt-1 text-[var(--ink)]">{selectedTx.description}</p>
            </div>

            <p className="text-[11px] text-[var(--ink-muted)]">
              Ledger postings are immutable and read-only. Payment provider references (e.g.,
              Paystack) will appear once live gateway adapters are deployed.
            </p>
          </div>
        )}
      </DetailModal>
    </div>
  );
}
