import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  api,
  ApiError,
  formatDistanceLabel,
  formatMinorCurrency,
  formatRelativeSignal,
  type LiveCourierLocationView,
  type OrderStatus,
  type OrderTrackingUpdateEvent,
  type PublicTrackingResponse,
} from '@digiyac/shared';
import { CampusMap } from '../components/CampusMap';
import { Seo } from '../components/Seo';
import { OrderStatusBadge } from '../components/StatusBadge';
import { useSession } from '../hooks/useSession';
import { subscribeOrderTracking } from '../lib/stompTracking';

const STEPS: { status: OrderStatus; label: string; detail: string }[] = [
  { status: 'SEARCHING_RUNNER', label: 'Finding courier', detail: 'Matching a verified courier nearby' },
  { status: 'ASSIGNED', label: 'Courier assigned', detail: 'Heading to the pickup point' },
  { status: 'ARRIVED_PICKUP', label: 'At pickup', detail: 'Verifying parcel and pickup code' },
  { status: 'IN_TRANSIT', label: 'On the way', detail: 'Parcel is moving toward drop-off' },
  { status: 'DELIVERED', label: 'Delivered', detail: 'Handoff confirmed with 4-digit OTP' },
];

const ACTIVE_TRACKING_STATUSES = new Set<OrderStatus>(['ASSIGNED', 'ARRIVED_PICKUP', 'IN_TRANSIT']);
const TERMINAL_STATUSES = new Set<OrderStatus>(['DELIVERED', 'CANCELLED', 'REFUNDED', 'DISPUTED']);

function describeLeg(leg: string | null | undefined, status: OrderStatus): string {
  switch (leg) {
    case 'TO_PICKUP':
      return 'Heading to pickup';
    case 'AT_PICKUP':
      return 'At pickup point';
    case 'AT_DROPOFF':
      return 'Arrived at drop-off';
    case 'TO_DROPOFF':
      return 'On the way to drop-off';
    default:
      if (status === 'ASSIGNED') return 'Heading to pickup';
      if (status === 'ARRIVED_PICKUP') return 'At pickup point';
      return 'On the way to drop-off';
  }
}

function formatArrivalClock(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return null;
  try {
    return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return null;
  }
}

function buildCourierEtaPill(live: LiveCourierLocationView | null | undefined): string | null {
  if (!live) return null;
  if (live.leg === 'AT_DROPOFF' || live.etaMinutes <= 0) return 'Arriving';
  return `${live.etaMinutes} min`;
}

function parseTimestampMs(iso: string | null | undefined): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toLiveCourierFromEvent(
  event: OrderTrackingUpdateEvent,
  previous: LiveCourierLocationView | null | undefined,
): LiveCourierLocationView | null {
  if (
    event.lat === null ||
    event.lng === null ||
    !Number.isFinite(event.lat) ||
    !Number.isFinite(event.lng) ||
    Math.abs(event.lat) > 90 ||
    Math.abs(event.lng) > 180 ||
    TERMINAL_STATUSES.has(event.status)
  ) {
    return null;
  }
  const etaMinutes =
    event.etaMinutes !== null && Number.isFinite(event.etaMinutes)
      ? event.etaMinutes
      : event.leg === 'AT_DROPOFF'
        ? 0
        : (previous?.etaMinutes ?? 1);
  return {
    lat: event.lat,
    lng: event.lng,
    headingDegrees: event.headingDegrees,
    speedMps: event.speedMps,
    distanceRemainingMeters:
      event.distanceRemainingMeters ?? previous?.distanceRemainingMeters ?? 0,
    etaMinutes,
    estimatedArrivalAt: event.estimatedArrivalAt ?? previous?.estimatedArrivalAt ?? event.updatedAt,
    leg: event.leg ?? previous?.leg ?? 'TO_DROPOFF',
    updatedAt: event.updatedAt,
  };
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', 'true');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function TrackingPage() {
  const { code = '' } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const session = useSession();

  const routeOrderId =
    (location.state as { orderId?: string } | null)?.orderId?.trim() ?? null;

  const [tracking, setTracking] = useState<PublicTrackingResponse | null>(null);
  const [matchedOrderId, setMatchedOrderId] = useState<string | null>(routeOrderId);
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [syncWarning, setSyncWarning] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const [lookupDraft, setLookupDraft] = useState('');

  const fetchSeqRef = useRef(0);
  const terminalLatchedRef = useRef(false);
  const hasTrackingRef = useRef(false);
  hasTrackingRef.current = Boolean(tracking);
  const copyTimerRef = useRef<number | null>(null);

  const normalizedCode = useMemo(() => code.trim().toUpperCase(), [code]);

  useEffect(() => {
    fetchSeqRef.current += 1;
    terminalLatchedRef.current = false;
    setTracking(null);
    setFatalError(null);
    setSyncWarning(null);
    setNotFound(false);
    setCopied(false);
    setMatchedOrderId(routeOrderId);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  }, [normalizedCode, routeOrderId]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const loadTracking = useCallback(async () => {
    if (!normalizedCode) return;
    const seq = ++fetchSeqRef.current;
    try {
      const res = await api.deliveries.track(normalizedCode);
      if (seq !== fetchSeqRef.current || !res.data) return;
      const incoming = res.data;
      if (TERMINAL_STATUSES.has(incoming.status)) {
        terminalLatchedRef.current = true;
      }
      setTracking((prev) => {
        if (prev && TERMINAL_STATUSES.has(prev.status) && !TERMINAL_STATUSES.has(incoming.status)) {
          return prev;
        }
        if (TERMINAL_STATUSES.has(incoming.status)) {
          return { ...incoming, liveCourier: null };
        }
        const prevLive = prev?.liveCourier ?? null;
        const nextLive = incoming.liveCourier ?? null;
        if (
          prevLive &&
          nextLive &&
          parseTimestampMs(nextLive.updatedAt) < parseTimestampMs(prevLive.updatedAt)
        ) {
          return { ...incoming, liveCourier: prevLive };
        }
        return incoming;
      });
      setFatalError(null);
      setSyncWarning(null);
      setNotFound(false);
    } catch (err) {
      if (seq !== fetchSeqRef.current) return;
      const message = err instanceof Error ? err.message : 'Tracking code not found';
      if (err instanceof ApiError && err.status === 404) {
        setNotFound(true);
        setFatalError(message);
        setTracking(null);
        return;
      }
      if (hasTrackingRef.current) {
        setSyncWarning('Connection blip. Retrying live updates automatically.');
      } else {
        setFatalError(message);
      }
    }
  }, [normalizedCode]);

  const isTerminal = tracking ? TERMINAL_STATUSES.has(tracking.status) : false;

  // Poll public tracking endpoint every 5s while visible until terminal or 404
  useEffect(() => {
    if (!normalizedCode || notFound) return;
    void loadTracking();
    if (isTerminal) return;

    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible' && !terminalLatchedRef.current) {
        void loadTracking();
      }
    }, 5_000);

    const onWake = () => {
      if (document.visibilityState === 'visible' && !terminalLatchedRef.current) {
        void loadTracking();
      }
    };
    document.addEventListener('visibilitychange', onWake);
    window.addEventListener('focus', onWake);

    return () => {
      window.clearInterval(poll);
      document.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('focus', onWake);
    };
  }, [normalizedCode, isTerminal, notFound, loadTracking]);

  // If authenticated, resolve matching participant orderId to unlock sub-second STOMP live telemetry + chat link
  useEffect(() => {
    if (!session || !normalizedCode || matchedOrderId || notFound) return;
    let cancelled = false;
    Promise.allSettled([api.deliveries.myOrders(), api.deliveries.runnerActive()]).then(
      ([myRes, runnerRes]) => {
        if (cancelled) return;
        const all = [
          ...(myRes.status === 'fulfilled' ? (myRes.value.data ?? []) : []),
          ...(runnerRes.status === 'fulfilled' ? (runnerRes.value.data ?? []) : []),
        ];
        const found = all.find((o) => o.trackingCode.toUpperCase() === normalizedCode);
        if (found) {
          setMatchedOrderId(found.id);
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [session?.user.id, normalizedCode, matchedOrderId, notFound]);

  // Live STOMP subscription for authenticated participants
  useEffect(() => {
    if (!session || !matchedOrderId || isTerminal || notFound) return;
    return subscribeOrderTracking(matchedOrderId, (event) => {
      fetchSeqRef.current += 1;
      if (TERMINAL_STATUSES.has(event.status)) {
        terminalLatchedRef.current = true;
      }
      setSyncWarning(null);
      setTracking((prev) => {
        if (!prev) return prev;
        if (TERMINAL_STATUSES.has(prev.status) && !TERMINAL_STATUSES.has(event.status)) {
          return prev;
        }
        const nextLive = toLiveCourierFromEvent(event, prev.liveCourier);
        if (
          prev.liveCourier &&
          nextLive &&
          parseTimestampMs(nextLive.updatedAt) < parseTimestampMs(prev.liveCourier.updatedAt)
        ) {
          return { ...prev, status: event.status };
        }
        return {
          ...prev,
          status: event.status,
          liveCourier: nextLive,
        };
      });
      if (event.lat === null || event.lng === null || TERMINAL_STATUSES.has(event.status)) {
        void loadTracking();
      }
    });
  }, [session?.user.id, matchedOrderId, isTerminal, notFound, loadTracking]);

  // 1-second clock for waiting timer and signal freshness display
  useEffect(() => {
    if (!tracking || isTerminal) return;
    if (!tracking.waitingTimerStartedAt && !tracking.liveCourier) return;
    const tick = window.setInterval(() => setNowMs(Date.now()), 1_000);
    return () => window.clearInterval(tick);
  }, [tracking?.waitingTimerStartedAt, Boolean(tracking?.liveCourier), isTerminal]);

  const liveCourier = useMemo(() => {
    if (!tracking || !ACTIVE_TRACKING_STATUSES.has(tracking.status)) return null;
    return tracking.liveCourier ?? null;
  }, [tracking]);

  const pickupPin = useMemo(
    () => (tracking ? { lat: tracking.pickupLat, lng: tracking.pickupLng } : undefined),
    [tracking?.pickupLat, tracking?.pickupLng],
  );
  const dropoffPin = useMemo(
    () => (tracking ? { lat: tracking.dropoffLat, lng: tracking.dropoffLng } : undefined),
    [tracking?.dropoffLat, tracking?.dropoffLng],
  );
  const courierPin = useMemo(
    () => (liveCourier ? { lat: liveCourier.lat, lng: liveCourier.lng } : null),
    [liveCourier?.lat, liveCourier?.lng],
  );
  const mapCenter = useMemo(
    () =>
      courierPin ??
      dropoffPin ?? {
        lat: 4.9091148,
        lng: -1.7564459,
      },
    [courierPin, dropoffPin],
  );

  const shareUrl = useMemo(() => {
    const shareCode = tracking?.trackingCode || normalizedCode;
    if (typeof window === 'undefined') return `/d/${encodeURIComponent(shareCode)}`;
    return `${window.location.origin}/d/${encodeURIComponent(shareCode)}`;
  }, [tracking?.trackingCode, normalizedCode]);

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  async function handleCopyLink() {
    const ok = await copyTextSafe(shareUrl);
    if (!ok) return;
    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      copyTimerRef.current = null;
    }, 2_200);
  }

  async function handleNativeShare() {
    if (!tracking || !canNativeShare) return;
    try {
      await navigator.share({
        title: `Track DIGIYAC parcel ${tracking.trackingCode}`,
        text: `Follow this parcel from ${tracking.pickupLabel} to ${tracking.dropoffLabel}`,
        url: shareUrl,
      });
    } catch {
      // User dismissed share sheet
    }
  }

  function handleLookupSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = lookupDraft.trim().toUpperCase();
    if (!cleaned) return;
    navigate(`/d/${encodeURIComponent(cleaned)}`);
    setLookupDraft('');
  }

  if (fatalError && !tracking) {
    return (
      <>
        <Seo
          title="Tracking unavailable"
          description="Check your DIGIYAC tracking code to view live delivery progress."
          noindex
        />
        <div className="mx-auto max-w-lg space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
          <div className="space-y-1.5">
            <h1 className="font-display text-xl font-extrabold text-[var(--ink)]">
              Tracking code unavailable
            </h1>
            <p className="text-sm text-[var(--danger)]">{fatalError}</p>
            <p className="text-xs text-[var(--ink-muted)]">
              Double-check the 10-character code from your sender (for example, DGY-7K4M2P).
            </p>
          </div>

          <form onSubmit={handleLookupSubmit} className="flex flex-col gap-2.5 sm:flex-row">
            <input
              value={lookupDraft}
              onChange={(e) => setLookupDraft(e.target.value)}
              placeholder="Enter code (DGY-XXXXXX)"
              aria-label="Enter tracking code"
              className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm font-medium text-[var(--ink)] uppercase outline-none placeholder:normal-case placeholder:text-[var(--ink-muted)] focus:border-[#7356ed]"
            />
            <button
              type="submit"
              className="pressable min-h-11 rounded-full bg-[#7356ed] px-5 text-xs font-bold text-white hover:bg-[#5d43df]"
            >
              Track parcel
            </button>
          </form>

          <div className="pt-1">
            <Link
              to="/"
              className="text-xs font-semibold text-[var(--brand-ink)] underline underline-offset-4"
            >
              Back to home
            </Link>
          </div>
        </div>
      </>
    );
  }

  if (!tracking) {
    return (
      <>
        <Seo
          title={normalizedCode ? `Track ${normalizedCode}` : 'Live Parcel Tracking'}
          description="Live DIGIYAC delivery map with real-time courier location and dynamic ETA."
          noindex
        />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start lg:gap-8">
          <div className="h-[340px] animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)] sm:h-[440px] lg:col-span-7 lg:h-[580px]" />
          <div className="h-[420px] animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)] lg:col-span-5" />
        </div>
      </>
    );
  }

  const courierEtaPill = buildCourierEtaPill(liveCourier);
  const arrivalClock = formatArrivalClock(liveCourier?.estimatedArrivalAt);
  const signalElapsedSec = liveCourier
    ? Math.max(0, Math.floor((nowMs - Date.parse(liveCourier.updatedAt)) / 1000))
    : null;
  const isSignalStale = signalElapsedSec !== null && signalElapsedSec > 45;

  const currentIdx = STEPS.findIndex((s) => s.status === tracking.status);
  const waitingSeconds =
    tracking.waitingTimerStartedAt && !tracking.deliveredAt
      ? Math.max(0, Math.floor((nowMs - new Date(tracking.waitingTimerStartedAt).getTime()) / 1000))
      : null;

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `Track this DIGIYAC parcel (${tracking.trackingCode}) from ${tracking.pickupLabel} to ${tracking.dropoffLabel}: ${shareUrl}`,
  )}`;

  return (
    <>
      <Seo
        title={`Track ${tracking.trackingCode}`}
        description={`Live DIGIYAC delivery status and ETA from ${tracking.pickupLabel} to ${tracking.dropoffLabel}.`}
        noindex
      />

      <div className="dash-enter grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start lg:gap-7">
        {/* Commanding Live Map */}
        <div className="relative lg:col-span-7">
          <CampusMap
            center={mapCenter}
            pickupPin={pickupPin}
            dropoffPin={dropoffPin}
            courierPin={courierPin}
            courierHeading={liveCourier?.headingDegrees ?? null}
            courierEtaLabel={courierEtaPill}
            pickupLabel={tracking.pickupLabel}
            dropoffLabel={tracking.dropoffLabel}
            heightClass="h-[340px] sm:h-[440px] lg:h-[580px]"
          />

          {liveCourier && (
            <div className="pointer-events-none absolute top-3.5 left-3.5 z-10 inline-flex max-w-[calc(100%-5rem)] items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)]/95 px-3.5 py-1.5 text-xs font-bold text-[var(--ink)] shadow-sm backdrop-blur-sm">
              <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                {!isSignalStale && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--ok)] opacity-75 motion-reduce:animate-none" />
                )}
                <span
                  className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                    isSignalStale ? 'bg-[var(--warn)]' : 'bg-[var(--ok)]'
                  }`}
                />
              </span>
              <span className="truncate tabular-nums">
                {liveCourier.leg === 'AT_DROPOFF' || liveCourier.etaMinutes <= 0
                  ? 'Courier arriving now'
                  : `${liveCourier.etaMinutes} min · ${formatDistanceLabel(liveCourier.distanceRemainingMeters)}`}
              </span>
            </div>
          )}
        </div>

        {/* Live Status, ETA, Progress & Share Panel */}
        <section
          aria-label="Delivery details and live progress"
          className="space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 lg:col-span-5"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-extrabold tracking-[-0.03em] text-[var(--ink)] tabular-nums">
                {tracking.trackingCode}
              </h1>
              <p className="mt-1 text-sm font-medium text-[var(--ink-muted)]">
                {tracking.pickupLabel} to {tracking.dropoffLabel}
              </p>
            </div>
            <OrderStatusBadge status={tracking.status} />
          </div>

          {syncWarning && (
            <div
              role="status"
              className="rounded-xl border border-[var(--warn)]/30 bg-[var(--warn-tint)] px-3.5 py-2 text-xs font-medium text-[var(--warn)]"
            >
              {syncWarning}
            </div>
          )}

          {/* Live ETA Banner */}
          {liveCourier ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[var(--brand-ink)]">
                    {describeLeg(liveCourier.leg, tracking.status)}
                  </div>
                  <div className="font-display mt-0.5 text-2xl font-extrabold text-[var(--ink)] tabular-nums">
                    {liveCourier.leg === 'AT_DROPOFF' || liveCourier.etaMinutes <= 0
                      ? 'Arriving now'
                      : `${liveCourier.etaMinutes} min`}
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="text-sm font-bold text-[var(--ink)]">
                    {formatDistanceLabel(liveCourier.distanceRemainingMeters)}
                  </div>
                  {arrivalClock && liveCourier.etaMinutes > 0 && (
                    <div className="text-xs text-[var(--ink-muted)]">Est. {arrivalClock}</div>
                  )}
                </div>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-2 text-[11px] text-[var(--ink-muted)]">
                <span className={isSignalStale ? 'font-semibold text-[var(--warn)]' : ''}>
                  {isSignalStale
                    ? 'Signal paused briefly, waiting for next GPS ping'
                    : formatRelativeSignal(liveCourier.updatedAt, nowMs)}
                </span>
                <span className="font-semibold text-[var(--ok)]">Live GPS</span>
              </div>
            </div>
          ) : ACTIVE_TRACKING_STATUSES.has(tracking.status) ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-xs text-[var(--ink-muted)]">
              <span className="font-semibold text-[var(--ink)]">
                {describeLeg(null, tracking.status)}.
              </span>{' '}
              Live courier pin appears automatically as soon as GPS telemetry arrives.
            </div>
          ) : null}

          {/* Waiting Timer at Drop-off */}
          {waitingSeconds !== null && (
            <div className="rounded-xl border border-[var(--warn)]/30 bg-[var(--warn-tint)] px-4 py-3 text-xs">
              <div className="font-bold text-[var(--warn)]">Courier is waiting at drop-off</div>
              <div className="mt-0.5 font-semibold text-[var(--ink)] tabular-nums">
                Elapsed wait time: {Math.floor(waitingSeconds / 60)}m{' '}
                {String(waitingSeconds % 60).padStart(2, '0')}s
              </div>
            </div>
          )}

          {/* One-Tap Recipient Share Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="pressable inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-full bg-[#7356ed] px-4 text-xs font-bold text-white hover:bg-[#5d43df]"
            >
              <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path
                  d="M10 2.5a7.5 7.5 0 0 0-6.48 11.27L2.5 17.5l3.87-1A7.5 7.5 0 1 0 10 2.5Z"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
                <path
                  d="M7.6 7.5c.2-.4.45-.4.65-.4h.45c.15 0 .35.06.45.32l.55 1.3c.1.22.05.4-.08.55l-.35.42c-.1.12-.12.25-.04.4.35.62.95 1.2 1.65 1.54.16.08.3.06.42-.06l.45-.48c.14-.15.32-.18.52-.1l1.28.56c.24.1.32.28.32.46 0 .45-.25 1.04-.75 1.24-.48.2-1.15.22-1.95-.08-1.45-.54-2.85-1.9-3.42-3.3-.32-.8-.3-1.46-.1-1.97Z"
                  fill="currentColor"
                />
              </svg>
              <span>Share on WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="pressable inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-2)]"
            >
              <span>{copied ? 'Copied link' : 'Copy link'}</span>
            </button>

            {canNativeShare && (
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                aria-label="Share tracking link"
                className="pressable inline-flex min-h-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] px-3.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-2)]"
              >
                Share
              </button>
            )}
          </div>
          <span className="sr-only" aria-live="polite">
            {copied ? 'Tracking link copied to clipboard' : ''}
          </span>

          {/* Vertical Status Stepper */}
          {tracking.status === 'CANCELLED' ||
          tracking.status === 'REFUNDED' ||
          tracking.status === 'DISPUTED' ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-xs text-[var(--ink-muted)]">
              {tracking.status === 'DISPUTED'
                ? 'This delivery is under review by DIGIYAC support. Live location sharing has ended.'
                : 'This delivery was closed before handoff. Live location sharing is not active.'}
            </div>
          ) : (
            <ol className="space-y-3 border-t border-[var(--border)] pt-4">
              {STEPS.map((step, idx) => {
                const isDone =
                  currentIdx > idx || (tracking.status === 'DELIVERED' && idx === STEPS.length - 1);
                const isCurrent = currentIdx === idx && tracking.status !== 'DELIVERED';
                const srStatus = isDone ? 'Completed' : isCurrent ? 'Current step' : 'Upcoming';
                return (
                  <li
                    key={step.status}
                    aria-current={isCurrent ? 'step' : undefined}
                    className="flex items-start gap-3"
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                        isDone
                          ? 'bg-[#7356ed] text-white'
                          : isCurrent
                            ? 'border-2 border-[#7356ed] bg-[var(--brand-tint)] text-[var(--brand-ink)]'
                            : 'border border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {isDone ? (
                        <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                          <path
                            d="M2.5 6.2L4.8 8.5L9.5 3.5"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      ) : isCurrent ? (
                        <span className="h-2 w-2 rounded-full bg-[#7356ed]" />
                      ) : null}
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`text-xs ${
                          isDone || isCurrent
                            ? 'font-bold text-[var(--ink)]'
                            : 'font-medium text-[var(--ink-muted)]'
                        }`}
                      >
                        {step.label}
                        <span className="sr-only"> ({srStatus})</span>
                      </div>
                      {isCurrent && (
                        <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">{step.detail}</div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}

          {/* OTP Handoff Safety */}
          <div className="rounded-xl bg-[var(--brand-tint)] px-4 py-3 text-xs text-[var(--ink)]">
            <span className="font-bold text-[var(--brand-ink)]">OTP safety:</span> Share the 4-digit
            delivery OTP with the courier only after inspecting your parcel in person.
          </div>

          {/* Fee Summary & Participant Chat Link */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4 text-xs">
            <div>
              <div className="text-[var(--ink-muted)]">
                {tracking.paymentMode === 'ESCROW' ? 'Escrow protected fee' : 'Pay on delivery fee'}
              </div>
              <div className="mt-0.5 text-sm font-extrabold text-[var(--ink)] tabular-nums">
                {formatMinorCurrency(tracking.deliveryFeeMinor, tracking.currency)}
              </div>
            </div>

            {session && matchedOrderId && !isTerminal && (
              <Link
                to={`/orders/${matchedOrderId}/chat`}
                className="pressable inline-flex min-h-9 items-center rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 text-xs font-bold text-[var(--ink)] hover:bg-[var(--surface-2)]"
              >
                Chat with courier
              </Link>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
