import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  api,
  CAMPUS_LANDMARKS,
  DEFAULT_UNIVERSITY_ID,
  distanceMeters,
  estimateDeliveryFeeMinor,
  formatMinorCurrency,
  type Coordinates,
  type OrderCreatedResponse,
  type PaymentMode,
} from '@digiyac/shared';
import { CampusMap } from '../components/CampusMap';
import { useSession } from '../hooks/useSession';

interface SendPackagePageProps {
  onRequireAuth: () => void;
}

interface RoutePrefillState {
  pickupId?: string;
  dropoffId?: string;
}

export function SendPackagePage({ onRequireAuth }: SendPackagePageProps) {
  const session = useSession();
  const location = useLocation();
  const prefill = (location.state as RoutePrefillState | null) ?? null;
  const initialPickup = CAMPUS_LANDMARKS.find((l) => l.id === prefill?.pickupId) ?? CAMPUS_LANDMARKS[1];
  const initialDropoff = CAMPUS_LANDMARKS.find((l) => l.id === prefill?.dropoffId) ?? CAMPUS_LANDMARKS[2];

  const [activePinMode, setActivePinMode] = useState<'pickup' | 'dropoff'>('dropoff');
  const [pickupPin, setPickupPin] = useState<Coordinates>(initialPickup.coords);
  const [dropoffPin, setDropoffPin] = useState<Coordinates>(initialDropoff.coords);
  const [pickupLabel, setPickupLabel] = useState(initialPickup.name);
  const [dropoffLabel, setDropoffLabel] = useState(initialDropoff.name);
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [packageDescription, setPackageDescription] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('ESCROW');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<OrderCreatedResponse | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);

  const meters = Math.round(distanceMeters(pickupPin, dropoffPin));
  const walkMinutes = Math.max(2, Math.round(meters / 75));
  const estimatedFeeMinor = estimateDeliveryFeeMinor(pickupPin, dropoffPin);

  function handleMapSelect(coords: Coordinates) {
    if (activePinMode === 'pickup') {
      setPickupPin(coords);
    } else {
      setDropoffPin(coords);
    }
  }

  function handleLandmarkTap(name: string, coords: Coordinates) {
    if (activePinMode === 'pickup') {
      setPickupLabel(name);
      setPickupPin(coords);
    } else {
      setDropoffLabel(name);
      setDropoffPin(coords);
    }
  }

  function handleUseMyLocation() {
    if (!navigator.geolocation) {
      setError('Location services are unavailable on this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (activePinMode === 'pickup') {
          setPickupPin(coords);
        } else {
          setDropoffPin(coords);
        }
      },
      () => setError('Could not read GPS location. Tap the map to place a pin.'),
      { enableHighAccuracy: true, timeout: 6000 },
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!session) {
      onRequireAuth();
      return;
    }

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
      });
      if (res.data) {
        setCreatedOrder(res.data);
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

  if (createdOrder) {
    const { order, pickupCode, deliveryOtp } = createdOrder;
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
        <div className="lg:col-span-7">
          <CampusMap
            center={{ lat: order.dropoffLat, lng: order.dropoffLng }}
            pickupPin={{ lat: order.pickupLat, lng: order.pickupLng }}
            dropoffPin={{ lat: order.dropoffLat, lng: order.dropoffLng }}
            heightClass="h-56 sm:h-72 lg:h-[460px]"
          />
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl bg-[var(--ok-tint)] p-5">
            <div className="text-xs font-bold text-[var(--ok)]">Package Dispatched</div>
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
              className="pressable hover-brand flex min-h-11 items-center justify-center rounded-full bg-[var(--brand)] px-4 py-2.5 text-center text-sm font-bold text-white"
            >
              Open live tracker
            </Link>
          </div>

          <button
            type="button"
            onClick={() => {
              setCreatedOrder(null);
              setReceiverName('');
              setReceiverPhone('');
              setPackageDescription('');
            }}
            className="pressable hover-surface min-h-11 w-full rounded-full border border-[var(--border)] py-2.5 text-sm font-semibold text-[var(--ink-muted)]"
          >
            Send another package
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[var(--ink)] sm:text-3xl">
            Dispatch a campus courier
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Pin pickup and hostel drop-off, then lock your fee with 4-digit OTP protection.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
        <div className="space-y-3 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div className="grid flex-1 grid-cols-2 gap-1 rounded-full bg-[var(--surface-2)] p-1">
              <button
                type="button"
                onClick={() => setActivePinMode('pickup')}
                className={`pressable min-h-9 rounded-full py-1.5 text-xs font-bold ${
                  activePinMode === 'pickup' ? 'bg-[var(--bg)] text-[var(--ink)]' : 'text-[var(--ink-muted)]'
                }`}
              >
                Pin A: Pickup
              </button>
              <button
                type="button"
                onClick={() => setActivePinMode('dropoff')}
                className={`pressable min-h-9 rounded-full py-1.5 text-xs font-bold ${
                  activePinMode === 'dropoff' ? 'bg-[var(--bg)] text-[var(--brand)]' : 'text-[var(--ink-muted)]'
                }`}
              >
                Pin B: Drop-off
              </button>
            </div>
            <button
              type="button"
              onClick={handleUseMyLocation}
              className="pressable hover-surface min-h-10 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs font-bold text-[var(--ink)]"
            >
              Use GPS
            </button>
          </div>

          <CampusMap
            center={pickupPin}
            pickupPin={pickupPin}
            dropoffPin={dropoffPin}
            activeMode={activePinMode}
            onSelectPin={handleMapSelect}
            heightClass="h-56 sm:h-72 lg:h-[500px]"
          />

          <div className="chip-scroll flex gap-1.5 overflow-x-auto pb-0.5 md:flex-wrap md:overflow-visible">
            {CAMPUS_LANDMARKS.map((lm) => (
              <button
                key={lm.id}
                type="button"
                onClick={() => handleLandmarkTap(lm.name, lm.coords)}
                className="pressable hover-surface shrink-0 snap-start rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ink)]"
              >
                {lm.name}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5 sm:p-6 lg:sticky lg:top-24 lg:col-span-5"
        >
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <h2 className="font-display text-base font-bold text-[var(--ink)]">Route &amp; Package</h2>
            <span className="text-xs font-semibold text-[var(--ink-muted)] tabular-nums">
              {meters}m · ~{walkMinutes} min walk
            </span>
          </div>

          <div className="flex gap-3">
            <div className="flex flex-col items-center pt-8 pb-5" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--ink)]" />
              <span className="my-1 w-px flex-1 bg-[var(--border)]" />
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--brand)]" />
            </div>
            <div className="flex-1 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--ink-muted)]">Pickup landmark</label>
                <input
                  required
                  value={pickupLabel}
                  onChange={(e) => setPickupLabel(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-[var(--ink)] outline-none focus:border-[var(--brand)] focus:bg-[var(--bg)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--ink-muted)]">Recipient hostel or faculty</label>
                <input
                  required
                  value={dropoffLabel}
                  onChange={(e) => setDropoffLabel(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-[var(--ink)] outline-none focus:border-[var(--brand)] focus:bg-[var(--bg)]"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--ink-muted)]">Friend&apos;s name</label>
              <input
                required
                value={receiverName}
                onChange={(e) => setReceiverName(e.target.value)}
                placeholder="Ada"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--ink-muted)]">Friend&apos;s phone</label>
              <input
                required
                type="tel"
                value={receiverPhone}
                onChange={(e) => setReceiverPhone(e.target.value)}
                placeholder="+2348012345678"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--ink-muted)]">What are you sending?</label>
            <input
              required
              value={packageDescription}
              onChange={(e) => setPackageDescription(e.target.value)}
              placeholder="Hostel keys, charger, and lecture notes"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 pt-0.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setPaymentMode('ESCROW')}
              className={`pressable rounded-xl border p-3 text-left ${
                paymentMode === 'ESCROW'
                  ? 'border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--ink)]'
                  : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]'
              }`}
            >
              <div className="text-xs font-bold text-[var(--ink)]">Escrow Fee</div>
              <div className="mt-0.5 text-xs text-[var(--ink-muted)]">Released via 4-digit OTP</div>
            </button>
            <button
              type="button"
              onClick={() => setPaymentMode('PAY_ON_DELIVERY')}
              className={`pressable rounded-xl border p-3 text-left ${
                paymentMode === 'PAY_ON_DELIVERY'
                  ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                  : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)]'
              }`}
            >
              <div className="text-xs font-bold">Pay on Delivery</div>
              <div className={`mt-0.5 text-xs ${paymentMode === 'PAY_ON_DELIVERY' ? 'text-white/80' : 'text-[var(--ink-muted)]'}`}>
                Cash or transfer at gate
              </div>
            </button>
          </div>

          {error && (
            <div role="alert" className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-tint)] px-3.5 py-2.5 text-xs font-semibold text-[var(--danger)]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="pressable hover-brand min-h-12 w-full rounded-full bg-[var(--brand)] px-6 py-3 text-sm font-bold text-white tabular-nums disabled:opacity-60"
          >
            {submitting
              ? 'Creating delivery...'
              : session
                ? `Send package · ${formatMinorCurrency(estimatedFeeMinor, 'NGN')}`
                : `Sign in to send · ${formatMinorCurrency(estimatedFeeMinor, 'NGN')}`}
          </button>
        </form>
      </div>
    </div>
  );
}
