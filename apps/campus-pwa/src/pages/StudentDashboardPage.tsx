import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  api,
  CAMPUS_LANDMARKS,
  distanceMeters,
  estimateDeliveryFeeMinor,
  formatDistanceLabel,
  formatMinorCurrency,
  type DeliveryOrderResponse,
  type LiveCourierLocationView,
  type OrderStatus,
  type PaymentMode,
  type WalletSummaryResponse,
} from '@digiyac/shared';
import { CampusMap } from '../components/CampusMap';
import { InterCityCorridorSection } from '../components/InterCityCorridorSection';
import { LocationSearchInput, type SelectedLocation } from '../components/LocationSearchInput';
import { OrderStatusBadge } from '../components/StatusBadge';
import { useSession } from '../hooks/useSession';
import { subscribeUserTrackingQueue } from '../lib/stompTracking';

const ACTIVE_STATUSES = new Set<OrderStatus>([
  'AWAITING_PAYMENT',
  'SEARCHING_RUNNER',
  'ASSIGNED',
  'ARRIVED_PICKUP',
  'IN_TRANSIT',
]);

const TERMINAL_STATUSES = new Set<OrderStatus>([
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
  'DISPUTED',
]);

const PROGRESS_STAGES: { label: string; statuses: OrderStatus[] }[] = [
  { label: 'Placed', statuses: ['AWAITING_PAYMENT', 'SEARCHING_RUNNER'] },
  { label: 'Matched', statuses: ['ASSIGNED'] },
  { label: 'At pickup', statuses: ['ARRIVED_PICKUP'] },
  { label: 'On the way', statuses: ['IN_TRANSIT'] },
  { label: 'Delivered', statuses: ['DELIVERED'] },
];

const QUICK_ERRANDS = [
  {
    label: 'Docs',
    title: 'Documents & keys',
    subtitle: 'Send contracts, envelopes, or keys across town.',
    presetDescription: 'Envelope or important documents',
    paymentMode: 'ESCROW' as PaymentMode,
  },
  {
    label: 'Parcel',
    title: 'Small box or parcel',
    subtitle: 'Hand off clothes, gifts, or sealed packages safely.',
    presetDescription: 'Small sealed box or package',
    paymentMode: 'ESCROW' as PaymentMode,
  },
  {
    label: 'Food',
    title: 'Food & groceries',
    subtitle: 'Deliver warm meals or grocery bags across Takoradi.',
    presetDescription: 'Meal or grocery bag',
    paymentMode: 'PAY_ON_DELIVERY' as PaymentMode,
  },
  {
    label: 'Tech',
    title: 'Electronics & gear',
    subtitle: 'Send phones, laptops, or accessories with OTP protection.',
    presetDescription: 'Phone, laptop, or accessories',
    paymentMode: 'ESCROW' as PaymentMode,
  },
];

interface SavedPlaces {
  hostelId: string;
  facultyId: string;
}

type HistoryFilter = 'all' | 'active' | 'delivered';

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getStageIndex(status: OrderStatus): number {
  const idx = PROGRESS_STAGES.findIndex((stage) => stage.statuses.includes(status));
  return idx >= 0 ? idx : 0;
}

function matchLandmarkId(label: string, fallbackId: string): string {
  const normalized = label.trim().toLowerCase();
  const match = CAMPUS_LANDMARKS.find((lm) => lm.name.toLowerCase() === normalized);
  return match ? match.id : fallbackId;
}

function loadSavedPlaces(userId?: string): SavedPlaces {
  const fallback: SavedPlaces = {
    hostelId: CAMPUS_LANDMARKS[2].id,
    facultyId: CAMPUS_LANDMARKS[1].id,
  };
  if (!userId) return fallback;
  try {
    const raw = window.localStorage.getItem(`digiyac.savedPlaces.v1.${userId}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SavedPlaces>;
    return {
      hostelId:
        parsed.hostelId && CAMPUS_LANDMARKS.some((l) => l.id === parsed.hostelId)
          ? parsed.hostelId
          : fallback.hostelId,
      facultyId:
        parsed.facultyId && CAMPUS_LANDMARKS.some((l) => l.id === parsed.facultyId)
          ? parsed.facultyId
          : fallback.facultyId,
    };
  } catch {
    return fallback;
  }
}

export function StudentDashboardPage() {
  const session = useSession();
  const navigate = useNavigate();

  const [orders, setOrders] = useState<DeliveryOrderResponse[]>([]);
  const [wallet, setWallet] = useState<WalletSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dispatchMode, setDispatchMode] = useState<'send' | 'receive'>('send');
  const [savedPlaces, setSavedPlaces] = useState<SavedPlaces>(() => loadSavedPlaces(session?.user.id));
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [swapCount, setSwapCount] = useState(0);

  const [pickup, setPickup] = useState<SelectedLocation>({
    id: CAMPUS_LANDMARKS[1].id,
    name: CAMPUS_LANDMARKS[1].name,
    coords: CAMPUS_LANDMARKS[1].coords,
  });
  const [dropoff, setDropoff] = useState<SelectedLocation>({
    id: CAMPUS_LANDMARKS[2].id,
    name: CAMPUS_LANDMARKS[2].name,
    coords: CAMPUS_LANDMARKS[2].coords,
  });
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('ESCROW');

  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [primaryLiveEta, setPrimaryLiveEta] = useState<LiveCourierLocationView | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const etaPollSeqRef = useRef(0);

  const savedHostel = CAMPUS_LANDMARKS.find((l) => l.id === savedPlaces.hostelId) ?? CAMPUS_LANDMARKS[2];
  const savedFaculty = CAMPUS_LANDMARKS.find((l) => l.id === savedPlaces.facultyId) ?? CAMPUS_LANDMARKS[1];

  const meters = Math.round(distanceMeters(pickup.coords, dropoff.coords));
  const walkMinutes = Math.max(2, Math.round(meters / 75));
  const feeMinor = estimateDeliveryFeeMinor(pickup.coords, dropoff.coords);

  useEffect(() => {
    setSavedPlaces(loadSavedPlaces(session?.user.id));
  }, [session?.user.id]);

  async function loadDashboard(silent = false) {
    if (!session) return;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const [ordersResult, walletResult] = await Promise.allSettled([
        api.deliveries.myOrders(),
        api.wallets.me('GHS'),
      ]);

      if (ordersResult.status === 'fulfilled') {
        setOrders(ordersResult.value.data ?? []);
      } else if (!silent) {
        setError(
          ordersResult.reason instanceof Error
            ? ordersResult.reason.message
            : 'Unable to load your recent deliveries',
        );
      }

      if (walletResult.status === 'fulfilled') {
        setWallet(walletResult.value.data);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    void loadDashboard();
  }, [session?.user.id]);

  const hasLiveActiveOrder = orders.some(
    (order) =>
      order.status === 'AWAITING_PAYMENT' ||
      order.status === 'SEARCHING_RUNNER' ||
      order.status === 'ASSIGNED' ||
      order.status === 'ARRIVED_PICKUP' ||
      order.status === 'IN_TRANSIT',
  );

  useEffect(() => {
    if (!session || !hasLiveActiveOrder) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadDashboard(true);
      }
    }, 4_000);
    const onFocus = () => {
      if (document.visibilityState === 'visible') {
        void loadDashboard(true);
      }
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [session?.user.id, hasLiveActiveOrder]);

  function handleSwapPins() {
    setSwapCount((c) => c + 1);
    setPickup(dropoff);
    setDropoff(pickup);
  }

  function handleSaveCurrentPlaces() {
    if (!session) return;
    const pickupLandmarkId = pickup.id ?? savedPlaces.hostelId;
    const dropoffLandmarkId = dropoff.id ?? savedPlaces.facultyId;
    const next: SavedPlaces =
      dispatchMode === 'send'
        ? { hostelId: pickupLandmarkId, facultyId: dropoffLandmarkId }
        : { hostelId: dropoffLandmarkId, facultyId: pickupLandmarkId };
    setSavedPlaces(next);
    try {
      window.localStorage.setItem(`digiyac.savedPlaces.v1.${session.user.id}`, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 1800);
  }

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = searchQuery.trim().toUpperCase();
    if (cleaned.startsWith('DGY-')) {
      navigate(`/d/${encodeURIComponent(cleaned)}`);
    }
  }

  async function handleCopyTrackingLink(code: string) {
    const url = `${window.location.origin}/d/${code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      // Clipboard API unavailable
    }
  }

  const firstName = session?.user.fullName.trim().split(' ')[0] || 'there';
  const greeting = getTimeGreeting();
  const isCourierRole =
    session?.user.role === 'RUNNER' || session?.user.role === 'ADMIN' || session?.user.role === 'SUPER_ADMIN';

  const activeOrders = useMemo(
    () => orders.filter((order) => ACTIVE_STATUSES.has(order.status)),
    [orders],
  );

  const recentRecipients = useMemo(() => {
    const seen = new Set<string>();
    const list: { name: string; dropoffLabel: string; paymentMode: PaymentMode }[] = [];
    for (const order of orders) {
      const key = `${order.receiverName.toLowerCase()}|${order.dropoffLabel.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({
        name: order.receiverName,
        dropoffLabel: order.dropoffLabel,
        paymentMode: order.paymentMode,
      });
      if (list.length >= 4) break;
    }
    return list;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (historyFilter === 'active' && !ACTIVE_STATUSES.has(order.status)) return false;
      if (historyFilter === 'delivered' && order.status !== 'DELIVERED') return false;
      if (!q) return true;
      return (
        order.trackingCode.toLowerCase().includes(q) ||
        order.receiverName.toLowerCase().includes(q) ||
        order.pickupLabel.toLowerCase().includes(q) ||
        order.dropoffLabel.toLowerCase().includes(q) ||
        order.packageDescription.toLowerCase().includes(q)
      );
    });
  }, [orders, historyFilter, searchQuery]);

  const primaryActive = activeOrders[0] ?? null;

  const isPrimaryLiveTrackable = Boolean(
    primaryActive &&
      (primaryActive.status === 'ASSIGNED' ||
        primaryActive.status === 'ARRIVED_PICKUP' ||
        primaryActive.status === 'IN_TRANSIT'),
  );

  // Sync live ETA for the primary active delivery via REST + real-time STOMP user tracking queue
  useEffect(() => {
    if (!session || !primaryActive || !isPrimaryLiveTrackable) {
      setPrimaryLiveEta(null);
      return;
    }
    let cancelled = false;
    const activeCode = primaryActive.trackingCode;
    const activeId = primaryActive.id;

    async function loadLiveEta() {
      const seq = ++etaPollSeqRef.current;
      try {
        const res = await api.deliveries.track(activeCode);
        if (cancelled || seq !== etaPollSeqRef.current) return;
        const incoming = res.data?.liveCourier ?? null;
        if (!incoming) {
          setPrimaryLiveEta(null);
          return;
        }
        setPrimaryLiveEta((prev) => {
          if (prev && Date.parse(incoming.updatedAt) < Date.parse(prev.updatedAt)) {
            return prev;
          }
          return incoming;
        });
      } catch {
        // Keep last known ETA on transient polling blip
      }
    }

    void loadLiveEta();
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadLiveEta();
      }
    }, 6_000);

    const freshnessTick = window.setInterval(() => setNowMs(Date.now()), 15_000);

    const unsubscribe = subscribeUserTrackingQueue((event) => {
      if (event.orderId !== activeId) return;
      etaPollSeqRef.current += 1;
      if (TERMINAL_STATUSES.has(event.status)) {
        setPrimaryLiveEta(null);
        void loadDashboard(true);
        return;
      }
      if (
        event.lat !== null &&
        event.lng !== null &&
        Number.isFinite(event.lat) &&
        Number.isFinite(event.lng)
      ) {
        setPrimaryLiveEta((prev) => {
          if (prev && Date.parse(event.updatedAt) < Date.parse(prev.updatedAt)) {
            return prev;
          }
          const etaMinutes =
            event.etaMinutes !== null && Number.isFinite(event.etaMinutes)
              ? event.etaMinutes
              : event.leg === 'AT_DROPOFF'
                ? 0
                : (prev?.etaMinutes ?? 1);
          return {
            lat: event.lat as number,
            lng: event.lng as number,
            headingDegrees: event.headingDegrees,
            speedMps: event.speedMps,
            distanceRemainingMeters:
              event.distanceRemainingMeters ?? prev?.distanceRemainingMeters ?? 0,
            etaMinutes,
            estimatedArrivalAt: event.estimatedArrivalAt ?? prev?.estimatedArrivalAt ?? event.updatedAt,
            leg: event.leg ?? prev?.leg ?? 'TO_DROPOFF',
            updatedAt: event.updatedAt,
          };
        });
      } else {
        setPrimaryLiveEta(null);
        void loadDashboard(true);
      }
    });

    return () => {
      cancelled = true;
      window.clearInterval(poll);
      window.clearInterval(freshnessTick);
      unsubscribe();
    };
  }, [session?.user.id, primaryActive?.id, primaryActive?.trackingCode, isPrimaryLiveTrackable]);

  const primaryEtaFresh =
    primaryLiveEta !== null &&
    Number.isFinite(Date.parse(primaryLiveEta.updatedAt)) &&
    nowMs - Date.parse(primaryLiveEta.updatedAt) <= 90_000;
  const primaryEtaStale =
    primaryEtaFresh &&
    primaryLiveEta !== null &&
    nowMs - Date.parse(primaryLiveEta.updatedAt) > 45_000;

  return (
    <div className="dash-enter space-y-10">
      {/* Calm Consumer Header */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-[-0.03em] text-[#0b2230] sm:text-3xl">
            {greeting}, {firstName}
          </h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            Ghana · {orders.length} {orders.length === 1 ? 'delivery' : 'deliveries'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {wallet && (
            <div className="inline-flex h-10 items-center gap-2.5 rounded-full bg-[#2b2046] px-4 text-xs text-white">
              <span className="h-2 w-2 rounded-full bg-[#7356ed]" aria-hidden="true" />
              <span className="font-medium text-violet-100">Wallet</span>
              <span className="font-extrabold text-white tabular-nums">
                {formatMinorCurrency(wallet.availableBalanceMinor, wallet.currency)}
              </span>
            </div>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadDashboard()}
            aria-label="Refresh deliveries"
            className="pressable inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-[#0b2230] hover:bg-slate-50 disabled:opacity-50"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
              className={loading ? 'animate-spin' : ''}
            >
              <path
                d="M13.5 8a5.5 5.5 0 1 1-1.35-3.6M13.5 2.75v2.75h-2.75"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-[var(--danger-tint)] px-4 py-3 text-xs font-medium text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {/* Context-Aware Deep-Slate Active Delivery Hero */}
      {primaryActive && (
        <section
          aria-label="Active delivery tracker"
          className="rounded-2xl bg-[#2b2046] p-5 text-white sm:p-6"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-display text-base font-extrabold text-white tabular-nums">
                  {primaryActive.trackingCode}
                </span>
                <OrderStatusBadge status={primaryActive.status} />
                {primaryEtaFresh && primaryLiveEta && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-white tabular-nums">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${primaryEtaStale ? 'bg-amber-300' : 'bg-emerald-400'}`}
                      aria-hidden="true"
                    />
                    {primaryLiveEta.leg === 'AT_DROPOFF' || primaryLiveEta.etaMinutes <= 0
                      ? 'Arriving now'
                      : `${primaryLiveEta.etaMinutes} min · ${formatDistanceLabel(primaryLiveEta.distanceRemainingMeters)}`}
                  </span>
                )}
                {activeOrders.length > 1 && (
                  <Link
                    to="/orders"
                    className="text-xs font-semibold text-violet-200 underline underline-offset-4"
                  >
                    +{activeOrders.length - 1} more active
                  </Link>
                )}
              </div>
              <div className="truncate text-sm font-semibold text-white">
                {primaryActive.pickupLabel} to {primaryActive.dropoffLabel}
              </div>
              <div className="text-xs text-violet-100 tabular-nums">
                Recipient: {primaryActive.receiverName} ·{' '}
                {formatMinorCurrency(primaryActive.deliveryFeeMinor, primaryActive.currency)}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/d/${primaryActive.trackingCode}`}
                state={{ orderId: primaryActive.id }}
                className="pressable inline-flex min-h-10 items-center rounded-full bg-[#7356ed] px-5 text-xs font-bold text-white hover:bg-[#5d43df]"
              >
                Track live
              </Link>
              <Link
                to={`/orders/${primaryActive.id}/chat`}
                className="pressable inline-flex min-h-10 items-center rounded-full bg-[#7356ed] px-4 text-xs font-bold text-white hover:bg-[#5d43df]"
              >
                Chat with courier
              </Link>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `Track my DIGIYAC parcel (${primaryActive.trackingCode}): ${window.location.origin}/d/${encodeURIComponent(primaryActive.trackingCode)}`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="pressable inline-flex min-h-10 items-center rounded-full border border-white/25 px-4 text-xs font-semibold text-white hover:bg-white/10"
              >
                Share on WhatsApp
              </a>
              <button
                type="button"
                onClick={() => void handleCopyTrackingLink(primaryActive.trackingCode)}
                className="pressable inline-flex min-h-10 items-center rounded-full border border-white/25 px-4 text-xs font-semibold text-white hover:bg-white/10"
              >
                {copiedCode === primaryActive.trackingCode ? 'Copied link' : 'Copy link'}
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-5 gap-2">
            {PROGRESS_STAGES.map((stage, idx) => {
              const activeIdx = getStageIndex(primaryActive.status);
              const reached = idx <= activeIdx;
              return (
                <div key={stage.label} className="space-y-1.5">
                  <div className={`h-1.5 rounded-full ${reached ? 'bg-[#7356ed]' : 'bg-white/15'}`} />
                  <div
                    className={`truncate text-[11px] font-semibold ${
                      reached ? 'text-white' : 'text-violet-100/75'
                    }`}
                  >
                    {stage.label}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Map-First Full-Stage Hero with Floating Apple-Maps-Style Dispatch Sheet */}
      <section aria-label="Live dispatch map" className="relative flex flex-col gap-4 lg:block">
        {/* Floating Dispatch Sheet (stacks cleanly above map on mobile, floats over left edge on desktop) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:absolute lg:top-4 lg:bottom-4 lg:left-4 lg:z-20 lg:flex lg:w-[388px] lg:flex-col lg:justify-between lg:border-0 lg:bg-white/95 lg:shadow-[0_14px_40px_-14px_rgba(11,34,48,0.22)] lg:backdrop-blur-md">
          <div className="space-y-4">
            {/* Send / Receive Segmented Switch */}
            <div
              role="group"
              aria-label="Dispatch direction"
              className="grid grid-cols-2 rounded-xl bg-slate-100/90 p-1"
            >
              <button
                type="button"
                aria-pressed={dispatchMode === 'send'}
                onClick={() => setDispatchMode('send')}
                className={`pressable min-h-9 rounded-lg text-xs font-bold ${
                  dispatchMode === 'send' ? 'bg-white text-[#0b2230]' : 'text-slate-600 hover:text-[#0b2230]'
                }`}
              >
                Send package
              </button>
              <button
                type="button"
                aria-pressed={dispatchMode === 'receive'}
                onClick={() => setDispatchMode('receive')}
                className={`pressable min-h-9 rounded-lg text-xs font-bold ${
                  dispatchMode === 'receive' ? 'bg-white text-[#0b2230]' : 'text-slate-600 hover:text-[#0b2230]'
                }`}
              >
                Request pickup
              </button>
            </div>

            {/* Unified Route Well with Live Search, GPS & Floating Swap */}
            <div className="relative rounded-xl bg-[#f8f7fc] p-1">
              <LocationSearchInput
                label={dispatchMode === 'send' ? 'Pickup location' : 'Friend pickup location'}
                eyebrow={dispatchMode === 'send' ? 'From' : 'Friend pickup'}
                value={pickup}
                onChange={setPickup}
                markerShape="circle"
                variant="well"
                rightPaddingClass="pr-12"
              />

              <div className="mx-3 border-t border-slate-200/80" />

              <LocationSearchInput
                label={dispatchMode === 'send' ? 'Drop-off location' : 'Your drop-off location'}
                eyebrow={dispatchMode === 'send' ? 'To' : 'Deliver to you'}
                value={dropoff}
                onChange={setDropoff}
                markerShape="square"
                variant="well"
                rightPaddingClass="pr-12"
              />

              <button
                type="button"
                onClick={handleSwapPins}
                aria-label="Swap pickup and drop-off"
                className="pressable absolute top-1/2 right-2.5 z-20 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-[#0b2230] hover:border-[#7356ed]"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                  style={{
                    transform: `rotate(${swapCount * 180}deg)`,
                    transition: 'transform 200ms var(--ease-out)',
                  }}
                >
                  <path
                    d="M5 3v10M5 13l-2.5-2.5M5 13l2.5-2.5M11 13V3M11 3L8.5 5.5M11 3l2.5 2.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>

            {/* Compact Saved Places Row */}
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  title={savedHostel.name}
                  onClick={() => {
                    const loc = { id: savedHostel.id, name: savedHostel.name, coords: savedHostel.coords };
                    if (dispatchMode === 'send') setPickup(loc);
                    else setDropoff(loc);
                  }}
                  className="pressable inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 font-semibold text-[#0b2230] hover:bg-[#eeeaff]"
                >
                  <span>Home</span>
                  <span className="max-w-[96px] truncate text-slate-600">{savedHostel.name}</span>
                </button>
                <button
                  type="button"
                  title={savedFaculty.name}
                  onClick={() => {
                    const loc = { id: savedFaculty.id, name: savedFaculty.name, coords: savedFaculty.coords };
                    if (dispatchMode === 'send') setDropoff(loc);
                    else setPickup(loc);
                  }}
                  className="pressable inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 font-semibold text-[#0b2230] hover:bg-[#eeeaff]"
                >
                  <span>Work</span>
                  <span className="max-w-[96px] truncate text-slate-600">{savedFaculty.name}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={handleSaveCurrentPlaces}
                className="shrink-0 font-semibold text-[#4c35c8] hover:underline"
              >
                {savedFeedback ? 'Saved' : 'Save'}
              </button>
            </div>
          </div>

          {/* Bottom Fare, Payment Toggle & Primary CTA */}
          <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <div className="font-display text-2xl font-extrabold tracking-[-0.025em] text-[#0b2230] tabular-nums">
                  {formatMinorCurrency(feeMinor, 'GHS')}
                </div>
                <div className="text-xs font-medium text-slate-600 tabular-nums">
                  ~{walkMinutes} min walk · {meters}m
                </div>
              </div>

              <div className="flex items-center gap-3 text-xs" role="group" aria-label="Payment mode">
                <button
                  type="button"
                  onClick={() => setPaymentMode('ESCROW')}
                  aria-pressed={paymentMode === 'ESCROW'}
                  className={`pressable py-0.5 ${
                    paymentMode === 'ESCROW'
                      ? 'font-bold text-[#0b2230] underline decoration-[#7356ed] decoration-2 underline-offset-6'
                      : 'font-medium text-slate-600 hover:text-[#0b2230]'
                  }`}
                >
                  Escrow OTP
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMode('PAY_ON_DELIVERY')}
                  aria-pressed={paymentMode === 'PAY_ON_DELIVERY'}
                  className={`pressable py-0.5 ${
                    paymentMode === 'PAY_ON_DELIVERY'
                      ? 'font-bold text-[#0b2230] underline decoration-[#7356ed] decoration-2 underline-offset-6'
                      : 'font-medium text-slate-600 hover:text-[#0b2230]'
                  }`}
                >
                  Cash
                </button>
              </div>
            </div>

            <Link
              to="/send"
              state={{
                pickupId: pickup.id,
                pickupLabel: pickup.name,
                pickupCoords: pickup.coords,
                dropoffId: dropoff.id,
                dropoffLabel: dropoff.name,
                dropoffCoords: dropoff.coords,
                paymentMode,
              }}
              className="pressable inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#7356ed] px-6 text-sm font-bold text-white hover:bg-[#5d43df]"
            >
              <span>{dispatchMode === 'send' ? 'Continue to dispatch' : 'Request courier pickup'}</span>
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M3.5 8h9M9 4.5L12.5 8 9 11.5"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>

            <div className="chip-scroll flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {QUICK_ERRANDS.map((errand) => (
                <Link
                  key={errand.label}
                  to="/send"
                  state={{
                    pickupId: pickup.id,
                    pickupLabel: pickup.name,
                    pickupCoords: pickup.coords,
                    dropoffId: dropoff.id,
                    dropoffLabel: dropoff.name,
                    dropoffCoords: dropoff.coords,
                    paymentMode: errand.paymentMode,
                    presetDescription: errand.presetDescription,
                  }}
                  className="pressable shrink-0 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-[#0b2230] hover:bg-[#eeeaff]"
                >
                  {errand.label}
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Full-Width Commanding Campus Map */}
        <div className="relative">
          <CampusMap
            center={pickup.coords}
            pickupPin={pickup.coords}
            dropoffPin={dropoff.coords}
            pickupLabel={pickup.name}
            dropoffLabel={dropoff.name}
            landmarks={CAMPUS_LANDMARKS}
            heightClass="h-80 sm:h-[420px] lg:h-[560px]"
            layerToggleClassName="bottom-3 left-3 lg:left-auto lg:right-3 lg:bottom-9"
            recenterClassName="bottom-9 right-3 lg:right-3 lg:bottom-[84px]"
          />
          <div className="pointer-events-none absolute top-4 left-4 z-10 rounded-full border border-slate-200/90 bg-white/95 px-4 py-1.5 text-xs font-bold text-[#0b2230] tabular-nums backdrop-blur-sm lg:right-14 lg:left-auto">
            {pickup.name} to {dropoff.name} · ~{walkMinutes} min
          </div>
        </div>
      </section>

      {/* Frequent Recipients Row */}
      {recentRecipients.length > 0 && (
        <section aria-label="Frequent recipients" className="space-y-3">
          <h2 className="font-display text-base font-extrabold text-[#0b2230]">Send to a friend again</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {recentRecipients.map((recipient) => (
              <Link
                key={`${recipient.name}-${recipient.dropoffLabel}`}
                to="/send"
                state={{
                  pickupId: pickup.id,
                  dropoffId: matchLandmarkId(recipient.dropoffLabel, CAMPUS_LANDMARKS[2].id),
                  paymentMode: recipient.paymentMode,
                  receiverName: recipient.name,
                }}
                className="pressable flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 hover:border-[#7356ed] hover:bg-[#f4f1ff]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#eeeaff] text-xs font-extrabold text-[#0b2230]"
                  >
                    {recipient.name.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-[#0b2230]">{recipient.name}</div>
                    <div className="truncate text-xs text-slate-600">{recipient.dropoffLabel}</div>
                  </div>
                </div>
                <span className="shrink-0 text-xs font-bold text-[#4c35c8]">Send</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Delivery History Ledger or High-Craft Quick-Start Row */}
      <section className="space-y-5 border-t border-slate-100 pt-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-4">
            <h2 className="font-display text-lg font-extrabold text-[#0b2230]">
              {orders.length === 0 ? 'Quick-start deliveries' : 'Delivery history'}
            </h2>
            {orders.length > 0 && (
              <div role="group" aria-label="Filter deliveries" className="inline-flex rounded-xl bg-slate-100 p-1">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'active', label: 'In progress' },
                    { id: 'delivered', label: 'Delivered' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={historyFilter === tab.id}
                    onClick={() => setHistoryFilter(tab.id)}
                    className={`pressable rounded-lg px-3 py-1 text-xs font-bold ${
                      historyFilter === tab.id
                        ? 'bg-white text-[#0b2230]'
                        : 'text-slate-600 hover:text-[#0b2230]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="flex h-10 items-center rounded-full border border-slate-200 bg-white pr-1.5 pl-4 focus-within:border-[#7356ed]"
          >
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={orders.length === 0 ? 'Track code (DGY-XXXXXX)' : 'Search friend or DGY-XXXXXX'}
              aria-label="Search history or enter tracking code"
              className="w-48 bg-transparent text-xs font-medium text-[#0b2230] outline-none placeholder:text-slate-500 sm:w-56"
            />
            {searchQuery.trim().toUpperCase().startsWith('DGY-') && (
              <button
                type="submit"
                className="pressable rounded-full bg-[#7356ed] px-3 py-1 text-xs font-bold text-white"
              >
                Track
              </button>
            )}
          </form>
        </div>

        {loading && orders.length === 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-28 animate-pulse rounded-2xl bg-slate-100" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {QUICK_ERRANDS.slice(0, 3).map((item, idx) => (
              <Link
                key={item.label}
                to="/send"
                state={{
                  pickupId: pickup.id,
                  dropoffId: dropoff.id,
                  paymentMode: item.paymentMode,
                  presetDescription: item.presetDescription,
                }}
                className="pressable group flex flex-col justify-between gap-4 rounded-2xl bg-[#f8f7fc] p-5 hover:bg-[#eeeaff]"
              >
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-[#4c35c8] tabular-nums">0{idx + 1}</div>
                  <div className="font-display text-base font-bold text-[#0b2230]">{item.title}</div>
                  <p className="text-xs leading-relaxed text-slate-600">{item.subtitle}</p>
                </div>
                <span className="text-xs font-bold text-[#0b2230] underline decoration-slate-300 underline-offset-4 group-hover:decoration-[#0b2230]">
                  Start dispatch
                </span>
              </Link>
            ))}
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#f8f7fc] p-6">
            <div>
              <div className="text-sm font-bold text-[#0b2230]">No matching deliveries</div>
              <p className="mt-1 text-xs text-slate-600">Try another filter or clear your search query.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setHistoryFilter('all');
                setSearchQuery('');
              }}
              className="pressable inline-flex min-h-10 items-center rounded-full bg-white px-4 text-xs font-semibold text-[#0b2230] hover:bg-slate-50"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {filteredOrders.slice(0, 6).map((order) => (
              <div
                key={order.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#0b2230] tabular-nums">{order.trackingCode}</span>
                    <OrderStatusBadge status={order.status} />
                    <span className="text-xs font-bold text-[#0b2230] tabular-nums">
                      {formatMinorCurrency(order.deliveryFeeMinor, order.currency)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#0b2230]">
                    <span className="inline-flex items-center gap-1.5">
                      <span aria-hidden="true" className="h-2 w-2 rounded-full border-2 border-[#0b2230]" />
                      {order.pickupLabel}
                    </span>
                    <span className="text-slate-500">to</span>
                    <span className="inline-flex items-center gap-1.5">
                      <span aria-hidden="true" className="h-2 w-2 border-2 border-[#7356ed]" />
                      {order.dropoffLabel}
                    </span>
                  </div>
                  <div className="truncate text-xs text-slate-600">
                    To {order.receiverName} · {order.packageDescription}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Link
                    to={`/d/${order.trackingCode}`}
                    state={{ orderId: order.id }}
                    className="pressable inline-flex min-h-9 items-center rounded-full border border-slate-200 px-3.5 text-xs font-semibold text-[#0b2230] hover:bg-slate-50"
                  >
                    Track
                  </Link>
                  <Link
                    to="/send"
                    state={{
                      pickupId: matchLandmarkId(order.pickupLabel, CAMPUS_LANDMARKS[1].id),
                      dropoffId: matchLandmarkId(order.dropoffLabel, CAMPUS_LANDMARKS[2].id),
                      paymentMode: order.paymentMode,
                      presetDescription: order.packageDescription,
                      receiverName: order.receiverName,
                    }}
                    className="pressable inline-flex min-h-9 items-center rounded-full bg-[#eeeaff] px-3.5 text-xs font-bold text-[#4c35c8] hover:bg-[#7356ed] hover:text-white"
                  >
                    Send again
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <InterCityCorridorSection onBooked={() => void loadDashboard(true)} />

      {/* Quiet Role-Aware Strip */}
      <section className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6 text-xs text-slate-600">
        <span>
          {isCourierRole
            ? 'Your courier workspace is active for local and metro trips.'
            : 'Delivering across Ghana? Keep 80% of every delivery fee.'}
        </span>
        <Link
          to="/runner"
          className="font-bold text-[#0b2230] underline decoration-slate-300 underline-offset-4 hover:decoration-[#0b2230]"
        >
          {isCourierRole ? 'Open Courier Workspace' : 'Apply as courier'}
        </Link>
      </section>
    </div>
  );
}
