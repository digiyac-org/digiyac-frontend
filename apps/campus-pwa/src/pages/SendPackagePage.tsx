import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  api,
  BASE_DELIVERY_FEE_MINOR,
  CAMPUS_LANDMARKS,
  DEFAULT_UNIVERSITY_ID,
  GHANA_POPULAR_PLACES,
  distanceMeters,
  estimateDeliveryFeeMinor,
  formatMinorCurrency,
  type Coordinates,
  type DeliveryOrderResponse,
  type OrderCreatedResponse,
  type PaymentMode,
} from '@digiyac/shared';
import { CampusMap } from '../components/CampusMap';
import { LocationSearchInput } from '../components/LocationSearchInput';
import { ParcelPhotoPicker, type SelectedParcelPhoto } from '../components/ParcelPhotoPicker';
import { ProhibitedItemsAttestation } from '../components/ProhibitedItemsAttestation';
import { useSession } from '../hooks/useSession';

interface SendPackagePageProps {
  onRequireAuth: () => void;
}

interface RoutePrefillState {
  pickupId?: string;
  pickupLabel?: string;
  pickupCoords?: Coordinates;
  dropoffId?: string;
  dropoffLabel?: string;
  dropoffCoords?: Coordinates;
  paymentMode?: PaymentMode;
  presetDescription?: string;
  receiverName?: string;
  receiverPhone?: string;
}

const PACKAGE_PRESETS = [
  'Documents',
  'Small parcel',
  'Food & groceries',
  'Electronics',
];

const ALL_CURATED_PLACES = [...GHANA_POPULAR_PLACES, ...CAMPUS_LANDMARKS];

function formatRouteDistance(meters: number): string {
  if (meters < 1000) {
    const walkMinutes = Math.max(2, Math.round(meters / 75));
    return `${meters}m · ~${walkMinutes} min walk`;
  }
  const km = (meters / 1000).toFixed(1);
  const rideMinutes = Math.max(5, Math.round(meters / 350));
  if (rideMinutes >= 60) {
    const hrs = Math.floor(rideMinutes / 60);
    const rem = rideMinutes % 60;
    return `${km} km · ~${hrs}h ${rem}m`;
  }
  return `${km} km · ~${rideMinutes} min ride`;
}

export function SendPackagePage({ onRequireAuth }: SendPackagePageProps) {
  const session = useSession();
  const location = useLocation();
  const prefill = (location.state as RoutePrefillState | null) ?? null;
  const initialPickup =
    ALL_CURATED_PLACES.find((l) => l.id === prefill?.pickupId) ?? GHANA_POPULAR_PLACES[0];
  const initialDropoff =
    ALL_CURATED_PLACES.find((l) => l.id === prefill?.dropoffId) ?? GHANA_POPULAR_PLACES[1];

  const [activePinMode, setActivePinMode] = useState<'pickup' | 'dropoff'>('dropoff');
  const [pickupPin, setPickupPin] = useState<Coordinates>(prefill?.pickupCoords ?? initialPickup.coords);
  const [dropoffPin, setDropoffPin] = useState<Coordinates>(prefill?.dropoffCoords ?? initialDropoff.coords);
  const [pickupLabel, setPickupLabel] = useState(prefill?.pickupLabel ?? initialPickup.name);
  const [dropoffLabel, setDropoffLabel] = useState(prefill?.dropoffLabel ?? initialDropoff.name);
  const [mapFocus, setMapFocus] = useState<{ coords: Coordinates; seq: number } | null>(null);
  const [resolvingPins, setResolvingPins] = useState<{ pickup: boolean; dropoff: boolean }>({
    pickup: false,
    dropoff: false,
  });
  const [gpsBusy, setGpsBusy] = useState(false);
  const reverseSeqRef = useRef({ pickup: 0, dropoff: 0 });
  const reverseAbortRef = useRef<{ pickup: AbortController | null; dropoff: AbortController | null }>({
    pickup: null,
    dropoff: null,
  });
  const gpsSeqRef = useRef(0);
  const mountedRef = useRef(true);
  const [receiverName, setReceiverName] = useState(prefill?.receiverName ?? '');
  const [receiverPhone, setReceiverPhone] = useState(prefill?.receiverPhone ?? '');
  const [packageDescription, setPackageDescription] = useState(prefill?.presetDescription ?? '');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(prefill?.paymentMode ?? 'ESCROW');
  const [prohibitedItemsConfirmed, setProhibitedItemsConfirmed] = useState(false);
  const [attestationError, setAttestationError] = useState<string | null>(null);
  const [parcelPhoto, setParcelPhoto] = useState<SelectedParcelPhoto | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<OrderCreatedResponse | null>(null);
  const [liveOrder, setLiveOrder] = useState<DeliveryOrderResponse | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [orderActionBusy, setOrderActionBusy] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const pollSeqRef = useRef(0);

  const liveOrderId = liveOrder?.id ?? null;
  const liveOrderStatus = liveOrder?.status ?? null;

  useEffect(() => {
    if (!session) {
      pollSeqRef.current += 1;
      setCreatedOrder(null);
      setLiveOrder(null);
      setElapsedSec(0);
    }
  }, [session]);

  useEffect(() => {
    if (!liveOrderId || (liveOrderStatus !== 'AWAITING_PAYMENT' && liveOrderStatus !== 'SEARCHING_RUNNER')) {
      return;
    }

    let cancelled = false;
    const poll = async () => {
      const seq = ++pollSeqRef.current;
      try {
        const res = await api.deliveries.getById(liveOrderId);
        if (!cancelled && seq === pollSeqRef.current && res.data) {
          setLiveOrder(res.data);
        }
      } catch {
        // ignore transient polling errors
      }
    };

    const interval = window.setInterval(() => {
      void poll();
    }, 3_000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [liveOrderId, liveOrderStatus]);

  useEffect(() => {
    if (liveOrderStatus !== 'SEARCHING_RUNNER') {
      setElapsedSec(0);
      return;
    }

    setElapsedSec(0);
    const interval = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1_000);

    return () => {
      window.clearInterval(interval);
    };
  }, [liveOrderId, liveOrderStatus]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      gpsSeqRef.current += 1;
      reverseAbortRef.current.pickup?.abort();
      reverseAbortRef.current.dropoff?.abort();
    };
  }, []);

  const isResolvingAnyPin = resolvingPins.pickup || resolvingPins.dropoff;
  const meters = Math.round(distanceMeters(pickupPin, dropoffPin));
  const routeDistanceLabel = formatRouteDistance(meters);
  const estimatedFeeMinor = estimateDeliveryFeeMinor(pickupPin, dropoffPin);
  const baseFeeMinor = BASE_DELIVERY_FEE_MINOR;
  const distanceFeeMinor = Math.max(0, estimatedFeeMinor - baseFeeMinor);

  function focusMapAt(coords: Coordinates) {
    setMapFocus((prev) => ({ coords, seq: (prev?.seq ?? 0) + 1 }));
  }

  function cancelPendingGps() {
    gpsSeqRef.current += 1;
    if (mountedRef.current) {
      setGpsBusy(false);
    }
  }

  function cancelReverseGeocode(target: 'pickup' | 'dropoff') {
    reverseAbortRef.current[target]?.abort();
    reverseAbortRef.current[target] = null;
    reverseSeqRef.current[target] += 1;
    if (mountedRef.current) {
      setResolvingPins((prev) => (prev[target] ? { ...prev, [target]: false } : prev));
    }
  }

  function resolvePinAddress(target: 'pickup' | 'dropoff', coords: Coordinates, fallbackLabel: string) {
    reverseAbortRef.current[target]?.abort();
    const controller = new AbortController();
    reverseAbortRef.current[target] = controller;
    const seq = ++reverseSeqRef.current[target];
    setResolvingPins((prev) => ({ ...prev, [target]: true }));
    // Set clean fallback label (never placeholder loading copy) so order payload can never persist spinner text.
    if (target === 'pickup') {
      setPickupLabel(fallbackLabel);
    } else {
      setDropoffLabel(fallbackLabel);
    }

    void api.geo
      .reverseGeocode(coords, controller.signal)
      .then((res) => {
        if (!mountedRef.current || controller.signal.aborted || seq !== reverseSeqRef.current[target]) return;
        const resolved = res.data?.name?.trim();
        const nextLabel =
          resolved && resolved.toLowerCase() !== 'pinned location' ? resolved : fallbackLabel;
        if (target === 'pickup') {
          setPickupLabel(nextLabel);
        } else {
          setDropoffLabel(nextLabel);
        }
      })
      .catch(() => {
        if (!mountedRef.current || controller.signal.aborted || seq !== reverseSeqRef.current[target]) return;
        if (target === 'pickup') {
          setPickupLabel(fallbackLabel);
        } else {
          setDropoffLabel(fallbackLabel);
        }
      })
      .finally(() => {
        if (mountedRef.current && seq === reverseSeqRef.current[target]) {
          setResolvingPins((prev) => ({ ...prev, [target]: false }));
        }
      });
  }

  function handleMapSelect(coords: Coordinates, explicitTarget?: 'pickup' | 'dropoff') {
    cancelPendingGps();
    const target = explicitTarget ?? activePinMode;
    if (explicitTarget) {
      setActivePinMode(explicitTarget);
    }
    if (target === 'pickup') {
      setPickupPin(coords);
    } else {
      setDropoffPin(coords);
    }
    resolvePinAddress(target, coords, target === 'pickup' ? 'Pinned pickup' : 'Pinned drop-off');
  }

  function handleLandmarkTap(name: string, coords: Coordinates) {
    cancelPendingGps();
    cancelReverseGeocode(activePinMode);
    if (activePinMode === 'pickup') {
      setPickupLabel(name);
      setPickupPin(coords);
    } else {
      setDropoffLabel(name);
      setDropoffPin(coords);
    }
    focusMapAt(coords);
  }

  function handleUseMyLocation() {
    if (!navigator.geolocation) {
      setError('Location services are unavailable on this browser.');
      return;
    }
    const seq = ++gpsSeqRef.current;
    setGpsBusy(true);
    setError(null);
    const target = activePinMode;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!mountedRef.current || seq !== gpsSeqRef.current) return;
        setGpsBusy(false);
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (target === 'pickup') {
          setPickupPin(coords);
        } else {
          setDropoffPin(coords);
        }
        focusMapAt(coords);
        resolvePinAddress(target, coords, 'My live location');
      },
      () => {
        if (!mountedRef.current || seq !== gpsSeqRef.current) return;
        setGpsBusy(false);
        setError('Could not read GPS location. Search any place in Ghana or tap the map to place a pin.');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting || isResolvingAnyPin || gpsBusy) return;
    setError(null);

    if (!session) {
      onRequireAuth();
      return;
    }

    if (!prohibitedItemsConfirmed) {
      setAttestationError(
        'Please confirm the parcel contains no prohibited items before sending.',
      );
      return;
    }

    setAttestationError(null);
    setSubmitting(true);
    try {
      const res = await api.deliveries.create({
        universityId: session.user.universityId ?? DEFAULT_UNIVERSITY_ID,
        pickupLabel,
        dropoffLabel,
        pickupLat: pickupPin.lat,
        pickupLng: pickupPin.lng,
        dropoffLat: dropoffPin.lat,
        dropoffLng: dropoffPin.lng,
        receiverName,
        receiverPhone,
        packageDescription,
        paymentMode,
        prohibitedItemsConfirmed: true,
      });
      if (res.data) {
        setCreatedOrder(res.data);
        setLiveOrder(res.data.order);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create delivery');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyTrackingLink(trackingCode: string) {
    const url = `${window.location.origin}/d/${trackingCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  }

  async function handleCopyOrderRef(orderId: string) {
    try {
      await navigator.clipboard.writeText(orderId);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      setCopiedRef(false);
    }
  }

  async function handleCancelOrder() {
    if (!liveOrder) return;
    pollSeqRef.current += 1;
    setOrderActionBusy(true);
    setError(null);
    try {
      const res = await api.deliveries.cancel(liveOrder.id);
      if (res.data) {
        pollSeqRef.current += 1;
        setLiveOrder(res.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel request');
    } finally {
      setOrderActionBusy(false);
    }
  }

  function resetToNewRequest() {
    setCreatedOrder(null);
    setLiveOrder(null);
    setElapsedSec(0);
    setError(null);
    setReceiverName('');
    setReceiverPhone('');
    setPackageDescription('');
    setProhibitedItemsConfirmed(false);
    setAttestationError(null);
    setParcelPhoto(null);
  }

  if (createdOrder && liveOrder) {
    const order = liveOrder;
    const { pickupCode, deliveryOtp } = createdOrder;
    const elapsedFormatted = `${Math.floor(elapsedSec / 60)}:${String(elapsedSec % 60).padStart(2, '0')}`;
    const trackingUrl = `${window.location.origin}/d/${encodeURIComponent(order.trackingCode)}`;
    const whatsappText = encodeURIComponent(
      `Hi ${order.receiverName}, I sent you a parcel (${order.packageDescription}) on DIGIYAC from ${order.pickupLabel} to ${order.dropoffLabel}. Track it live: ${trackingUrl}. I will share your 4-digit delivery OTP directly.`,
    );
    const phoneDigits = receiverPhone.replace(/\D/g, '');
    const whatsappHref = phoneDigits
      ? `https://wa.me/${phoneDigits}?text=${whatsappText}`
      : `https://wa.me/?text=${whatsappText}`;

    const assignedHeading =
      order.status === 'DELIVERED'
        ? 'Package Delivered'
        : order.status === 'IN_TRANSIT'
          ? 'Package in Transit'
          : order.status === 'ARRIVED_PICKUP'
            ? 'Courier at Pickup'
            : 'Courier Assigned';

    const searchingStageCopy =
      elapsedSec < 15
        ? 'Notifying verified couriers closest to your pickup point.'
        : elapsedSec < 45
          ? 'Expanding search radius to nearby riders and couriers.'
          : 'Still scanning active couriers around your pickup area.';

    const paymentBadgeLabel =
      order.paymentMode === 'ESCROW' ? 'Escrow protected' : 'Pay on delivery';

    return (
      <div className="dash-enter grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
        <div className="lg:col-span-7">
          <div className="relative overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
            <CampusMap
              center={{ lat: order.pickupLat, lng: order.pickupLng }}
              pickupPin={{ lat: order.pickupLat, lng: order.pickupLng }}
              dropoffPin={{ lat: order.dropoffLat, lng: order.dropoffLng }}
              pickupLabel={order.pickupLabel}
              dropoffLabel={order.dropoffLabel}
              heightClass="h-60 sm:h-80 lg:h-[500px]"
            />

            {order.status === 'SEARCHING_RUNNER' && (
              <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-center justify-between gap-2 sm:inset-x-4 sm:top-4">
                <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg)]/90 px-3.5 py-1.5 text-xs font-semibold text-[var(--ink)] shadow-md backdrop-blur-md">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#7356ed] opacity-75 motion-reduce:animate-none" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#7356ed]" />
                  </span>
                  <span>Scanning nearby couriers</span>
                </div>
                <div className="rounded-full border border-[var(--border)] bg-[var(--bg)]/90 px-3 py-1.5 text-xs font-bold text-[var(--ink)] tabular-nums shadow-md backdrop-blur-md">
                  {elapsedFormatted}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-tint)] px-3.5 py-2.5 text-xs font-semibold text-[var(--danger)]"
            >
              {error}
            </div>
          )}

          {order.status === 'AWAITING_PAYMENT' && (
            <div className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--bg)] shadow-sm">
              <div className="border-b border-[var(--border)] bg-[var(--surface)] px-5 py-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7356ed]/12 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--brand-ink)]">
                    Step 1 of 2 · Escrow
                  </span>
                  <span className="text-xs font-bold text-[var(--ink-muted)] tabular-nums">
                    {order.trackingCode}
                  </span>
                </div>
                <h1 className="font-display mt-3 text-2xl font-extrabold tracking-tight text-[var(--ink)]">
                  Complete escrow payment
                </h1>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                  Funds are held safely in escrow and released only after the 4-digit delivery OTP is verified. Nearby
                  couriers are alerted the moment you confirm.
                </p>
              </div>

              <div className="space-y-4 p-5">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <div className="relative space-y-4 pl-6">
                    <span
                      aria-hidden="true"
                      className="absolute bottom-3 left-[7px] top-3 w-px border-l border-dashed border-[var(--border-strong)]"
                    />
                    <div className="relative">
                      <span
                        aria-hidden="true"
                        className="absolute -left-6 top-1 h-3.5 w-3.5 rounded-full border-2 border-[#7356ed] bg-[var(--bg)]"
                      />
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                        Pickup
                      </div>
                      <div className="text-sm font-semibold text-[var(--ink)]">{order.pickupLabel}</div>
                    </div>
                    <div className="relative">
                      <span
                        aria-hidden="true"
                        className="absolute -left-6 top-1 h-3.5 w-3.5 rounded-[4px] bg-[#7356ed]"
                      />
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                        Drop-off · {order.receiverName}
                      </div>
                      <div className="text-sm font-semibold text-[var(--ink)]">{order.dropoffLabel}</div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                  <span className="text-xs font-medium text-[var(--ink-muted)]">Escrow total</span>
                  <span className="font-display text-lg font-extrabold text-[var(--ink)] tabular-nums">
                    {formatMinorCurrency(order.deliveryFeeMinor, order.currency)}
                  </span>
                </div>

                <div className="space-y-2.5 pt-1">
                  <Link
                    to={`/checkout/${order.id}`}
                    className="pressable flex min-h-12 w-full items-center justify-center rounded-full bg-[#7356ed] px-5 py-3 text-center text-sm font-bold text-white tabular-nums hover:bg-[#5d43df]"
                  >
                    {`Pay ${formatMinorCurrency(order.deliveryFeeMinor, order.currency)} with Paystack`}
                  </Link>

                  <button
                    type="button"
                    disabled={orderActionBusy}
                    onClick={() => void handleCancelOrder()}
                    className="pressable hover-surface min-h-11 w-full rounded-full border border-[var(--border)] bg-[var(--bg)] py-2.5 text-sm font-semibold text-[var(--ink-muted)] disabled:opacity-60"
                  >
                    Cancel request
                  </button>
                </div>
              </div>
            </div>
          )}

          {order.status === 'SEARCHING_RUNNER' && (
            <div className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--bg)] shadow-sm">
              {/* Top live scanning bar */}
              <div className="relative h-1 w-full overflow-hidden bg-[var(--surface-2)]">
                <div className="dispatch-scan-bar h-full w-1/3 rounded-full bg-[#7356ed]" />
              </div>

              {/* Radar hero header */}
              <div className="flex flex-col items-center border-b border-[var(--border)] bg-[var(--surface)] px-6 pb-6 pt-7 text-center">
                <div className="relative flex h-20 w-20 items-center justify-center">
                  <span
                    aria-hidden="true"
                    className="dispatch-radar-ring absolute inset-0 rounded-full border-2 border-[#7356ed]/45 bg-[#7356ed]/10"
                  />
                  <span
                    aria-hidden="true"
                    className="dispatch-radar-ring dispatch-radar-ring--delay absolute inset-0 rounded-full border-2 border-[#7356ed]/35"
                  />
                  <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-[#7356ed] text-white shadow-lg shadow-[#7356ed]/25">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-6 w-6"
                      aria-hidden="true"
                    >
                      <path d="M12 2L3 6.5l9 4.5 9-4.5L12 2z" />
                      <path d="M3 12l9 4.5 9-4.5" />
                      <path d="M3 17.5L12 22l9-4.5" />
                    </svg>
                  </div>
                </div>

                <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1 text-xs font-semibold text-[var(--brand-ink)] tabular-nums">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#7356ed]" />
                  <span>Live dispatch · {elapsedFormatted}</span>
                </div>

                <h1 className="font-display mt-3 text-2xl font-extrabold tracking-tight text-[var(--ink)]">
                  Matching you with a courier
                </h1>
                <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-[var(--ink-muted)]">
                  {searchingStageCopy}
                </p>

                {/* 3-step live progress indicator */}
                <div className="mt-5 grid w-full grid-cols-3 gap-2 text-left">
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--ok)]">
                      <span aria-hidden="true">✓</span>
                      <span>Booked</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">Request live</div>
                  </div>
                  <div className="rounded-xl border border-[#7356ed]/50 bg-[#7356ed]/10 px-2.5 py-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--brand-ink)]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#7356ed]" />
                      <span>Matching</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">Pinging nearby</div>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 opacity-65">
                    <div className="text-[11px] font-bold text-[var(--ink-muted)]">Pickup</div>
                    <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">OTP ready</div>
                  </div>
                </div>
              </div>

              {/* Route timeline + summary */}
              <div className="space-y-4 p-5">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <div className="relative space-y-4 pl-6">
                    <span
                      aria-hidden="true"
                      className="absolute bottom-3 left-[7px] top-3 w-px border-l border-dashed border-[var(--border-strong)]"
                    />
                    <div className="relative">
                      <span
                        aria-hidden="true"
                        className="absolute -left-6 top-1 h-3.5 w-3.5 rounded-full border-2 border-[#7356ed] bg-[var(--bg)]"
                      />
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                        Pickup
                      </div>
                      <div className="text-sm font-semibold text-[var(--ink)]">{order.pickupLabel}</div>
                    </div>
                    <div className="relative">
                      <span
                        aria-hidden="true"
                        className="absolute -left-6 top-1 h-3.5 w-3.5 rounded-[4px] bg-[#7356ed]"
                      />
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                        Drop-off · {order.receiverName}
                      </div>
                      <div className="text-sm font-semibold text-[var(--ink)]">{order.dropoffLabel}</div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[var(--ink)] tabular-nums">{order.trackingCode}</span>
                    <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-muted)]">
                      {paymentBadgeLabel}
                    </span>
                  </div>
                  <span className="font-display text-base font-extrabold text-[var(--ink)] tabular-nums">
                    {formatMinorCurrency(order.deliveryFeeMinor, order.currency)}
                  </span>
                </div>

                <p className="text-center text-xs text-[var(--ink-muted)]">
                  Your 4-digit pickup code unlocks automatically as soon as a courier accepts.
                </p>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <Link
                    to="/orders"
                    className="pressable hover-surface flex min-h-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm font-semibold text-[var(--ink)]"
                  >
                    View in Activity
                  </Link>
                  <button
                    type="button"
                    disabled={orderActionBusy}
                    onClick={() => void handleCancelOrder()}
                    className="pressable min-h-11 rounded-full border border-[var(--danger)]/25 bg-[var(--danger-tint)] px-4 py-2.5 text-sm font-semibold text-[var(--danger)] transition-opacity hover:opacity-90 disabled:opacity-60"
                  >
                    {orderActionBusy ? 'Cancelling...' : 'Cancel request'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {(order.status === 'CANCELLED' || order.status === 'REFUNDED') && (
            <>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--danger)]">
                  {order.status === 'REFUNDED' ? 'Request Refunded' : 'Request Cancelled'}
                </div>
                <h1 className="font-display mt-1 text-2xl font-extrabold text-[var(--ink)]">Request cancelled</h1>
                <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
                  This delivery request ({order.trackingCode}) was cancelled or timed out with no available courier
                  nearby. Any held escrow amount is returned automatically.
                </p>
              </div>

              <button
                type="button"
                onClick={resetToNewRequest}
                className="pressable min-h-11 w-full rounded-full bg-[#7356ed] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#5d43df]"
              >
                Create new request
              </button>
            </>
          )}

          {order.status === 'DISPUTED' && (
            <>
              <div className="rounded-2xl border border-[var(--warn)]/30 bg-[var(--warn-tint)] p-5">
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--warn)]">Delivery Disputed</div>
                <h1 className="font-display mt-1 text-2xl font-extrabold text-[var(--ink)]">{order.trackingCode}</h1>
                <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
                  This delivery is currently under review. Our support team will resolve the dispute and update your
                  escrow status.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Link
                  to="/orders"
                  className="pressable hover-surface flex min-h-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm font-semibold text-[var(--ink)]"
                >
                  View in Activity
                </Link>
                <button
                  type="button"
                  onClick={resetToNewRequest}
                  className="pressable min-h-11 rounded-full bg-[#7356ed] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#5d43df]"
                >
                  Create new request
                </button>
              </div>
            </>
          )}

          {order.status !== 'AWAITING_PAYMENT' &&
            order.status !== 'SEARCHING_RUNNER' &&
            order.status !== 'CANCELLED' &&
            order.status !== 'REFUNDED' &&
            order.status !== 'DISPUTED' && (
              <>
                <div className="rounded-2xl bg-[var(--ok-tint)] p-5">
                  <div className="text-xs font-bold text-[var(--ok)]">{assignedHeading}</div>
                  <h1 className="font-display mt-1 text-2xl font-extrabold text-[var(--ink)]">{order.trackingCode}</h1>
                  <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
                    {order.pickupLabel} to {order.dropoffLabel}. Keep these one-time 4-digit codes safe.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4">
                    <div className="text-xs font-medium text-[var(--ink-muted)]">Pickup Code</div>
                    <div className="font-display mt-1 text-3xl font-extrabold tracking-widest text-[var(--ink)] tabular-nums">
                      {pickupCode}
                    </div>
                    <div className="mt-1 text-xs text-[var(--ink-muted)]">Give to courier</div>
                  </div>
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4">
                    <div className="text-xs font-medium text-[var(--ink-muted)]">Delivery OTP</div>
                    <div className="font-display mt-1 text-3xl font-extrabold tracking-widest text-[var(--brand)] tabular-nums">
                      {deliveryOtp}
                    </div>
                    <div className="mt-1 text-xs text-[var(--ink-muted)]">Share with {order.receiverName}</div>
                  </div>
                </div>

                <div className="space-y-2 rounded-2xl bg-[var(--surface)] p-4 text-sm text-[var(--ink-muted)]">
                  <div className="flex justify-between gap-3">
                    <span>Status</span>
                    <span className="font-semibold text-[var(--ink)]">{order.status}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span>Delivery Fee</span>
                    <span className="font-semibold text-[var(--ink)] tabular-nums">
                      {formatMinorCurrency(order.deliveryFeeMinor, order.currency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span>Order Reference</span>
                    <button
                      type="button"
                      onClick={() => handleCopyOrderRef(order.id)}
                      className="pressable hover-surface rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1 text-xs font-semibold text-[var(--ink)]"
                    >
                      {copiedRef ? 'Reference copied' : 'Copy reference'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => handleCopyTrackingLink(order.trackingCode)}
                    className="pressable hover-surface min-h-11 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm font-semibold text-[var(--ink)]"
                  >
                    {copiedLink ? 'Link copied' : 'Copy tracking link'}
                  </button>
                  <Link
                    to={`/d/${order.trackingCode}`}
                    className="pressable flex min-h-11 items-center justify-center rounded-full bg-[#7356ed] px-4 py-2.5 text-center text-sm font-bold text-white hover:bg-[#5d43df]"
                  >
                    Open live tracker
                  </Link>
                </div>

                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pressable flex min-h-11 w-full items-center justify-center rounded-full bg-[#eeeaff] px-4 py-2.5 text-sm font-bold text-[#0b2230] hover:bg-[#ddd6ff]"
                >
                  Share tracking link on WhatsApp
                </a>

                <button
                  type="button"
                  onClick={resetToNewRequest}
                  className="pressable hover-surface min-h-11 w-full rounded-full border border-[var(--border)] py-2.5 text-sm font-semibold text-[var(--ink-muted)]"
                >
                  Send another package
                </button>
              </>
            )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[var(--ink)] sm:text-3xl">
            Send a parcel anywhere in Ghana
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Search any street or landmark, or drag pins A &amp; B on the map to lock your fee with 4-digit OTP protection.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
        <div className="space-y-3 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div className="grid flex-1 grid-cols-2 gap-1 rounded-full bg-[var(--surface)] p-1">
              <button
                type="button"
                onClick={() => setActivePinMode('pickup')}
                className={`pressable min-h-9 rounded-full py-1.5 text-xs font-bold ${
                  activePinMode === 'pickup' ? 'bg-[#7356ed] text-white' : 'text-[var(--ink-muted)]'
                }`}
              >
                Pin A: Pickup
              </button>
              <button
                type="button"
                onClick={() => setActivePinMode('dropoff')}
                className={`pressable min-h-9 rounded-full py-1.5 text-xs font-bold ${
                  activePinMode === 'dropoff' ? 'bg-[#7356ed] text-white' : 'text-[var(--ink-muted)]'
                }`}
              >
                Pin B: Drop-off
              </button>
            </div>
            <button
              type="button"
              disabled={gpsBusy}
              onClick={handleUseMyLocation}
              className="pressable hover-surface min-h-10 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--ink)] disabled:opacity-60"
            >
              {gpsBusy ? 'Locating...' : 'Use GPS'}
            </button>
          </div>

          <CampusMap
            center={pickupPin}
            pickupPin={pickupPin}
            dropoffPin={dropoffPin}
            pickupLabel={pickupLabel}
            dropoffLabel={dropoffLabel}
            landmarks={GHANA_POPULAR_PLACES}
            activeMode={activePinMode}
            focusRequest={mapFocus}
            onSelectPin={handleMapSelect}
            heightClass="h-56 sm:h-72 lg:h-[500px]"
          />

          <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]" role="status" aria-live="polite">
            <span>
              {resolvingPins.pickup && resolvingPins.dropoff
                ? 'Finding street names for pins A & B...'
                : resolvingPins.pickup
                  ? 'Finding street name for Pin A...'
                  : resolvingPins.dropoff
                    ? 'Finding street name for Pin B...'
                    : 'Tap anywhere on the map or drag pins A & B to adjust.'}
            </span>
          </div>

          <div className="chip-scroll flex gap-1.5 overflow-x-auto pb-0.5 md:flex-wrap md:overflow-visible">
            {GHANA_POPULAR_PLACES.map((lm) => (
              <button
                key={lm.id}
                type="button"
                onClick={() => handleLandmarkTap(lm.name, lm.coords)}
                className="pressable hover-surface shrink-0 snap-start rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ink)]"
              >
                {lm.name} · {lm.zone}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl bg-[var(--surface)] p-5 sm:p-6 lg:sticky lg:top-24 lg:col-span-5"
        >
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <h2 className="font-display text-base font-bold text-[var(--ink)]">Route &amp; Package</h2>
            <span className="text-xs font-semibold text-[var(--ink-muted)] tabular-nums">
              {routeDistanceLabel}
            </span>
          </div>

          <div className="relative space-y-2.5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-6 bottom-6 left-[21px] z-10 w-px bg-[var(--border)]"
            />
            <LocationSearchInput
              label="Pickup location"
              value={{ name: pickupLabel, coords: pickupPin }}
              biasCoords={pickupPin}
              onChange={(loc) => {
                cancelPendingGps();
                cancelReverseGeocode('pickup');
                setPickupLabel(loc.name);
                setPickupPin(loc.coords);
                focusMapAt(loc.coords);
              }}
              markerShape="circle"
              variant="boxed"
              placeholder="Search any pickup street, landmark, or area in Ghana"
            />
            <LocationSearchInput
              label="Drop-off location"
              value={{ name: dropoffLabel, coords: dropoffPin }}
              biasCoords={pickupPin}
              onChange={(loc) => {
                cancelPendingGps();
                cancelReverseGeocode('dropoff');
                setDropoffLabel(loc.name);
                setDropoffPin(loc.coords);
                focusMapAt(loc.coords);
              }}
              markerShape="square"
              variant="boxed"
              placeholder="Search any drop-off street, landmark, or area in Ghana"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--ink-muted)]">Friend&apos;s name</label>
              <input
                required
                value={receiverName}
                onChange={(e) => setReceiverName(e.target.value)}
                placeholder="Ama"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-[var(--ink)] outline-none focus:border-[#7356ed]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--ink-muted)]">Friend&apos;s phone</label>
              <input
                required
                type="tel"
                value={receiverPhone}
                onChange={(e) => setReceiverPhone(e.target.value)}
                placeholder="+233241234567"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-[var(--ink)] outline-none focus:border-[#7356ed]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--ink-muted)]">What are you sending?</label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {PACKAGE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setPackageDescription(preset)}
                  className={`pressable rounded-full px-3 py-1 text-xs font-semibold ${
                    packageDescription === preset
                      ? 'bg-[#7356ed] text-white'
                      : 'bg-[var(--bg)] text-[var(--ink-muted)] hover:bg-[var(--surface-2)]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              required
              value={packageDescription}
              onChange={(e) => setPackageDescription(e.target.value)}
              placeholder="Keys, charger, documents, or parcel details"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-[var(--ink)] outline-none focus:border-[#7356ed]"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 pt-0.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setPaymentMode('ESCROW')}
              className={`pressable rounded-xl border p-3 text-left ${
                paymentMode === 'ESCROW'
                  ? 'border-[#7356ed] bg-[#7356ed] text-white'
                  : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink)]'
              }`}
            >
              <div className="text-xs font-bold">Escrow Fee</div>
              <div
                className={`mt-0.5 text-xs ${
                  paymentMode === 'ESCROW' ? 'text-white' : 'text-[var(--ink-muted)]'
                }`}
              >
                Released via 4-digit OTP
              </div>
            </button>
            <button
              type="button"
              onClick={() => setPaymentMode('PAY_ON_DELIVERY')}
              className={`pressable rounded-xl border p-3 text-left ${
                paymentMode === 'PAY_ON_DELIVERY'
                  ? 'border-[#7356ed] bg-[#7356ed] text-white'
                  : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink)]'
              }`}
            >
              <div className="text-xs font-bold">Pay on Delivery</div>
              <div
                className={`mt-0.5 text-xs ${
                  paymentMode === 'PAY_ON_DELIVERY' ? 'text-white' : 'text-[var(--ink-muted)]'
                }`}
              >
                Cash or transfer at handoff
              </div>
            </button>
          </div>

          <div className="space-y-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs text-[var(--ink-muted)]">
            <div className="flex justify-between">
              <span>Base delivery fee</span>
              <span className="font-semibold text-[var(--ink)] tabular-nums">
                {formatMinorCurrency(baseFeeMinor, 'GHS')}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Distance ({meters < 1000 ? `${meters}m` : `${(meters / 1000).toFixed(1)} km`})</span>
              <span className="font-semibold text-[var(--ink)] tabular-nums">
                {distanceFeeMinor > 0 ? `+${formatMinorCurrency(distanceFeeMinor, 'GHS')}` : 'Included'}
              </span>
            </div>
            <div className="flex justify-between border-t border-[var(--border)] pt-1.5 font-bold text-[var(--ink)]">
              <span>Total delivery fee</span>
              <span className="tabular-nums">{formatMinorCurrency(estimatedFeeMinor, 'GHS')}</span>
            </div>
          </div>

          <ParcelPhotoPicker
            id="local-parcel-photo"
            value={parcelPhoto}
            onChange={setParcelPhoto}
            disabled={submitting}
          />

          <ProhibitedItemsAttestation
            id="local-prohibited-items"
            context="local"
            checked={prohibitedItemsConfirmed}
            error={attestationError}
            disabled={submitting}
            onChange={(next) => {
              setProhibitedItemsConfirmed(next);
              if (next) setAttestationError(null);
            }}
          />

          {error && (
            <div role="alert" className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-tint)] px-3.5 py-2.5 text-xs font-semibold text-[var(--danger)]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || isResolvingAnyPin || gpsBusy}
            className="pressable min-h-12 w-full rounded-full bg-[#7356ed] px-6 py-3 text-sm font-bold text-white tabular-nums hover:bg-[#5d43df] disabled:opacity-60"
          >
            {submitting
              ? 'Creating delivery...'
              : isResolvingAnyPin || gpsBusy
                ? 'Finding address...'
                : session
                  ? `Send package · ${formatMinorCurrency(estimatedFeeMinor, 'GHS')}`
                  : `Sign in to send · ${formatMinorCurrency(estimatedFeeMinor, 'GHS')}`}
          </button>
        </form>
      </div>
    </div>
  );
}
