import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  api,
  ApiError,
  CAMPUS_LANDMARKS,
  DEFAULT_UNIVERSITY_ID,
  formatMinorCurrency,
  type DeliveryOrderResponse,
  type DispatchOfferResponse,
  type RunnerKycResponse,
  type RunnerPresenceResponse,
  type TransportMode,
  type WalletSummaryResponse,
  type WalletTransactionResponse,
} from '@digiyac/shared';
import { KycStatusBadge, OrderStatusBadge } from '../components/StatusBadge';
import { TravelerTripsCard } from '../components/TravelerTripsCard';
import { CourierProductShowcase } from '../components/ProductDeviceShowcase';
import { useSession } from '../hooks/useSession';

interface CourierHubPageProps {
  onRequireAuth: () => void;
}

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_IMAGE_DIM = 960;
const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const SAFE_RASTER_DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,[a-z0-9+/=\s]+$/i;

function isSafePickupPhotoUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (SAFE_RASTER_DATA_URL_REGEX.test(trimmed)) return true;
  try {
    return new URL(trimmed).protocol === 'https:';
  } catch {
    return false;
  }
}

function readAndCompressImage(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return Promise.reject(new Error('Please upload a JPG, PNG, or WebP photo.'));
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return Promise.reject(new Error('Image is too large. Please choose a photo under 10 MB.'));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!SAFE_RASTER_DATA_URL_REGEX.test(src)) {
        reject(new Error('Please upload a JPG, PNG, or WebP photo.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Unable to process selected image.'));
      img.onload = () => {
        const scale = Math.min(1, MAX_IMAGE_DIM / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Unable to process selected image on this device.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export function CourierHubPage({ onRequireAuth }: CourierHubPageProps) {
  const session = useSession();

  const [kyc, setKyc] = useState<RunnerKycResponse | null>(null);
  const [kycMissing, setKycMissing] = useState(false);
  const [resubmitting, setResubmitting] = useState(false);
  const [wallet, setWallet] = useState<WalletSummaryResponse | null>(null);
  const [transactions, setTransactions] = useState<WalletTransactionResponse[]>([]);
  const [activeOrders, setActiveOrders] = useState<DeliveryOrderResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // KYC form state
  const [nationalIdNumber, setNationalIdNumber] = useState('');
  const [bankCode, setBankCode] = useState('MTN');
  const [accountNumber, setAccountNumber] = useState('');
  const [idDocumentUrl, setIdDocumentUrl] = useState('');
  const [idFileName, setIdFileName] = useState('');
  const [liveSelfieUrl, setLiveSelfieUrl] = useState('');
  const [selfieFileName, setSelfieFileName] = useState('');
  const [guarantorPhone, setGuarantorPhone] = useState('');
  const [transportMode, setTransportMode] = useState<TransportMode>('FOOT');
  const [kycSubmitting, setKycSubmitting] = useState(false);

  // Trip action state
  const [claimOrderId, setClaimOrderId] = useState('');
  const [pickupCodeByOrder, setPickupCodeByOrder] = useState<Record<string, string>>({});
  const [photoUrlByOrder, setPhotoUrlByOrder] = useState<Record<string, string>>({});
  const [otpByOrder, setOtpByOrder] = useState<Record<string, string>>({});
  const [busyAction, setBusyAction] = useState(false);
  const [offerAction, setOfferAction] = useState<'accept' | 'decline' | null>(null);

  // Live dispatch presence & offers state (BE-06)
  const [presence, setPresence] = useState<RunnerPresenceResponse | null>(null);
  const [offers, setOffers] = useState<DispatchOfferResponse[]>([]);
  const [presenceBusy, setPresenceBusy] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'live' | 'denied' | 'unavailable'>('idle');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const lastLocationPingAtRef = useRef(0);
  const telemetryBackoffUntilRef = useRef(0);

  async function loadCourierWorkspace(silent = false) {
    if (!session) return;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      let currentKyc: RunnerKycResponse | null = null;
      try {
        const kycRes = await api.runners.myKyc();
        currentKyc = kycRes.data;
        setKyc(currentKyc);
        setKycMissing(false);
      } catch (kycErr) {
        if (kycErr instanceof ApiError && kycErr.status === 404) {
          setKyc(null);
          setKycMissing(true);
        } else {
          throw kycErr;
        }
      }

      if (currentKyc?.kycStatus === 'APPROVED') {
        if (
          session.user.role !== 'RUNNER' &&
          session.user.role !== 'ADMIN' &&
          session.user.role !== 'SUPER_ADMIN'
        ) {
          try {
            // api.auth.refresh() rotates and persists atomically under the cross-tab refresh lock.
            await api.auth.refresh();
          } catch {
            // keep existing session if refresh transiently fails
          }
        }
        const universityId = session.user.universityId ?? DEFAULT_UNIVERSITY_ID;
        const [walletRes, txRes, activeRes, presenceRes, offersRes] = await Promise.all([
          api.wallets.me('GHS'),
          api.wallets.myTransactions('GHS'),
          api.deliveries.runnerActive(),
          api.dispatch.myPresence(universityId).catch(() => null),
          api.dispatch.myOffers().catch(() => null),
        ]);
        setWallet(walletRes.data);
        setTransactions(txRes.data ?? []);
        setActiveOrders(activeRes.data ?? []);
        if (presenceRes?.data) setPresence(presenceRes.data);
        if (offersRes?.data) setOffers(offersRes.data);
      } else {
        setWallet(null);
        setTransactions([]);
        setActiveOrders([]);
      }
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Unable to load courier workspace');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    void loadCourierWorkspace();
  }, [session?.user.id]);

  // Auto-sync KYC status while awaiting admin review
  useEffect(() => {
    if (!session || kyc?.kycStatus !== 'PENDING_APPROVAL') return;
    const interval = window.setInterval(() => {
      void loadCourierWorkspace(true);
    }, 5_000);
    const onFocus = () => void loadCourierWorkspace(true);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [session?.user.id, kyc?.kycStatus]);

  interface CourierGpsReading {
    lat: number;
    lng: number;
    headingDegrees: number | null;
    speedMps: number | null;
  }

  interface CourierGpsResult {
    reading: CourierGpsReading | null;
    reason: 'unsupported' | 'denied' | 'unavailable' | null;
  }

  function sanitizeGpsPosition(coords: GeolocationCoordinates): CourierGpsReading | null {
    if (
      !Number.isFinite(coords.latitude) ||
      !Number.isFinite(coords.longitude) ||
      Math.abs(coords.latitude) > 90 ||
      Math.abs(coords.longitude) > 180
    ) {
      return null;
    }
    const heading =
      typeof coords.heading === 'number' &&
      Number.isFinite(coords.heading) &&
      coords.heading >= 0 &&
      coords.heading <= 360
        ? Math.round(coords.heading * 10) / 10
        : null;
    const speed =
      typeof coords.speed === 'number' &&
      Number.isFinite(coords.speed) &&
      coords.speed >= 0 &&
      coords.speed <= 60
        ? Math.round(coords.speed * 100) / 100
        : null;
    return {
      lat: coords.latitude,
      lng: coords.longitude,
      headingDegrees: heading,
      speedMps: speed,
    };
  }

  function resolveLiveGps(): Promise<CourierGpsResult> {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return Promise.resolve({ reading: null, reason: 'unsupported' });
    }
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const sanitized = sanitizeGpsPosition(pos.coords);
          resolve(
            sanitized
              ? { reading: sanitized, reason: null }
              : { reading: null, reason: 'unavailable' },
          );
        },
        (err) => {
          resolve({
            reading: null,
            reason: err.code === 1 ? 'denied' : 'unavailable',
          });
        },
        { enableHighAccuracy: true, timeout: 4000, maximumAge: 10_000 },
      );
    });
  }

  async function resolveCourierCoords(): Promise<{ lat: number; lng: number }> {
    const campusPin = CAMPUS_LANDMARKS[0]?.coords ?? { lat: 4.9091148, lng: -1.7564459 };
    const { reading } = await resolveLiveGps();
    return reading ? { lat: reading.lat, lng: reading.lng } : campusPin;
  }

  async function handleToggleOnline() {
    if (!session) return;
    const universityId = session.user.universityId ?? DEFAULT_UNIVERSITY_ID;
    setPresenceBusy(true);
    setError(null);
    try {
      if (presence?.online) {
        const res = await api.dispatch.goOffline(universityId);
        setPresence(res.data);
        setOffers([]);
        setGpsStatus('idle');
      } else {
        const { reading, reason } = await resolveLiveGps();
        if (!reading && hasLiveDeliveryTrips) {
          setGpsStatus(reason === 'denied' ? 'denied' : 'unavailable');
          setError('Enable device location access to go online and share live GPS during active deliveries.');
          return;
        }
        const campusPin = CAMPUS_LANDMARKS[0]?.coords ?? { lat: 4.9091148, lng: -1.7564459 };
        const coords = reading ?? { lat: campusPin.lat, lng: campusPin.lng, headingDegrees: null, speedMps: null };
        const res = await api.dispatch.goOnline({
          universityId,
          lat: coords.lat,
          lng: coords.lng,
          headingDegrees: coords.headingDegrees,
          speedMps: coords.speedMps,
        });
        lastLocationPingAtRef.current = Date.now();
        setGpsStatus(reading ? 'live' : reason === 'denied' ? 'denied' : 'unavailable');
        setPresence(res.data);
        const offersRes = await api.dispatch.myOffers();
        setOffers(offersRes.data ?? []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update courier availability');
    } finally {
      setPresenceBusy(false);
    }
  }

  const hasLiveDeliveryTrips = activeOrders.some(
    (order) =>
      order.status === 'ASSIGNED' ||
      order.status === 'ARRIVED_PICKUP' ||
      order.status === 'IN_TRANSIT',
  );

  useEffect(() => {
    if (!presence?.online || !session) return;
    const universityId = session.user.universityId ?? DEFAULT_UNIVERSITY_ID;

    const offerInterval = window.setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await api.dispatch.myOffers();
        setOffers(res.data ?? []);
      } catch {
        // ignore transient polling errors
      }
    }, 2_500);

    const countdownInterval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1_000);

    // Idle presence heartbeat (skipped while active telemetry loop is already refreshing presence)
    const heartbeatInterval = window.setInterval(async () => {
      if (hasLiveDeliveryTrips) return;
      const now = Date.now();
      if (now < telemetryBackoffUntilRef.current || now - lastLocationPingAtRef.current < 15_000) {
        return;
      }
      try {
        const { reading } = await resolveLiveGps();
        if (!reading) return;
        lastLocationPingAtRef.current = Date.now();
        const res = await api.dispatch.heartbeat({
          universityId,
          lat: reading.lat,
          lng: reading.lng,
          headingDegrees: reading.headingDegrees,
          speedMps: reading.speedMps,
        });
        if (res.data) setPresence(res.data);
      } catch (err) {
        if (err instanceof ApiError && err.status === 429) {
          telemetryBackoffUntilRef.current = Date.now() + 20_000;
        }
      }
    }, 45_000);

    return () => {
      window.clearInterval(offerInterval);
      window.clearInterval(countdownInterval);
      window.clearInterval(heartbeatInterval);
    };
  }, [presence?.online, session?.user.id, hasLiveDeliveryTrips]);

  // Stream real GPS telemetry strictly while online with an active trip (never fabricates fallback coords)
  useEffect(() => {
    if (!presence?.online || !session || !hasLiveDeliveryTrips) {
      setGpsStatus('idle');
      return;
    }
    const universityId = session.user.universityId ?? DEFAULT_UNIVERSITY_ID;
    let cancelled = false;
    let inFlight = false;
    let lastWatchFixAt = 0;
    let watchId: number | null = null;

    async function pushTelemetry(reading?: CourierGpsReading | null) {
      if (cancelled || inFlight) return;
      const now = Date.now();
      if (now < telemetryBackoffUntilRef.current || now - lastLocationPingAtRef.current < 5_000) {
        return;
      }
      inFlight = true;
      try {
        let sample = reading ?? null;
        if (!sample) {
          const result = await resolveLiveGps();
          if (cancelled) return;
          if (!result.reading) {
            setGpsStatus(result.reason === 'denied' ? 'denied' : 'unavailable');
            return;
          }
          sample = result.reading;
        }
        lastLocationPingAtRef.current = Date.now();
        const res = await api.dispatch.telemetry({
          universityId,
          lat: sample.lat,
          lng: sample.lng,
          headingDegrees: sample.headingDegrees,
          speedMps: sample.speedMps,
        });
        if (!cancelled) {
          setGpsStatus('live');
          if (res.data) setPresence(res.data);
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 429) {
          telemetryBackoffUntilRef.current = Date.now() + 20_000;
        }
      } finally {
        inFlight = false;
      }
    }

    void pushTelemetry();

    if (typeof navigator !== 'undefined' && navigator.geolocation?.watchPosition) {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          lastWatchFixAt = Date.now();
          const sanitized = sanitizeGpsPosition(pos.coords);
          if (sanitized) {
            void pushTelemetry(sanitized);
          }
        },
        (err) => {
          if (!cancelled) {
            setGpsStatus(err.code === 1 ? 'denied' : 'unavailable');
          }
        },
        { enableHighAccuracy: true, maximumAge: 4_000, timeout: 8_000 },
      );
    }

    // Fallback poll only when watchPosition has not produced a recent fix (avoids concurrent GPS lock contention)
    const fallbackInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() - lastWatchFixAt > 10_000) {
        void pushTelemetry();
      }
    }, 8_000);

    // Keep activeOrders synced so externally cancelled/completed trips immediately stop telemetry
    const activeOrdersSync = window.setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await api.deliveries.runnerActive();
        if (!cancelled && res.data) {
          setActiveOrders(res.data);
        }
      } catch {
        // ignore transient sync error
      }
    }, 15_000);

    return () => {
      cancelled = true;
      window.clearInterval(fallbackInterval);
      window.clearInterval(activeOrdersSync);
      if (watchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [presence?.online, session?.user.id, hasLiveDeliveryTrips]);

  async function handleImageUpload(file: File | undefined, kind: 'id' | 'selfie') {
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await readAndCompressImage(file);
      if (kind === 'id') {
        setIdDocumentUrl(dataUrl);
        setIdFileName(file.name);
      } else {
        setLiveSelfieUrl(dataUrl);
        setSelfieFileName(file.name);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload photo');
    }
  }

  async function handleSubmitKyc(e: FormEvent) {
    e.preventDefault();
    if (!session) return;
    if (!idDocumentUrl.trim() || !liveSelfieUrl.trim()) {
      setError('Please upload both your Ghana Card / National ID photo and a live selfie.');
      return;
    }
    setKycSubmitting(true);
    setError(null);
    try {
      const res = await api.runners.submitKyc({
        universityId: session.user.universityId ?? DEFAULT_UNIVERSITY_ID,
        nationalIdNumber,
        bankCode,
        accountNumber,
        idDocumentUrl,
        liveSelfieUrl,
        guarantorPhone,
        transportMode,
      });
      setKyc(res.data);
      setKycMissing(false);
      setResubmitting(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'KYC submission failed');
    } finally {
      setKycSubmitting(false);
    }
  }

  async function runTripAction(fn: () => Promise<unknown>) {
    setBusyAction(true);
    setError(null);
    try {
      await fn();
      await loadCourierWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusyAction(false);
    }
  }

  if (!session) {
    return <CourierProductShowcase onRequireAuth={onRequireAuth} />;
  }

  if (loading && !kyc && !kycMissing) {
    return (
      <div className="mx-auto max-w-lg space-y-4">
        <div className="h-24 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]" />
        <div className="h-64 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]" />
      </div>
    );
  }

  // State 1: Regular student who has NOT applied to be a courier yet (or editing a rejected application)
  if (kycMissing || resubmitting) {
    return (
      <div className="courier-application">
        <aside className="courier-application__intro">
          <div className="courier-application__intro-top">
            <span className="courier-application__eyebrow">
              <span aria-hidden="true" />
              COURIER ONBOARDING
            </span>
          {resubmitting && (
            <button
              type="button"
              onClick={() => setResubmitting(false)}
                className="courier-application__cancel"
            >
              Cancel
            </button>
          )}
          </div>
          <h1 className="font-display courier-application__title">
            {resubmitting ? 'Update your courier application' : 'Apply as a DIGIYAC courier'}
          </h1>
          <p className="courier-application__intro-copy">
            {resubmitting
              ? 'Update your National ID, payout details, or photos and resubmit for review.'
              : 'Deliver packages across Takoradi and beyond. Submit your details once to unlock the courier workspace and keep 80% per delivery.'}
          </p>
          <div className="courier-application__benefits">
            <div>
              <span aria-hidden="true">01</span>
              <p>
                <strong>One-time verification</strong>
                <small>We’ll review your Ghana Card / National ID and selfie.</small>
              </p>
            </div>
            <div>
              <span aria-hidden="true">02</span>
              <p>
                <strong>Keep 80% per delivery</strong>
                <small>Earn while delivering across Takoradi, Ghana.</small>
              </p>
            </div>
          </div>
          <div className="courier-application__art">
            <img src="/images/hero.jpg" alt="" />
            <span>Local deliveries, made simple.</span>
          </div>
        </aside>

        <section className="courier-application__form-panel" aria-label="Courier application form">
          <div className="courier-application__form-heading">
            <span>APPLICATION FORM</span>
            <h2>Your courier details</h2>
            <p>Have your Ghana Card / National ID, payout details, and two photos ready.</p>
          </div>

          {error && (
            <div role="alert" className="rounded-xl bg-[var(--danger-tint)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger)]">
              {error}
            </div>
          )}

        <form onSubmit={handleSubmitKyc} className="courier-application__form">
          <div>
            <div className="mb-1.5 text-xs font-semibold text-[#0b2230]">How will you deliver?</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(['FOOT', 'BICYCLE', 'SCOOTER', 'BIKE'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTransportMode(mode)}
                  className={`courier-application__transport pressable min-h-10 rounded-xl border py-2 text-xs font-bold ${
                    transportMode === mode
                      ? 'courier-application__transport--selected border-[#7356ed] bg-[#eeeaff] text-[#4c35c8]'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-[#c5bafa]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="kyc-national-id" className="mb-1.5 block text-xs font-semibold text-[#0b2230]">
              Ghana Card / National ID Number
            </label>
            <input
              id="kyc-national-id"
              required
              value={nationalIdNumber}
              onChange={(e) => setNationalIdNumber(e.target.value)}
              placeholder="e.g. GHA-123456789-0"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-[#0b2230] placeholder:text-slate-500 outline-none focus:border-[#7356ed] focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="kyc-bank" className="mb-1.5 block text-xs font-semibold text-[#0b2230]">
                MoMo / Bank
              </label>
              <input
                id="kyc-bank"
                required
                value={bankCode}
                onChange={(e) => setBankCode(e.target.value)}
                placeholder="MTN / GCB"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-[#0b2230] placeholder:text-slate-500 outline-none focus:border-[#7356ed] focus:bg-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="kyc-account" className="mb-1.5 block text-xs font-semibold text-[#0b2230]">
                Payout number / account
              </label>
              <input
                id="kyc-account"
                required
                inputMode="numeric"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="0241234567"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-[#0b2230] placeholder:text-slate-500 outline-none focus:border-[#7356ed] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="kyc-id-file" className="mb-1.5 block text-xs font-semibold text-[#0b2230]">
              Ghana Card / ID photo
            </label>
            <input
              id="kyc-id-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              onChange={(e) => {
                void handleImageUpload(e.target.files?.[0], 'id');
                e.currentTarget.value = '';
              }}
              className="sr-only"
            />
            {idDocumentUrl ? (
              <div className="courier-application__upload-preview flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
                <img
                  src={idDocumentUrl}
                  alt="Ghana Card / ID preview"
                  className="h-14 w-20 shrink-0 rounded-lg border border-slate-200 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-[#0b2230]">
                    {idFileName || 'ID photo uploaded'}
                  </div>
                  <div className="mt-1 flex gap-3 text-[11px] font-semibold">
                    <label htmlFor="kyc-id-file" className="cursor-pointer text-[#4c35c8] hover:underline">
                      Change photo
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setIdDocumentUrl('');
                        setIdFileName('');
                      }}
                      className="text-[var(--danger)] hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <label
                htmlFor="kyc-id-file"
                className="courier-application__upload pressable flex min-h-14 cursor-pointer items-center justify-between rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-3 text-xs font-semibold text-slate-600 transition-colors hover:bg-white"
              >
                <span>Choose Ghana Card / ID photo from device</span>
                <span className="courier-application__upload-action rounded-full bg-[#7356ed] px-3 py-1 text-[11px] font-bold text-white">
                  Upload
                </span>
              </label>
            )}
          </div>

          <div>
            <label htmlFor="kyc-selfie-file" className="mb-1.5 block text-xs font-semibold text-[#0b2230]">
              Live selfie photo
            </label>
            <input
              id="kyc-selfie-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="user"
              onChange={(e) => {
                void handleImageUpload(e.target.files?.[0], 'selfie');
                e.currentTarget.value = '';
              }}
              className="sr-only"
            />
            {liveSelfieUrl ? (
              <div className="courier-application__upload-preview flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
                <img
                  src={liveSelfieUrl}
                  alt="Live selfie preview"
                  className="h-14 w-14 shrink-0 rounded-full border border-slate-200 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-[#0b2230]">
                    {selfieFileName || 'Selfie uploaded'}
                  </div>
                  <div className="mt-1 flex gap-3 text-[11px] font-semibold">
                    <label htmlFor="kyc-selfie-file" className="cursor-pointer text-[#4c35c8] hover:underline">
                      Retake / change
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setLiveSelfieUrl('');
                        setSelfieFileName('');
                      }}
                      className="text-[var(--danger)] hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <label
                htmlFor="kyc-selfie-file"
                className="courier-application__upload pressable flex min-h-14 cursor-pointer items-center justify-between rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-3 text-xs font-semibold text-slate-600 transition-colors hover:bg-white"
              >
                <span>Take or choose a live selfie</span>
                <span className="courier-application__upload-action rounded-full bg-[#7356ed] px-3 py-1 text-[11px] font-bold text-white">
                  Upload
                </span>
              </label>
            )}
          </div>

          <div>
            <label htmlFor="kyc-guarantor" className="mb-1.5 block text-xs font-semibold text-[#0b2230]">
              Guarantor WhatsApp phone
            </label>
            <input
              id="kyc-guarantor"
              required
              type="tel"
              value={guarantorPhone}
              onChange={(e) => setGuarantorPhone(e.target.value)}
              placeholder="+233241234567"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-[#0b2230] placeholder:text-slate-500 outline-none focus:border-[#7356ed] focus:bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={kycSubmitting}
            className="pressable courier-application__submit"
          >
            {kycSubmitting ? 'Submitting application...' : 'Submit courier application'}
          </button>
        </form>
        </section>
      </div>
    );
  }

  // State 2: Applied, waiting for admin verification (or rejected/suspended)
  if (kyc && kyc.kycStatus !== 'APPROVED') {
    return (
      <div className="mx-auto max-w-lg space-y-5 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-extrabold text-[#0b2230]">Courier application status</h1>
            <p className="mt-1 text-sm text-slate-600">
              {kyc.kycStatus === 'PENDING_APPROVAL'
                ? 'Your verification credentials are under review. Your courier workspace unlocks as soon as an admin approves your KYC.'
                : 'Your courier profile is not currently active for deliveries. Contact DIGIYAC support for details.'}
            </p>
          </div>
          <KycStatusBadge status={kyc.kycStatus} />
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
          <div className="flex justify-between">
            <span>National ID</span>
            <span className="font-semibold text-[#0b2230]">{kyc.nationalIdNumber}</span>
          </div>
          <div className="flex justify-between">
            <span>Transport mode</span>
            <span className="font-semibold text-[#0b2230]">{kyc.transportMode}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          {kyc.kycStatus === 'REJECTED' ? (
            <button
              type="button"
              onClick={() => {
                setNationalIdNumber(kyc.nationalIdNumber);
                setTransportMode(kyc.transportMode);
                setResubmitting(true);
              }}
              className="pressable inline-flex min-h-10 items-center rounded-full bg-[#7356ed] px-5 text-xs font-bold text-white hover:bg-[#5d43df]"
            >
              Edit &amp; resubmit KYC
            </button>
          ) : (
            <Link
              to="/send"
              className="pressable inline-flex min-h-10 items-center rounded-full bg-[#7356ed] px-5 text-xs font-bold text-white hover:bg-[#5d43df]"
            >
              Send a package
            </Link>
          )}
          <button
            type="button"
            onClick={() => void loadCourierWorkspace()}
            className="pressable inline-flex min-h-10 items-center rounded-full border border-slate-200 px-5 text-xs font-semibold text-[#0b2230] hover:bg-slate-50"
          >
            Check status
          </button>
        </div>
      </div>
    );
  }

  const debtRatioPct =
    wallet && wallet.debtLimitMinor > 0 && wallet.availableBalanceMinor < 0
      ? Math.min(100, Math.round((Math.abs(wallet.availableBalanceMinor) / wallet.debtLimitMinor) * 100))
      : 0;

  const activeOffers = offers.filter((offer) => Date.parse(offer.expiresAt) > nowMs);
  const topOffer = presence?.online && activeOffers.length > 0 ? activeOffers[0] : null;
  const topOfferSecondsLeft = topOffer
    ? Math.max(0, Math.ceil((Date.parse(topOffer.expiresAt) - nowMs) / 1000))
    : 0;
  const topOfferProgressPct = Math.min(100, Math.max(0, (topOfferSecondsLeft / 20) * 100));
  const topOfferEarningsMinor = topOffer
    ? topOffer.deliveryFeeMinor - Math.floor((topOffer.deliveryFeeMinor * 2000 + 5000) / 10_000)
    : 0;

  async function handleOfferAction(kind: 'accept' | 'decline', offer: DispatchOfferResponse) {
    setOfferAction(kind);
    try {
      await runTripAction(async () => {
        if (kind === 'accept') {
          await api.deliveries.accept(offer.orderId);
        } else {
          await api.dispatch.declineOffer(offer.offerId);
        }
        setOffers((prev) => prev.filter((item) => item.offerId !== offer.offerId));
      });
    } finally {
      setOfferAction(null);
    }
  }

  return (
    <div className="space-y-4">
      {topOffer &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="incoming-offer-title"
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 backdrop-blur-xs sm:items-center"
          >
            <div className="w-full max-w-md overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--bg)] shadow-2xl">
              <div className="h-1.5 w-full bg-[var(--surface-2)]">
                <div
                  className="h-full bg-[#7356ed] transition-[width] duration-1000 ease-linear"
                  style={{ width: `${topOfferProgressPct}%` }}
                />
              </div>

              <div className="space-y-4 p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#7356ed] opacity-75 motion-reduce:animate-none" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#7356ed]" />
                    </span>
                    <span id="incoming-offer-title" className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                      Incoming Delivery Offer
                    </span>
                    {activeOffers.length > 1 && (
                      <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink-muted)] tabular-nums">
                        +{activeOffers.length - 1} more
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 rounded-full bg-[#2b2046] px-2.5 py-1 text-xs font-bold text-white tabular-nums">
                    {topOfferSecondsLeft}s left
                  </span>
                </div>

                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--ink-muted)]">Courier Earnings (80%)</span>
                    <span className="rounded-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink)]">
                      {topOffer.paymentMode === 'ESCROW' ? 'ESCROW' : 'PAY ON DELIVERY'}
                    </span>
                  </div>
                  <div className="font-display mt-1 text-3xl font-extrabold text-[var(--ink)] tabular-nums">
                    {formatMinorCurrency(topOfferEarningsMinor, 'GHS')}
                  </div>
                  <div className="mt-1 text-xs text-[var(--ink-muted)] tabular-nums">
                    Total delivery fee: {formatMinorCurrency(topOffer.deliveryFeeMinor, 'GHS')} ·{' '}
                    {Math.round(topOffer.distanceMeters)}m away
                  </div>
                </div>

                <div className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-xs font-semibold text-[var(--ink-muted)]">Route</span>
                    <span className="text-right font-bold text-[var(--ink)]">
                      {topOffer.pickupLabel} to {topOffer.dropoffLabel}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-xs font-semibold text-[var(--ink-muted)]">Package</span>
                    <span className="text-right text-xs font-semibold text-[var(--ink)]">
                      {topOffer.packageDescription}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-[var(--ink-muted)]">Tracking</span>
                    <span className="text-xs font-semibold text-[var(--ink-muted)] tabular-nums">
                      {topOffer.trackingCode}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => void handleOfferAction('decline', topOffer)}
                    className="pressable hover-surface min-h-12 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--ink)] disabled:opacity-50"
                  >
                    {offerAction === 'decline' ? 'Declining...' : 'Decline'}
                  </button>
                  <button
                    type="button"
                    autoFocus
                    disabled={busyAction}
                    onClick={() => void handleOfferAction('accept', topOffer)}
                    className="pressable min-h-12 rounded-full bg-[#7356ed] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#5d43df] disabled:opacity-50"
                  >
                    {offerAction === 'accept' ? 'Accepting...' : 'Accept delivery'}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
      {error && (
        <div role="alert" className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-tint)] px-3 py-2 text-xs font-medium text-[var(--danger)]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start lg:gap-8">
        <div className="space-y-4 lg:col-span-5">
          {wallet && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--ink-muted)]">Courier Wallet Balance</span>
                <span
                  className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    wallet.cashDeliveriesLocked
                      ? 'bg-[var(--danger-tint)] text-[var(--danger)]'
                      : 'bg-[var(--ok-tint)] text-[var(--ok)]'
                  }`}
                >
                  {wallet.cashDeliveriesLocked ? 'Cash Pings Paused' : 'Eligible for All Trips'}
                </span>
              </div>
              <div className="mt-1 text-2xl font-bold text-[var(--ink)] tabular-nums">
                {formatMinorCurrency(wallet.availableBalanceMinor, wallet.currency)}
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)] tabular-nums">
                <span>Locked: {formatMinorCurrency(wallet.lockedBalanceMinor, wallet.currency)}</span>
                <span>Commission limit: {formatMinorCurrency(-wallet.debtLimitMinor, wallet.currency)}</span>
              </div>
              {debtRatioPct > 0 && (
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                  <div
                    className="h-full rounded-full bg-[var(--warn)]"
                    style={{ width: `${debtRatioPct}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {kyc && (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-[var(--ink)]">
                  {kyc.nationalIdNumber} · {kyc.transportMode}
                </div>
                <div className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                  Tier {kyc.trustTier} · Rating {kyc.ratingAvg}
                </div>
              </div>
              <KycStatusBadge status={kyc.kycStatus} />
            </div>
          )}

          {kyc?.kycStatus === 'APPROVED' && (
            <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--ink)]">Live Dispatch Radar</h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {presence?.online
                      ? 'Online and ready. Receiving nearby 20-second delivery offers.'
                      : 'Go online to share your location and receive live offers.'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={presenceBusy}
                  onClick={() => void handleToggleOnline()}
                  className={`pressable shrink-0 min-h-10 rounded-full px-4 py-2 text-xs font-bold disabled:opacity-50 ${
                    presence?.online
                      ? 'border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-2)]'
                      : 'bg-[#7356ed] text-white hover:bg-[#5d43df]'
                  }`}
                >
                  {presenceBusy ? 'Updating...' : presence?.online ? 'Go offline' : 'Go online'}
                </button>
              </div>

              {presence?.online && hasLiveDeliveryTrips && (
                <div
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 text-[11px] font-semibold ${
                    gpsStatus === 'denied' || gpsStatus === 'unavailable'
                      ? 'bg-[var(--warn-tint)] text-[var(--warn)]'
                      : 'bg-[var(--ok-tint)] text-[var(--ok)]'
                  }`}
                >
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      gpsStatus === 'denied' || gpsStatus === 'unavailable'
                        ? 'bg-[var(--warn)]'
                        : 'bg-[var(--ok)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {gpsStatus === 'denied'
                      ? 'Location permission denied. Enable GPS to share live tracking.'
                      : gpsStatus === 'unavailable'
                        ? 'Waiting for a valid GPS fix on this device.'
                        : 'Live GPS telemetry active for your in-progress delivery'}
                  </span>
                </div>
              )}

              {presence?.online && presence.cashBlocked && (
                <div className="rounded-xl bg-[var(--warn-tint)] px-3 py-2 text-[11px] font-medium text-[var(--warn)]">
                  Pay-on-delivery offers are paused until your commission balance is cleared. Prepaid escrow trips remain active.
                </div>
              )}

              {presence?.online && activeOffers.length > 0 && (
                <div className="space-y-2 border-t border-[var(--border)] pt-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Incoming Offers ({activeOffers.length})
                  </div>
                  {activeOffers.map((offer) => {
                    const secondsLeft = Math.max(0, Math.ceil((Date.parse(offer.expiresAt) - nowMs) / 1000));
                    return (
                      <div
                        key={offer.offerId}
                        className="space-y-2 rounded-xl border border-[#7356ed]/30 bg-[#7356ed]/15 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[var(--ink)] tabular-nums">
                            {formatMinorCurrency(offer.deliveryFeeMinor, 'GHS')} · {offer.paymentMode}
                          </span>
                          <span className="rounded-full bg-[#2b2046] px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                            {secondsLeft}s left
                          </span>
                        </div>
                        <div className="font-semibold text-[var(--ink)]">
                          {offer.pickupLabel} to {offer.dropoffLabel}
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                          <span className="truncate">{offer.packageDescription}</span>
                          <span className="shrink-0 tabular-nums">
                            {offer.trackingCode} · {Math.round(offer.distanceMeters)}m
                          </span>
                        </div>
                        <div className="flex gap-2 pt-0.5">
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => void handleOfferAction('accept', offer)}
                            className="pressable flex-1 rounded-full bg-[#7356ed] py-2 text-xs font-bold text-white hover:bg-[#5d43df] disabled:opacity-50"
                          >
                            {offerAction === 'accept' ? 'Accepting...' : 'Accept delivery'}
                          </button>
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => void handleOfferAction('decline', offer)}
                            className="pressable rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs font-semibold text-[var(--ink)] disabled:opacity-50"
                          >
                            {offerAction === 'decline' ? 'Declining...' : 'Decline'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {kyc?.kycStatus === 'APPROVED' && (
            <TravelerTripsCard universityId={session.user.universityId} />
          )}

          {kyc?.kycStatus === 'APPROVED' && (
            <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
              <h2 className="text-sm font-semibold text-[var(--ink)]">Claim Delivery by Order ID</h2>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={claimOrderId}
                  onChange={(e) => setClaimOrderId(e.target.value)}
                  placeholder="Paste order UUID"
                  className="min-w-0 flex-1 rounded-xl border border-[var(--border)] px-3 py-2 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                />
                <button
                  type="button"
                  disabled={busyAction || !claimOrderId.trim()}
                  onClick={() =>
                    void runTripAction(async () => {
                      await api.deliveries.accept(claimOrderId.trim());
                      setClaimOrderId('');
                    })
                  }
                  className="pressable min-h-10 rounded-full bg-[#7356ed] px-5 py-2 text-xs font-bold text-white hover:bg-[#5d43df] disabled:opacity-50"
                >
                  Claim delivery
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4 lg:col-span-7">
          {activeOrders.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-[var(--ink)]">Active Courier Trips</h2>
              {activeOrders.map((order) => (
                <div key={order.id} className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--ink)]">{order.trackingCode}</div>
                      <div className="text-xs text-[var(--ink-muted)]">
                        {order.pickupLabel} to {order.dropoffLabel}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Link
                        to={`/orders/${order.id}/chat`}
                        className="pressable rounded-full bg-[#7356ed] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#5d43df]"
                      >
                        Chat
                      </Link>
                      <OrderStatusBadge status={order.status} />
                    </div>
                  </div>

                  {order.status === 'ASSIGNED' && (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() =>
                        void runTripAction(async () => {
                          const coords = await resolveCourierCoords();
                          await api.deliveries.arrivePickup(order.id, coords);
                        })
                      }
                      className="pressable min-h-10 w-full rounded-full bg-[#7356ed] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#5d43df]"
                    >
                      Confirm arrival at pickup
                    </button>
                  )}

                  {order.status === 'ARRIVED_PICKUP' && (
                    <div className="space-y-2">
                      <input
                        inputMode="numeric"
                        maxLength={4}
                        value={pickupCodeByOrder[order.id] ?? ''}
                        onChange={(e) => setPickupCodeByOrder((p) => ({ ...p, [order.id]: e.target.value }))}
                        placeholder="4-digit pickup code"
                        className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                      />
                      <input
                        value={photoUrlByOrder[order.id] ?? 'https://cdn.digiyac.app/pickup-proof.jpg'}
                        onChange={(e) => setPhotoUrlByOrder((p) => ({ ...p, [order.id]: e.target.value }))}
                        placeholder="Pickup photo URL"
                        className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                      />
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => {
                          const rawPhotoUrl = (
                            photoUrlByOrder[order.id] ?? 'https://cdn.digiyac.app/pickup-proof.jpg'
                          ).trim();
                          if (!isSafePickupPhotoUrl(rawPhotoUrl)) {
                            setError('Pickup photo URL must start with https:// or be a JPG, PNG, or WebP image.');
                            return;
                          }
                          void runTripAction(() =>
                            api.deliveries.confirmPickup(order.id, {
                              pickupCode: pickupCodeByOrder[order.id] ?? '',
                              pickupPhotoUrl: rawPhotoUrl,
                            }),
                          );
                        }}
                        className="pressable min-h-10 w-full rounded-full bg-[#7356ed] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#5d43df]"
                      >
                        Confirm pickup &amp; start trip
                      </button>
                    </div>
                  )}

                  {order.status === 'IN_TRANSIT' && (
                    <div className="space-y-2">
                      {!order.arrivedDropoffAt && (
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() =>
                            void runTripAction(async () => {
                              const coords = await resolveCourierCoords();
                              await api.deliveries.arriveDropoff(order.id, coords);
                            })
                          }
                          className="pressable hover-surface min-h-10 w-full rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-semibold text-[var(--ink)]"
                        >
                          Mark arrived at drop-off gate
                        </button>
                      )}
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          inputMode="numeric"
                          maxLength={4}
                          autoComplete="one-time-code"
                          value={otpByOrder[order.id] ?? ''}
                          onChange={(e) => setOtpByOrder((p) => ({ ...p, [order.id]: e.target.value }))}
                          placeholder="4-digit recipient OTP"
                          className="min-w-0 flex-1 rounded-xl border border-[var(--border)] px-3 py-2 text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                        />
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() =>
                            void runTripAction(() =>
                              api.deliveries.complete(order.id, { deliveryOtp: otpByOrder[order.id] ?? '' }),
                            )
                          }
                          className="pressable min-h-10 rounded-full bg-[#7356ed] px-5 py-2 text-xs font-bold text-white hover:bg-[#5d43df]"
                        >
                          Verify OTP
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {transactions.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
              <h2 className="text-sm font-semibold text-[var(--ink)]">Recent Ledger Entries</h2>
              <div className="divide-y divide-[var(--border)]">
                {transactions.slice(0, 6).map((tx) => (
                  <div key={tx.postingId} className="flex items-center justify-between gap-3 py-2 text-xs">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[var(--ink)]">{tx.description}</div>
                      <div className="text-[11px] text-[var(--ink-muted)]">{tx.referenceType ?? tx.direction}</div>
                    </div>
                    <div
                      className={`shrink-0 font-semibold tabular-nums ${
                        tx.signedDeltaMinor >= 0 ? 'text-[var(--ok)]' : 'text-[var(--ink)]'
                      }`}
                    >
                      {tx.signedDeltaMinor >= 0 ? '+' : ''}
                      {formatMinorCurrency(tx.signedDeltaMinor, tx.currency)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeOrders.length === 0 && transactions.length === 0 && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center">
              <h2 className="text-sm font-semibold text-[var(--ink)]">No active courier trips yet</h2>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                Once your courier KYC is approved, claimed deliveries and wallet ledger postings will appear here.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
