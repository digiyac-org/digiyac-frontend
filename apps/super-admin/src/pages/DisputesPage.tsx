import { useMemo, useState, type FormEvent } from 'react';
import {
  api,
  formatMinorCurrency,
  type AuthTokenResponse,
  type DeliveryOrderResponse,
  type OrderStatus,
} from '@digiyac/shared';
import {
  ApiGapBanner,
  ConfirmDialog,
  DetailModal,
  EmptyState,
  StatCard,
  StatusPill,
} from '../components/ui';

function statusTone(status: OrderStatus): 'default' | 'ok' | 'warn' | 'danger' | 'brand' {
  switch (status) {
    case 'DELIVERED':
      return 'ok';
    case 'DISPUTED':
      return 'danger';
    case 'CANCELLED':
    case 'REFUNDED':
      return 'default';
    case 'AWAITING_PAYMENT':
    case 'SEARCHING_RUNNER':
      return 'warn';
    default:
      return 'brand';
  }
}

export function DisputesPage({ session }: { session: AuthTokenResponse | null }) {
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Orders inspected/loaded during this session (real records fetched from backend only)
  const [orders, setOrders] = useState<DeliveryOrderResponse[]>([]);

  // Filters & search over loaded records
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  // Detail modal & action states
  const [selectedOrder, setSelectedOrder] = useState<DeliveryOrderResponse | null>(null);
  const [disputeReason, setDisputeReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [confirmState, setConfirmState] = useState<{
    kind: 'dispute' | 'cancel' | 'confirm-escrow';
    order: DeliveryOrderResponse;
  } | null>(null);

  async function handleLookup(e: FormEvent) {
    e.preventDefault();
    const trimmed = lookupQuery.trim();
    if (!trimmed) return;
    setLookupBusy(true);
    setError(null);
    setNotice(null);

    try {
      if (trimmed.toUpperCase().startsWith('DGY-')) {
        const res = await api.deliveries.track(trimmed);
        if (res.data) {
          setNotice(
            `Found public tracking ${res.data.trackingCode} (${res.data.status}, ${formatMinorCurrency(
              res.data.deliveryFeeMinor,
              res.data.currency,
            )}). To inspect or manage this order, search by its Order UUID.`,
          );
        }
      } else {
        const res = await api.deliveries.getById(trimmed);
        if (res.data) {
          const fetched = res.data;
          setOrders((prev) => [fetched, ...prev.filter((o) => o.id !== fetched.id)]);
          setSelectedOrder(fetched);
          setNotice(`Loaded order ${fetched.trackingCode}.`);
          setLookupQuery('');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to look up order.');
    } finally {
      setLookupBusy(false);
    }
  }

  async function executeConfirmedAction() {
    if (!confirmState) return;
    setActionBusy(true);
    setError(null);
    setNotice(null);
    try {
      const { kind, order } = confirmState;
      let res;
      if (kind === 'dispute') {
        res = await api.deliveries.dispute(order.id, { reason: disputeReason.trim() });
      } else if (kind === 'cancel') {
        res = await api.deliveries.cancel(order.id);
      } else {
        res = await api.deliveries.confirmEscrow(order.id);
      }
      if (res.data) {
        const updated = res.data;
        setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
        setSelectedOrder(updated);
        setDisputeReason('');
        setNotice(
          kind === 'dispute'
            ? `Dispute opened on order ${updated.trackingCode}.`
            : kind === 'cancel'
              ? `Order ${updated.trackingCode} has been cancelled.`
              : `Escrow confirmed on order ${updated.trackingCode}.`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setActionBusy(false);
      setConfirmState(null);
    }
  }

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (dateFrom && new Date(o.createdAt) < new Date(dateFrom)) return false;
      if (dateTo && new Date(o.createdAt) > new Date(`${dateTo}T23:59:59`)) return false;
      if (q) {
        const hay = `${o.id} ${o.trackingCode} ${o.receiverName} ${o.pickupLabel} ${o.dropoffLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, search, statusFilter, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filteredOrders.slice((safePage - 1) * pageSize, safePage * pageSize);

  const sessionDisputedCount = orders.filter((o) => o.status === 'DISPUTED').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[var(--ink)]">
            Dispute Management
          </h1>
          <p className="mt-0.5 text-sm text-[var(--ink-muted)]">
            Look up delivery orders by UUID, inspect dispute status, and run supported admin actions.
          </p>
        </div>
      </div>

      <ApiGapBanner title="Backend API availability notice">
        There is currently <strong>no bulk dispute listing endpoint</strong> (e.g.,{' '}
        <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[11px]">
          GET /api/v1/admin/disputes
        </code>
        ), no dispute categories, assigned administrator field, internal notes, evidence uploads,
        or resolve/refund endpoints in the backend. Supported live actions are:{' '}
        <strong>Order lookup by UUID</strong>, <strong>public tracking by DGY code</strong>,{' '}
        <strong>Open dispute</strong>, <strong>Cancel order</strong>, and{' '}
        <strong>Confirm escrow</strong>.
      </ApiGapBanner>

      {/* Overview Stats — honest values only */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard
          label="Total Disputes"
          value="N/A"
          sublabel="Requires list API"
          unavailable
        />
        <StatCard
          label="Open (Session)"
          value={String(sessionDisputedCount)}
          sublabel="From loaded orders"
          tone={sessionDisputedCount > 0 ? 'danger' : 'default'}
        />
        <StatCard
          label="Investigating"
          value="N/A"
          sublabel="Requires status API"
          unavailable
        />
        <StatCard
          label="Resolved"
          value="N/A"
          sublabel="Requires resolve API"
          unavailable
        />
        <StatCard
          label="Rejected"
          value="N/A"
          sublabel="Requires resolve API"
          unavailable
        />
        <StatCard
          label="Refund Requests"
          value="N/A"
          sublabel="Requires refund API"
          unavailable
        />
      </div>

      {!session && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--ink-muted)]">
          Sign in with an <strong className="text-[var(--ink)]">ADMIN</strong> or{' '}
          <strong className="text-[var(--ink)]">SUPER_ADMIN</strong> account to inspect orders by
          UUID and run dispute actions.
        </div>
      )}

      {/* Lookup Bar */}
      <form
        onSubmit={handleLookup}
        className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:items-end"
      >
        <div className="min-w-0 flex-1">
          <label
            htmlFor="dispute-lookup-input"
            className="mb-1.5 block text-xs font-bold text-[var(--ink)]"
          >
            Load order by UUID (or check public tracking DGY-...)
          </label>
          <input
            id="dispute-lookup-input"
            required
            value={lookupQuery}
            onChange={(e) => setLookupQuery(e.target.value)}
            placeholder="Paste order UUID or DGY-123456"
            className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[var(--brand)]"
          />
        </div>
        <button
          type="submit"
          disabled={lookupBusy || !lookupQuery.trim()}
          className="pressable h-10 shrink-0 rounded-xl bg-[#7c63f2] px-5 text-xs font-bold text-white hover:bg-[#6a4fe8] disabled:opacity-50"
        >
          {lookupBusy ? 'Looking up...' : 'Load order'}
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-tint)] px-4 py-3 text-xs font-medium text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-[var(--ok)]/30 bg-[var(--ok-tint)] px-4 py-3 text-xs font-medium text-[var(--ok)]"
        >
          {notice}
        </div>
      )}

      {/* Search & Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:grid-cols-2 lg:grid-cols-4">
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search loaded ID, code, receiver..."
          className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[var(--brand)]"
        />
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
        >
          <option value="ALL">All statuses</option>
          <option value="DISPUTED">DISPUTED</option>
          <option value="AWAITING_PAYMENT">AWAITING_PAYMENT</option>
          <option value="SEARCHING_RUNNER">SEARCHING_RUNNER</option>
          <option value="ASSIGNED">ASSIGNED</option>
          <option value="ARRIVED_PICKUP">ARRIVED_PICKUP</option>
          <option value="IN_TRANSIT">IN_TRANSIT</option>
          <option value="DELIVERED">DELIVERED</option>
          <option value="CANCELLED">CANCELLED</option>
          <option value="REFUNDED">REFUNDED</option>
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
        <input
          type="date"
          value={dateTo}
          onChange={(e) => {
            setDateTo(e.target.value);
            setPage(1);
          }}
          aria-label="Filter to date"
          className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
        />
      </div>

      {/* Table */}
      {filteredOrders.length === 0 ? (
        <EmptyState
          title="No orders loaded yet"
          description="Use the lookup bar above to load a delivery order by UUID. Once a backend bulk disputes listing endpoint is added, all platform disputes will appear here automatically."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)]">
                <tr>
                  <th className="px-4 py-3 font-bold">Order ID</th>
                  <th className="px-4 py-3 font-bold">Tracking Ref</th>
                  <th className="px-4 py-3 font-bold">Recipient</th>
                  <th className="px-4 py-3 font-bold">Route</th>
                  <th className="px-4 py-3 font-bold">Amount</th>
                  <th className="px-4 py-3 font-bold">Date</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 text-right font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {pageItems.map((order) => (
                  <tr
                    key={order.id}
                    className="text-[var(--ink)] transition-colors hover:bg-[var(--surface)]/70"
                  >
                    <td className="px-4 py-3 font-mono text-[11px] text-[var(--ink-muted)]">
                      {order.id.slice(0, 8)}…
                    </td>
                    <td className="px-4 py-3 font-bold">{order.trackingCode}</td>
                    <td className="px-4 py-3">{order.receiverName}</td>
                    <td className="max-w-[200px] truncate px-4 py-3 text-[var(--ink-muted)]">
                      {order.pickupLabel} → {order.dropoffLabel}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums">
                      {formatMinorCurrency(order.deliveryFeeMinor, order.currency)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[var(--ink-muted)] tabular-nums">
                      {new Date(order.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill label={order.status} tone={statusTone(order.status)} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(order)}
                        className="pressable rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-bold text-[var(--ink)] hover:bg-[var(--surface-2)]"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--ink-muted)]">
            <span>
              Showing {pageItems.length} of {filteredOrders.length} loaded order(s)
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

      {/* Detail Modal */}
      <DetailModal
        open={Boolean(selectedOrder)}
        title={selectedOrder ? `Order ${selectedOrder.trackingCode}` : ''}
        subtitle={selectedOrder?.id}
        onClose={() => setSelectedOrder(null)}
      >
        {selectedOrder && (
          <div className="space-y-5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill label={selectedOrder.status} tone={statusTone(selectedOrder.status)} />
              <StatusPill label={selectedOrder.paymentMode} tone="brand" />
              <span className="text-[var(--ink-muted)]">
                Created {new Date(selectedOrder.createdAt).toLocaleString()}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                <div className="text-[11px] font-bold text-[var(--ink-muted)] uppercase">Route</div>
                <div className="mt-1 font-semibold text-[var(--ink)]">
                  {selectedOrder.pickupLabel} → {selectedOrder.dropoffLabel}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                <div className="text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                  Delivery Fee
                </div>
                <div className="mt-1 font-display text-lg font-extrabold text-[var(--ink)] tabular-nums">
                  {formatMinorCurrency(selectedOrder.deliveryFeeMinor, selectedOrder.currency)}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                <div className="text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                  Recipient
                </div>
                <div className="mt-1 font-semibold text-[var(--ink)]">
                  {selectedOrder.receiverName}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                <div className="text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                  Package
                </div>
                <div className="mt-1 text-[var(--ink)]">{selectedOrder.packageDescription}</div>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5 text-[var(--ink-muted)]">
              <strong className="text-[var(--ink)]">Missing backend data:</strong> Assigned admin,
              internal investigation notes, dispute category, evidence attachments, and status
              history timeline are not yet returned by the backend API.
            </div>

            {session && (
              <div className="space-y-3 border-t border-[var(--border)] pt-4">
                <h3 className="text-xs font-extrabold tracking-wide text-[var(--ink)] uppercase">
                  Supported Admin Actions
                </h3>

                {selectedOrder.status !== 'DISPUTED' &&
                  selectedOrder.status !== 'CANCELLED' &&
                  selectedOrder.status !== 'REFUNDED' && (
                    <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                      <label
                        htmlFor="open-dispute-reason"
                        className="block font-bold text-[var(--ink)]"
                      >
                        Open dispute (POST /api/v1/deliveries/&#123;id&#125;/dispute)
                      </label>
                      <input
                        id="open-dispute-reason"
                        value={disputeReason}
                        onChange={(e) => setDisputeReason(e.target.value)}
                        placeholder="Enter verified dispute reason..."
                        className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                      />
                      <button
                        type="button"
                        disabled={!disputeReason.trim() || actionBusy}
                        onClick={() =>
                          setConfirmState({ kind: 'dispute', order: selectedOrder })
                        }
                        className="pressable rounded-lg bg-[var(--danger)] px-3.5 py-1.5 text-[11px] font-bold text-[#101b33] disabled:opacity-50"
                      >
                        Open dispute
                      </button>
                    </div>
                  )}

                <div className="flex flex-wrap gap-2">
                  {selectedOrder.status === 'AWAITING_PAYMENT' && (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() =>
                        setConfirmState({ kind: 'confirm-escrow', order: selectedOrder })
                      }
                      className="pressable rounded-xl bg-[#7c63f2] px-4 py-2 font-bold text-white hover:bg-[#6a4fe8] disabled:opacity-50"
                    >
                      Confirm Escrow Payment
                    </button>
                  )}

                  {selectedOrder.status !== 'CANCELLED' &&
                    selectedOrder.status !== 'DELIVERED' &&
                    selectedOrder.status !== 'REFUNDED' && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => setConfirmState({ kind: 'cancel', order: selectedOrder })}
                        className="pressable rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-tint)] px-4 py-2 font-bold text-[var(--danger)] disabled:opacity-50"
                      >
                        Cancel Order
                      </button>
                    )}
                </div>
              </div>
            )}
          </div>
        )}
      </DetailModal>

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={
          confirmState?.kind === 'dispute'
            ? 'Open dispute on this order?'
            : confirmState?.kind === 'cancel'
              ? 'Cancel this delivery order?'
              : 'Confirm escrow payment?'
        }
        description={
          confirmState?.kind === 'dispute'
            ? `This calls POST /api/v1/deliveries/${confirmState.order.id}/dispute with reason: "${disputeReason.trim()}".`
            : confirmState?.kind === 'cancel'
              ? `This will cancel order ${confirmState.order.trackingCode}. Verify eligibility before proceeding.`
              : `This confirms escrow payment on order ${confirmState?.order.trackingCode} and moves it to runner search.`
        }
        tone={confirmState?.kind === 'confirm-escrow' ? 'brand' : 'danger'}
        confirmLabel={
          confirmState?.kind === 'dispute'
            ? 'Open dispute'
            : confirmState?.kind === 'cancel'
              ? 'Cancel order'
              : 'Confirm escrow'
        }
        busy={actionBusy}
        onConfirm={() => void executeConfirmedAction()}
        onClose={() => setConfirmState(null)}
      />
    </div>
  );
}
