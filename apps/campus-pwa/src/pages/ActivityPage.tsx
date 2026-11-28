import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatMinorCurrency, type DeliveryOrderResponse } from '@digiyac/shared';
import { OrderStatusBadge } from '../components/StatusBadge';
import { useSession } from '../hooks/useSession';

interface ActivityPageProps {
  onRequireAuth: () => void;
}

export function ActivityPage({ onRequireAuth }: ActivityPageProps) {
  const session = useSession();
  const [orders, setOrders] = useState<DeliveryOrderResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function loadOrders() {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.deliveries.myOrders();
      setOrders(res.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load deliveries');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadOrders();
  }, [session?.user.id]);

  async function handleCancel(orderId: string) {
    setBusyId(orderId);
    try {
      await api.deliveries.cancel(orderId);
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel order');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDispute(orderId: string) {
    setBusyId(orderId);
    try {
      await api.deliveries.dispute(orderId, { reason: 'Package issue reported by sender' });
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open dispute');
    } finally {
      setBusyId(null);
    }
  }

  if (!session) {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center">
        <h1 className="text-base font-semibold text-[var(--ink)]">Track your sent packages</h1>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">
          Sign in to view delivery status, shareable recipient links, and order history.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="pressable hover-brand mt-4 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-xs font-semibold text-white"
        >
          Sign in to view activity
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-base font-semibold text-[var(--ink)]">Your Deliveries</h1>
        <button
          type="button"
          onClick={() => void loadOrders()}
          className="pressable hover-surface rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs font-medium text-[var(--ink-muted)]"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-tint)] px-3 py-2 text-xs font-medium text-[var(--danger)]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-2.5">
          {[1, 2].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center">
          <p className="text-sm font-medium text-[var(--ink)]">No deliveries sent yet</p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Drop a pickup and hostel pin on the Send tab to dispatch your first package.
          </p>
          <Link
            to="/"
            className="pressable hover-brand mt-4 inline-block rounded-xl bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-white"
          >
            Send a package
          </Link>
        </div>
      ) : (
        <div className="space-y-2.5">
          {orders.map((order) => {
            const canCancel = order.status === 'AWAITING_PAYMENT' || order.status === 'SEARCHING_RUNNER';
            const canDispute = order.status === 'IN_TRANSIT' || order.status === 'ARRIVED_PICKUP';

            return (
              <div key={order.id} className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[var(--ink)]">{order.trackingCode}</div>
                    <div className="mt-0.5 text-xs text-[var(--ink-muted)]">
                      {order.pickupLabel} to {order.dropoffLabel}
                    </div>
                  </div>
                  <OrderStatusBadge status={order.status} />
                </div>

                <div className="mt-2.5 flex items-center justify-between text-xs text-[var(--ink-muted)]">
                  <span>To: {order.receiverName} · {order.packageDescription}</span>
                  <span className="font-semibold text-[var(--ink)] tabular-nums">
                    {formatMinorCurrency(order.deliveryFeeMinor, order.currency)}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--border)] pt-2.5">
                  <Link
                    to={`/d/${order.trackingCode}`}
                    className="pressable hover-surface rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)]"
                  >
                    Live tracker
                  </Link>
                  {canCancel && (
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => void handleCancel(order.id)}
                      className="pressable rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-muted)]"
                    >
                      Cancel package
                    </button>
                  )}
                  {canDispute && (
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => void handleDispute(order.id)}
                      className="pressable rounded-lg border border-[var(--danger)]/30 bg-[var(--danger-tint)] px-3 py-1.5 text-xs font-semibold text-[var(--danger)]"
                    >
                      Report issue
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
