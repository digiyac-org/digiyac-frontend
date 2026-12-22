import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, formatMinorCurrency, type OrderStatus, type PublicTrackingResponse } from '@digiyac/shared';
import { CampusMap } from '../components/CampusMap';
import { OrderStatusBadge } from '../components/StatusBadge';

const STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'SEARCHING_RUNNER', label: 'Finding courier' },
  { status: 'ASSIGNED', label: 'Courier assigned' },
  { status: 'ARRIVED_PICKUP', label: 'At pickup' },
  { status: 'IN_TRANSIT', label: 'On the way' },
  { status: 'DELIVERED', label: 'Delivered' },
];

export function TrackingPage() {
  const { code = '' } = useParams();
  const [tracking, setTracking] = useState<PublicTrackingResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!code) return;
      try {
        const res = await api.deliveries.track(code);
        if (!cancelled && res.data) {
          setTracking(res.data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Tracking code not found');
        }
      }
    }

    void load();
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void load();
      }
    }, 10_000);

    return () => {
      cancelled = true;
      window.clearInterval(poll);
    };
  }, [code]);

  useEffect(() => {
    if (!tracking?.waitingTimerStartedAt || tracking.deliveredAt) return;
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, [tracking?.waitingTimerStartedAt, tracking?.deliveredAt]);

  if (error) {
    return (
      <div className="mx-auto max-w-lg space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
        <h1 className="text-base font-semibold text-[var(--ink)]">Tracking code unavailable</h1>
        <p className="text-xs text-[var(--danger)]">{error}</p>
        <Link
          to="/"
          className="pressable inline-block rounded-full bg-[#7356ed] px-5 py-2.5 text-xs font-bold text-[#0b2230] hover:bg-[#5d43df]"
        >
          Back to campus map
        </Link>
      </div>
    );
  }

  if (!tracking) {
    return (
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start lg:gap-8">
        <div className="h-56 animate-pulse rounded-xl border border-[var(--border)] bg-[var(--surface)] sm:h-72 lg:col-span-7 lg:h-[480px]" />
        <div className="h-64 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)] lg:col-span-5" />
      </div>
    );
  }

  const currentIdx = STEPS.findIndex((s) => s.status === tracking.status);
  const waitingSeconds = tracking.waitingTimerStartedAt
    ? Math.max(0, Math.floor((nowMs - new Date(tracking.waitingTimerStartedAt).getTime()) / 1000))
    : null;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start lg:gap-8">
      <div className="lg:col-span-7">
        <CampusMap
          center={{ lat: tracking.dropoffLat, lng: tracking.dropoffLng }}
          pickupPin={{ lat: tracking.pickupLat, lng: tracking.pickupLng }}
          dropoffPin={{ lat: tracking.dropoffLat, lng: tracking.dropoffLng }}
          pickupLabel={tracking.pickupLabel}
          dropoffLabel={tracking.dropoffLabel}
          heightClass="h-56 sm:h-72 lg:h-[480px]"
        />
      </div>

      <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5 lg:col-span-5">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-[var(--ink-muted)]">Tracking Code</div>
            <h1 className="text-lg font-bold text-[var(--ink)]">{tracking.trackingCode}</h1>
          </div>
          <OrderStatusBadge status={tracking.status} />
        </div>

        <div className="text-xs text-[var(--ink-muted)]">
          {tracking.pickupLabel} to {tracking.dropoffLabel}
        </div>

        {waitingSeconds !== null && !tracking.deliveredAt && (
          <div className="rounded-xl border border-[var(--warn)]/30 bg-[var(--warn-tint)] px-3 py-2.5 text-xs">
            <div className="font-semibold text-[var(--warn)]">Courier is waiting at drop-off gate</div>
            <div className="mt-0.5 text-[var(--ink)] tabular-nums">
              Elapsed wait time: {Math.floor(waitingSeconds / 60)}m {String(waitingSeconds % 60).padStart(2, '0')}s
            </div>
          </div>
        )}

        <ol className="space-y-2 border-t border-[var(--border)] pt-3">
          {STEPS.map((step, idx) => {
            const done = currentIdx >= idx;
            return (
              <li key={step.status} className="flex items-center gap-2.5 text-xs">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    done ? 'bg-[#7356ed]' : 'bg-slate-200'
                  }`}
                />
                <span className={done ? 'font-semibold text-[#0b2230]' : 'text-slate-500'}>
                  {step.label}
                </span>
              </li>
            );
          })}
        </ol>

        <div className="rounded-xl bg-[#f3fbff] px-3.5 py-2.5 text-xs text-[#0b2230]">
          <span className="font-bold">OTP safety:</span> Share your 4-digit delivery OTP with the courier only after inspecting your parcel in person.
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs">
          <span className="text-[var(--ink-muted)]">
            {tracking.paymentMode === 'ESCROW' ? 'Escrow Protected Fee' : 'Pay on Delivery Fee'}
          </span>
          <span className="font-semibold text-[var(--ink)] tabular-nums">
            {formatMinorCurrency(tracking.deliveryFeeMinor, tracking.currency)}
          </span>
        </div>
      </div>
    </div>
  );
}
