import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  api,
  ApiError,
  CAMPUS_LANDMARKS,
  DEFAULT_UNIVERSITY_ID,
  formatMinorCurrency,
  GHANA_POPULAR_PLACES,
  type Coordinates,
  type DeliveryOrderResponse,
  type DispatchOfferResponse,
  type RunnerKycResponse,
  type RunnerPresenceResponse,
  type TransportMode,
  type WalletSummaryResponse,
  type WalletTransactionResponse,
} from '@digiyac/shared';
import { CampusMap } from '../components/CampusMap';
import { LocationSearchInput, type SelectedLocation } from '../components/LocationSearchInput';
import { CourierProductShowcase } from '../components/ProductDeviceShowcase';
import { KycStatusBadge, OrderStatusBadge } from '../components/StatusBadge';
import { TravelerTripsCard } from '../components/TravelerTripsCard';
import { useSession } from '../hooks/useSession';
import { subscribeCourierOffers } from '../lib/stompOffers';

interface CourierHubPageProps {
  onRequireAuth: () => void;
}

type WorkspaceTab = 'dispatch' | 'intercity' | 'earnings';

const WORKSPACE_TABS: readonly { id: WorkspaceTab; label: string }[] = [
  { id: 'dispatch', label: 'Dispatch' },
  { id: 'intercity', label: 'Inter-City' },
  { id: 'earnings', label: 'Earnings' },
];

const OFFER_TTL_SECONDS = 20;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_DATA_URL_CHARS = 500_000; // safely below backend ImageUrlValidator 524,288-byte ceiling
const MAX_IMAGE_DIM = 960;
const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const SAFE_RASTER_DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,[a-z0-9+/=\s]+$/i;
const DEFAULT_FALLBACK_LOCATION: SelectedLocation = {
  id: CAMPUS_LANDMARKS[0]?.id ?? 'ttu-central',
  name: CAMPUS_LANDMARKS[0]?.name ?? 'TTU Main Campus',
  coords: CAMPUS_LANDMARKS[0]?.coords ?? { lat: 4.9091148, lng: -1.7564459 },
};

function isSafePickupPhotoUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > MAX_DATA_URL_CHARS) return false;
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
        const attempts: Array<{ maxDim: number; quality: number }> = [
          { maxDim: MAX_IMAGE_DIM, quality: 0.78 },
          { maxDim: 760, quality: 0.65 },
          { maxDim: 560, quality: 0.5 },
        ];
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Unable to process selected image on this device.'));
          return;
        }
        for (const attempt of attempts) {
          const scale = Math.min(1, attempt.maxDim / Math.max(img.width, img.height));
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const encoded = canvas.toDataURL('image/jpeg', attempt.quality);
          if (encoded.length <= MAX_DATA_URL_CHARS) {
            resolve(encoded);
            return;
          }
        }
        reject(new Error('Photo is still too large after compression. Please choose a smaller image.'));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

function formatDistanceLabel(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return 'Nearby';
  if (meters < 1000) return `${Math.max(10, Math.round(meters))}m away`;
  return `${(meters / 1000).toFixed(1)} km away`;
}

function transportRangeLabel(mode?: TransportMode): string {
  switch (mode) {
    case 'FOOT':
      return 'Up to 1.5 km routes';
    case 'BICYCLE':
      return 'Up to 4 km routes';
    case 'SCOOTER':
    case 'BIKE':
      return 'All city routes';
    default:
      return 'Local routes';
  }
}

function getTripStepIndex(status: DeliveryOrderResponse['status']): number {
  if (status === 'ASSIGNED' || status === 'ARRIVED_PICKUP') return 1;
  if (status === 'IN_TRANSIT') return 2;
  if (status === 'DELIVERED') return 3;
  return 0;
}

function buildDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
}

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

function mergeOffers(
  existing: DispatchOfferResponse[],
  incoming: DispatchOfferResponse[],
  now: number,
  dismissedIds: Set<string>,
): DispatchOfferResponse[] {
  const byId = new Map<string, DispatchOfferResponse>();
  for (const item of existing) {
    if (!dismissedIds.has(item.offerId) && Date.parse(item.expiresAt) > now) {
      byId.set(item.offerId, item);
    }
  }
  for (const item of incoming) {
    if (!dismissedIds.has(item.offerId) && Date.parse(item.expiresAt) > now) {
      byId.set(item.offerId, item);
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => Date.parse(a.expiresAt) - Date.parse(b.expiresAt),
  );
}

export function CourierHubPage({ onRequireAuth }: CourierHubPageProps) {
  const session = useSession();
  const sessionUserId = session?.user.id ?? null;
  const sessionUserRole = session?.user.role ?? null;
  const sessionUniversityId = session?.user.universityId ?? DEFAULT_UNIVERSITY_ID;

  const tabIdPrefix = useId();
  const zoneDialogId = useId();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('dispatch');
  const [kyc, setKyc] = useState<RunnerKycResponse | null>(null);
  const [kycMissing, setKycMissing] = useState(false);
  const [resubmitting, setResubmitting] = useState(false);
  const [wallet, setWallet] = useState<WalletSummaryResponse | null>(null);
  const [transactions, setTransactions] = useState<WalletTransactionResponse[]>([]);
  const [activeOrders, setActiveOrders] = useState<DeliveryOrderResponse[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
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
  const [pickupCodeByOrder, setPickupCodeByOrder] = useState<Record<string, string>>({});
  const [photoUrlByOrder, setPhotoUrlByOrder] = useState<Record<string, string>>({});
  const [photoNameByOrder, setPhotoNameByOrder] = useState<Record<string, string>>({});
  const [otpByOrder, setOtpByOrder] = useState<Record<string, string>>({});
  const [busyAction, setBusyAction] = useState(false);
  const [releasingTrip, setReleasingTrip] = useState(false);
  const [confirmReleaseOrderId, setConfirmReleaseOrderId] = useState<string | null>(null);
  const [offerAction, setOfferAction] = useState<'accept' | 'decline' | null>(null);

  // Live dispatch presence, real GPS vs standby radar zone & offers state
  const [presence, setPresence] = useState<RunnerPresenceResponse | null>(null);
  const [offers, setOffers] = useState<DispatchOfferResponse[]>([]);
  const [presenceBusy, setPresenceBusy] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'live' | 'denied' | 'unavailable'>('idle');
  const [liveGpsCoords, setLiveGpsCoords] = useState<Coordinates | null>(null);
  const [radarLocation, setRadarLocation] = useState<SelectedLocation>(DEFAULT_FALLBACK_LOCATION);
  const [radarMode, setRadarMode] = useState<'gps' | 'manual'>('gps');
  const [courierHeading, setCourierHeading] = useState<number | null>(null);
  const [zonePickerOpen, setZonePickerOpen] = useState(false);
  const [mapFocus, setMapFocus] = useState<{ coords: Coordinates; seq: number } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const mountedRef = useRef(true);
  const activeUserIdRef = useRef<string | null>(sessionUserId);
  const workspaceSeqRef = useRef(0);
  const offerPollSeqRef = useRef(0);
  const dismissedOfferIdsRef = useRef<Set<string>>(new Set());
  const lastLocationPingAtRef = useRef(0);
  const telemetryBackoffUntilRef = useRef(0);
  const reverseGeoSeqRef = useRef(0);
  const reverseGeoAbortRef = useRef<AbortController | null>(null);
  const offerBusyRef = useRef(false);
  const acceptingOfferRef = useRef(false);
  const actionBusyRef = useRef(false);
  const presenceOnlineRef = useRef(false);
  const hasLiveDeliveryTripsRef = useRef(false);
  const radarLocationRef = useRef(radarLocation);
  const radarModeRef = useRef(radarMode);
  const zonePopoverRef = useRef<HTMLDivElement | null>(null);
  const zoneTriggerRef = useRef<HTMLButtonElement | null>(null);

  activeUserIdRef.current = sessionUserId;
  radarLocationRef.current = radarLocation;
  radarModeRef.current = radarMode;
  presenceOnlineRef.current = Boolean(presence?.online);

  const hasLiveDeliveryTrips = activeOrders.some(
    (order) =>
      order.status === 'ASSIGNED' ||
      order.status === 'ARRIVED_PICKUP' ||
      order.status === 'IN_TRANSIT',
  );
  hasLiveDeliveryTripsRef.current = hasLiveDeliveryTrips;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      reverseGeoSeqRef.current += 1;
      reverseGeoAbortRef.current?.abort();
      reverseGeoAbortRef.current = null;
    };
  }, []);

  // Close zone selector popover on Escape (unless handled by child combobox), outside click, or Tab focusout
  useEffect(() => {
    if (!zonePickerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        setZonePickerOpen(false);
        zoneTriggerRef.current?.focus();
      }
    };
    const onOutside = (e: MouseEvent | FocusEvent) => {
      if (
        zonePopoverRef.current &&
        e.target instanceof Node &&
        !zonePopoverRef.current.contains(e.target)
      ) {
        setZonePickerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('focusin', onOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('focusin', onOutside);
    };
  }, [zonePickerOpen]);

  const cancelPendingReverseGeocode = useCallback(() => {
    reverseGeoSeqRef.current += 1;
    reverseGeoAbortRef.current?.abort();
    reverseGeoAbortRef.current = null;
  }, []);

  const resolveAndSetAreaName = useCallback(
    (coords: Coordinates, fallbackName: string, capturedUserId: string) => {
      cancelPendingReverseGeocode();
      const controller = new AbortController();
      reverseGeoAbortRef.current = controller;
      const seq = reverseGeoSeqRef.current;

      void api.geo
        .reverseGeocode(coords, controller.signal)
        .then((res) => {
          if (
            !mountedRef.current ||
            activeUserIdRef.current !== capturedUserId ||
            seq !== reverseGeoSeqRef.current ||
            radarModeRef.current !== 'gps' ||
            controller.signal.aborted
          ) {
            return;
          }
          const resolved = res.data;
          const label =
            resolved?.name && resolved.name.toLowerCase() !== 'pinned location'
              ? resolved.city && !resolved.name.toLowerCase().includes(resolved.city.toLowerCase())
                ? `${resolved.name}, ${resolved.city}`
                : resolved.name
              : resolved?.city || fallbackName;
          setRadarLocation({ name: label, coords });
        })
        .catch(() => {
          // Keep existing readable label
        });
    },
    [cancelPendingReverseGeocode],
  );

  const loadCourierWorkspace = useCallback(
    async (silent = false) => {
      const capturedUserId = sessionUserId;
      if (!capturedUserId) return;
      const seq = ++workspaceSeqRef.current;

      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        let currentKyc: RunnerKycResponse | null = null;
        try {
          const kycRes = await api.runners.myKyc();
          if (!mountedRef.current || activeUserIdRef.current !== capturedUserId || seq !== workspaceSeqRef.current) {
            return;
          }
          currentKyc = kycRes.data;
          setKyc(currentKyc);
          setKycMissing(false);
        } catch (kycErr) {
          if (!mountedRef.current || activeUserIdRef.current !== capturedUserId || seq !== workspaceSeqRef.current) {
            return;
          }
          if (kycErr instanceof ApiError && kycErr.status === 404) {
            setKyc(null);
            setKycMissing(true);
          } else {
            throw kycErr;
          }
        }

        if (currentKyc?.kycStatus === 'APPROVED') {
          if (
            sessionUserRole !== 'RUNNER' &&
            sessionUserRole !== 'ADMIN' &&
            sessionUserRole !== 'SUPER_ADMIN'
          ) {
            try {
              await api.auth.refresh();
            } catch {
              // keep existing session if refresh transiently fails
            }
          }
          if (!mountedRef.current || activeUserIdRef.current !== capturedUserId || seq !== workspaceSeqRef.current) {
            return;
          }
          const pollSeq = ++offerPollSeqRef.current;
          const [walletRes, txRes, activeRes, presenceRes, offersRes] = await Promise.all([
            api.wallets.me('GHS'),
            api.wallets.myTransactions('GHS'),
            api.deliveries.runnerActive(),
            api.dispatch.myPresence(sessionUniversityId).catch(() => null),
            api.dispatch.myOffers().catch(() => null),
          ]);
          if (!mountedRef.current || activeUserIdRef.current !== capturedUserId || seq !== workspaceSeqRef.current) {
            return;
          }
          setWallet(walletRes.data);
          setTransactions(txRes.data ?? []);
          const nextActive = activeRes.data ?? [];
          setActiveOrders(nextActive);
          setSelectedOrderId((prev) => {
            if (prev && nextActive.some((o) => o.id === prev)) return prev;
            return nextActive[0]?.id ?? null;
          });
          if (presenceRes?.data) {
            setPresence(presenceRes.data);
          }
          if (offersRes?.data && offerPollSeqRef.current === pollSeq) {
            setOffers((prev) =>
              mergeOffers(prev, offersRes.data ?? [], Date.now(), dismissedOfferIdsRef.current),
            );
          }
        } else {
          setWallet(null);
          setTransactions([]);
          setActiveOrders([]);
          setSelectedOrderId(null);
        }
      } catch (err) {
        if (
          !silent &&
          mountedRef.current &&
          activeUserIdRef.current === capturedUserId &&
          seq === workspaceSeqRef.current
        ) {
          setError(err instanceof Error ? err.message : 'Unable to load courier workspace');
        }
      } finally {
        if (
          !silent &&
          mountedRef.current &&
          activeUserIdRef.current === capturedUserId &&
          seq === workspaceSeqRef.current
        ) {
          setLoading(false);
        }
      }
    },
    [sessionUserId, sessionUserRole, sessionUniversityId],
  );

  // Full user-scoped state reset whenever authenticated user changes or logs out
  useEffect(() => {
    workspaceSeqRef.current += 1;
    offerPollSeqRef.current += 1;
    cancelPendingReverseGeocode();
    dismissedOfferIdsRef.current.clear();
    offerBusyRef.current = false;
    acceptingOfferRef.current = false;
    actionBusyRef.current = false;
    lastLocationPingAtRef.current = 0;
    telemetryBackoffUntilRef.current = 0;

    setActiveTab('dispatch');
    setKyc(null);
    setKycMissing(false);
    setResubmitting(false);
    setWallet(null);
    setTransactions([]);
    setActiveOrders([]);
    setSelectedOrderId(null);
    setError(null);
    setNationalIdNumber('');
    setBankCode('MTN');
    setAccountNumber('');
    setIdDocumentUrl('');
    setIdFileName('');
    setLiveSelfieUrl('');
    setSelfieFileName('');
    setGuarantorPhone('');
    setTransportMode('FOOT');
    setPickupCodeByOrder({});
    setPhotoUrlByOrder({});
    setPhotoNameByOrder({});
    setOtpByOrder({});
    setBusyAction(false);
    setReleasingTrip(false);
    setConfirmReleaseOrderId(null);
    setOfferAction(null);
    setPresence(null);
    setOffers([]);
    setPresenceBusy(false);
    setGpsStatus('idle');
    setLiveGpsCoords(null);
    setRadarLocation(DEFAULT_FALLBACK_LOCATION);
    setRadarMode('gps');
    setCourierHeading(null);
    setZonePickerOpen(false);
    setMapFocus(null);

    if (!sessionUserId) {
      setLoading(false);
      return;
    }
    void loadCourierWorkspace(false);
  }, [sessionUserId, loadCourierWorkspace, cancelPendingReverseGeocode]);

  // Resolve initial device GPS once for Approved couriers so the radar map & zone label reflect reality.
  useEffect(() => {
    if (!sessionUserId || kyc?.kycStatus !== 'APPROVED' || radarModeRef.current !== 'gps') return;
    const capturedUserId = sessionUserId;
    let cancelled = false;
    void resolveLiveGps().then(({ reading, reason }) => {
      if (
        cancelled ||
        !mountedRef.current ||
        activeUserIdRef.current !== capturedUserId ||
        radarModeRef.current !== 'gps'
      ) {
        return;
      }
      if (reading) {
        const coords = { lat: reading.lat, lng: reading.lng };
        setGpsStatus('live');
        setLiveGpsCoords(coords);
        setCourierHeading(reading.headingDegrees);
        setRadarLocation({ name: 'Current GPS location', coords });
        setMapFocus((prev) => ({ coords, seq: (prev?.seq ?? 0) + 1 }));
        resolveAndSetAreaName(coords, 'Current GPS location', capturedUserId);
      } else {
        setGpsStatus(reason === 'denied' ? 'denied' : 'unavailable');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [sessionUserId, kyc?.kycStatus, resolveAndSetAreaName]);

  // Auto-sync KYC status while awaiting admin review
  useEffect(() => {
    if (!sessionUserId || kyc?.kycStatus !== 'PENDING_APPROVAL') return;
    const interval = window.setInterval(() => {
      void loadCourierWorkspace(true);
    }, 5_000);
    const onFocus = () => void loadCourierWorkspace(true);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [sessionUserId, kyc?.kycStatus, loadCourierWorkspace]);

  async function requireRealGpsForDeliveryAction(actionName: string): Promise<Coordinates | null> {
    const { reading, reason } = await resolveLiveGps();
    if (!mountedRef.current) return null;
    if (!reading) {
      setGpsStatus(reason === 'denied' ? 'denied' : 'unavailable');
      setError(`Enable device location access to verify ${actionName}.`);
      return null;
    }
    const coords = { lat: reading.lat, lng: reading.lng };
    setGpsStatus('live');
    setLiveGpsCoords(coords);
    setCourierHeading(reading.headingDegrees);
    return coords;
  }

  async function handleToggleOnline() {
    const capturedUserId = sessionUserId;
    if (!capturedUserId) return;
    setPresenceBusy(true);
    setError(null);
    try {
      if (presence?.online) {
        offerPollSeqRef.current += 1;
        presenceOnlineRef.current = false;
        const res = await api.dispatch.goOffline(sessionUniversityId);
        if (!mountedRef.current || activeUserIdRef.current !== capturedUserId) return;
        setPresence(res.data);
        setOffers([]);
        setGpsStatus('idle');
      } else {
        let coords: Coordinates;
        let heading: number | null = null;
        let speed: number | null = null;

        if (radarModeRef.current === 'manual' && !hasLiveDeliveryTripsRef.current) {
          coords = radarLocationRef.current.coords;
        } else {
          const { reading, reason } = await resolveLiveGps();
          if (!mountedRef.current || activeUserIdRef.current !== capturedUserId) return;
          if (!reading && hasLiveDeliveryTripsRef.current) {
            setGpsStatus(reason === 'denied' ? 'denied' : 'unavailable');
            setError(
              'Enable device location access to go online and share live GPS during active deliveries.',
            );
            return;
          }
          if (radarModeRef.current === 'manual' && !hasLiveDeliveryTripsRef.current) {
            coords = radarLocationRef.current.coords;
          } else if (reading) {
            coords = { lat: reading.lat, lng: reading.lng };
            heading = reading.headingDegrees;
            speed = reading.speedMps;
            setGpsStatus('live');
            setLiveGpsCoords(coords);
            setCourierHeading(heading);
            resolveAndSetAreaName(coords, radarLocationRef.current.name, capturedUserId);
          } else {
            // GPS denied/unavailable while idle: explicitly switch badge to standby Zone instead of pretending GPS
            coords = radarLocationRef.current.coords;
            setRadarMode('manual');
            radarModeRef.current = 'manual';
            setGpsStatus(reason === 'denied' ? 'denied' : 'unavailable');
          }
        }

        const res = await api.dispatch.goOnline({
          universityId: sessionUniversityId,
          lat: coords.lat,
          lng: coords.lng,
          headingDegrees: heading,
          speedMps: speed,
        });
        if (!mountedRef.current || activeUserIdRef.current !== capturedUserId) return;
        lastLocationPingAtRef.current = Date.now();
        presenceOnlineRef.current = Boolean(res.data?.online);
        setPresence(res.data);
        setMapFocus((prev) => ({ coords, seq: (prev?.seq ?? 0) + 1 }));
        const pollSeq = ++offerPollSeqRef.current;
        const offersRes = await api.dispatch.myOffers().catch(() => null);
        if (
          mountedRef.current &&
          activeUserIdRef.current === capturedUserId &&
          offerPollSeqRef.current === pollSeq &&
          offersRes?.data
        ) {
          setOffers((prev) =>
            mergeOffers(prev, offersRes.data ?? [], Date.now(), dismissedOfferIdsRef.current),
          );
        }
      }
    } catch (err) {
      if (mountedRef.current && activeUserIdRef.current === capturedUserId) {
        setError(err instanceof Error ? err.message : 'Unable to update courier availability');
      }
    } finally {
      if (mountedRef.current && activeUserIdRef.current === capturedUserId) {
        setPresenceBusy(false);
      }
    }
  }

  async function handleSelectStandbyZone(next: SelectedLocation) {
    const capturedUserId = sessionUserId;
    if (hasLiveDeliveryTripsRef.current || acceptingOfferRef.current) return;
    cancelPendingReverseGeocode();
    radarModeRef.current = 'manual';
    radarLocationRef.current = next;
    setRadarMode('manual');
    setRadarLocation(next);
    setMapFocus((prev) => ({ coords: next.coords, seq: (prev?.seq ?? 0) + 1 }));
    setZonePickerOpen(false);
    setError(null);

    if (capturedUserId && presenceOnlineRef.current && !hasLiveDeliveryTripsRef.current && !acceptingOfferRef.current) {
      setPresenceBusy(true);
      try {
        const res = await api.dispatch.goOnline({
          universityId: sessionUniversityId,
          lat: next.coords.lat,
          lng: next.coords.lng,
          headingDegrees: null,
          speedMps: null,
        });
        if (!mountedRef.current || activeUserIdRef.current !== capturedUserId) return;
        lastLocationPingAtRef.current = Date.now();
        if (res.data) setPresence(res.data);
        const pollSeq = ++offerPollSeqRef.current;
        const offersRes = await api.dispatch.myOffers().catch(() => null);
        if (
          mountedRef.current &&
          activeUserIdRef.current === capturedUserId &&
          offerPollSeqRef.current === pollSeq &&
          offersRes?.data
        ) {
          setOffers((prev) =>
            mergeOffers(prev, offersRes.data ?? [], Date.now(), dismissedOfferIdsRef.current),
          );
        }
      } catch (err) {
        if (mountedRef.current && activeUserIdRef.current === capturedUserId) {
          setError(err instanceof Error ? err.message : 'Unable to move standby radar zone');
        }
      } finally {
        if (mountedRef.current && activeUserIdRef.current === capturedUserId) {
          setPresenceBusy(false);
        }
      }
    }
  }

  async function handleUseDeviceGpsZone() {
    const capturedUserId = sessionUserId;
    radarModeRef.current = 'gps';
    setRadarMode('gps');
    setZonePickerOpen(false);
    setError(null);
    const { reading, reason } = await resolveLiveGps();
    if (
      !mountedRef.current ||
      activeUserIdRef.current !== capturedUserId ||
      radarModeRef.current !== 'gps'
    ) {
      return;
    }
    if (!reading) {
      setGpsStatus(reason === 'denied' ? 'denied' : 'unavailable');
      setRadarMode('manual');
      radarModeRef.current = 'manual';
      setError('Location access is unavailable on this device. Search and pick a standby zone instead.');
      return;
    }
    const coords = { lat: reading.lat, lng: reading.lng };
    setGpsStatus('live');
    setLiveGpsCoords(coords);
    setCourierHeading(reading.headingDegrees);
    setRadarLocation({ name: 'Current GPS location', coords });
    setMapFocus((prev) => ({ coords, seq: (prev?.seq ?? 0) + 1 }));
    if (capturedUserId) {
      resolveAndSetAreaName(coords, 'Current GPS location', capturedUserId);
    }

    if (capturedUserId && presenceOnlineRef.current) {
      try {
        const res = await api.dispatch.goOnline({
          universityId: sessionUniversityId,
          lat: coords.lat,
          lng: coords.lng,
          headingDegrees: reading.headingDegrees,
          speedMps: reading.speedMps,
        });
        if (!mountedRef.current || activeUserIdRef.current !== capturedUserId) return;
        lastLocationPingAtRef.current = Date.now();
        if (res.data) setPresence(res.data);
        const pollSeq = ++offerPollSeqRef.current;
        const offersRes = await api.dispatch.myOffers().catch(() => null);
        if (
          mountedRef.current &&
          activeUserIdRef.current === capturedUserId &&
          offerPollSeqRef.current === pollSeq &&
          offersRes?.data
        ) {
          setOffers((prev) =>
            mergeOffers(prev, offersRes.data ?? [], Date.now(), dismissedOfferIdsRef.current),
          );
        }
      } catch {
        // non-fatal sync error
      }
    }
  }

  // Live STOMP `/user/queue/offers` subscription + race-safe 2.5s poll + 45s presence heartbeat
  useEffect(() => {
    if (!presence?.online || !sessionUserId) return;
    const capturedUserId = sessionUserId;
    let cancelled = false;

    const unsubOffers = subscribeCourierOffers({
      onOffer: (offer) => {
        if (cancelled || !mountedRef.current || activeUserIdRef.current !== capturedUserId) return;
        offerPollSeqRef.current += 1;
        setOffers((prev) =>
          mergeOffers(prev, [offer], Date.now(), dismissedOfferIdsRef.current),
        );
      },
      onReconnected: () => {
        if (cancelled || !mountedRef.current || activeUserIdRef.current !== capturedUserId) return;
        const pollSeq = ++offerPollSeqRef.current;
        void api.dispatch
          .myOffers()
          .then((res) => {
            if (
              cancelled ||
              !mountedRef.current ||
              activeUserIdRef.current !== capturedUserId ||
              offerPollSeqRef.current !== pollSeq ||
              !presenceOnlineRef.current
            ) {
              return;
            }
            if (res.data) {
              setOffers((prev) =>
                mergeOffers(prev, res.data ?? [], Date.now(), dismissedOfferIdsRef.current),
              );
            }
          })
          .catch(() => {});
      },
    });

    const offerInterval = window.setInterval(async () => {
      if (cancelled || document.visibilityState !== 'visible' || !presenceOnlineRef.current) return;
      const pollSeq = ++offerPollSeqRef.current;
      try {
        const res = await api.dispatch.myOffers();
        if (
          cancelled ||
          !mountedRef.current ||
          activeUserIdRef.current !== capturedUserId ||
          offerPollSeqRef.current !== pollSeq ||
          !presenceOnlineRef.current
        ) {
          return;
        }
        setOffers(mergeOffers([], res.data ?? [], Date.now(), dismissedOfferIdsRef.current));
      } catch {
        // ignore transient polling errors
      }
    }, 2_500);

    const countdownInterval = window.setInterval(() => {
      if (!cancelled) {
        setNowMs(Date.now());
      }
    }, 1_000);

    // Idle presence heartbeat (strictly aborted on offline/user-switch/accept/active-trip)
    const heartbeatInterval = window.setInterval(async () => {
      if (
        cancelled ||
        hasLiveDeliveryTripsRef.current ||
        acceptingOfferRef.current ||
        !presenceOnlineRef.current
      ) {
        return;
      }
      const now = Date.now();
      if (now < telemetryBackoffUntilRef.current || now - lastLocationPingAtRef.current < 15_000) {
        return;
      }
      try {
        let lat: number;
        let lng: number;
        let headingDegrees: number | null = null;
        let speedMps: number | null = null;

        if (radarModeRef.current === 'manual') {
          lat = radarLocationRef.current.coords.lat;
          lng = radarLocationRef.current.coords.lng;
        } else {
          const { reading } = await resolveLiveGps();
          if (
            cancelled ||
            !mountedRef.current ||
            activeUserIdRef.current !== capturedUserId ||
            !presenceOnlineRef.current ||
            hasLiveDeliveryTripsRef.current ||
            acceptingOfferRef.current ||
            radarModeRef.current !== 'gps'
          ) {
            return;
          }
          if (!reading) return;
          lat = reading.lat;
          lng = reading.lng;
          headingDegrees = reading.headingDegrees;
          speedMps = reading.speedMps;
          setLiveGpsCoords({ lat, lng });
        }

        if (
          cancelled ||
          !presenceOnlineRef.current ||
          hasLiveDeliveryTripsRef.current ||
          acceptingOfferRef.current
        ) {
          return;
        }

        lastLocationPingAtRef.current = Date.now();
        const res = await api.dispatch.heartbeat({
          universityId: sessionUniversityId,
          lat,
          lng,
          headingDegrees,
          speedMps,
        });
        if (
          !cancelled &&
          mountedRef.current &&
          activeUserIdRef.current === capturedUserId &&
          presenceOnlineRef.current &&
          res.data
        ) {
          setPresence(res.data);
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 429) {
          telemetryBackoffUntilRef.current = Date.now() + 20_000;
        }
      }
    }, 45_000);

    return () => {
      cancelled = true;
      unsubOffers();
      window.clearInterval(offerInterval);
      window.clearInterval(countdownInterval);
      window.clearInterval(heartbeatInterval);
    };
  }, [presence?.online, sessionUserId, sessionUniversityId]);

  // Stream real GPS telemetry strictly while online with an active trip (never fabricates fallback/manual coords)
  useEffect(() => {
    if (!presence?.online || !sessionUserId || !hasLiveDeliveryTrips) {
      return;
    }
    const capturedUserId = sessionUserId;
    let cancelled = false;
    let inFlight = false;
    let lastWatchFixAt = 0;
    let watchId: number | null = null;
    let resolvedLabelOnce = false;

    // Active delivery locks courier to real GPS mode
    if (radarModeRef.current !== 'gps') {
      radarModeRef.current = 'gps';
      setRadarMode('gps');
    }

    async function pushTelemetry(reading?: CourierGpsReading | null) {
      if (cancelled || inFlight || !presenceOnlineRef.current) return;
      const now = Date.now();
      if (now < telemetryBackoffUntilRef.current || now - lastLocationPingAtRef.current < 5_000) {
        return;
      }
      inFlight = true;
      try {
        let sample = reading ?? null;
        if (!sample) {
          const result = await resolveLiveGps();
          if (cancelled || !mountedRef.current || activeUserIdRef.current !== capturedUserId) return;
          if (!result.reading) {
            setGpsStatus(result.reason === 'denied' ? 'denied' : 'unavailable');
            return;
          }
          sample = result.reading;
        }
        if (cancelled || !presenceOnlineRef.current) return;
        lastLocationPingAtRef.current = Date.now();
        const res = await api.dispatch.telemetry({
          universityId: sessionUniversityId,
          lat: sample.lat,
          lng: sample.lng,
          headingDegrees: sample.headingDegrees,
          speedMps: sample.speedMps,
        });
        if (!cancelled && mountedRef.current && activeUserIdRef.current === capturedUserId) {
          const liveCoords = { lat: sample.lat, lng: sample.lng };
          setGpsStatus('live');
          setLiveGpsCoords(liveCoords);
          setCourierHeading(sample.headingDegrees);
          if (!resolvedLabelOnce) {
            resolvedLabelOnce = true;
            setRadarLocation({ name: 'Live GPS', coords: liveCoords });
            resolveAndSetAreaName(liveCoords, 'Live GPS', capturedUserId);
          } else {
            setRadarLocation((prev) => ({ ...prev, coords: liveCoords }));
          }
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
          if (!cancelled && mountedRef.current && activeUserIdRef.current === capturedUserId) {
            setGpsStatus(err.code === 1 ? 'denied' : 'unavailable');
          }
        },
        { enableHighAccuracy: true, maximumAge: 4_000, timeout: 8_000 },
      );
    }

    const fallbackInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() - lastWatchFixAt > 10_000) {
        void pushTelemetry();
      }
    }, 8_000);

    const activeOrdersSync = window.setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await api.deliveries.runnerActive();
        if (!cancelled && mountedRef.current && activeUserIdRef.current === capturedUserId && res.data) {
          const nextActive = res.data;
          setActiveOrders(nextActive);
          setSelectedOrderId((prev) => {
            if (prev && nextActive.some((o) => o.id === prev)) return prev;
            return nextActive[0]?.id ?? null;
          });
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
  }, [presence?.online, sessionUserId, sessionUniversityId, hasLiveDeliveryTrips, resolveAndSetAreaName]);

  async function handleImageUpload(file: File | undefined, kind: 'id' | 'selfie') {
    if (!file) return;
    const capturedUserId = sessionUserId;
    setError(null);
    try {
      const dataUrl = await readAndCompressImage(file);
      if (!mountedRef.current || activeUserIdRef.current !== capturedUserId) return;
      if (kind === 'id') {
        setIdDocumentUrl(dataUrl);
        setIdFileName(file.name);
      } else {
        setLiveSelfieUrl(dataUrl);
        setSelfieFileName(file.name);
      }
    } catch (err) {
      if (mountedRef.current && activeUserIdRef.current === capturedUserId) {
        setError(err instanceof Error ? err.message : 'Unable to upload photo');
      }
    }
  }

  async function handlePickupProofUpload(orderId: string, file: File | undefined) {
    if (!file) return;
    const capturedUserId = sessionUserId;
    setError(null);
    try {
      const dataUrl = await readAndCompressImage(file);
      if (!mountedRef.current || activeUserIdRef.current !== capturedUserId) return;
      setPhotoUrlByOrder((prev) => ({ ...prev, [orderId]: dataUrl }));
      setPhotoNameByOrder((prev) => ({ ...prev, [orderId]: file.name }));
    } catch (err) {
      if (mountedRef.current && activeUserIdRef.current === capturedUserId) {
        setError(err instanceof Error ? err.message : 'Unable to upload parcel photo');
      }
    }
  }

  async function handleSubmitKyc(e: FormEvent) {
    e.preventDefault();
    const capturedUserId = sessionUserId;
    if (!capturedUserId) return;
    if (!idDocumentUrl.trim() || !liveSelfieUrl.trim()) {
      setError('Please upload both your Ghana Card / National ID photo and a live selfie.');
      return;
    }
    setKycSubmitting(true);
    setError(null);
    try {
      const res = await api.runners.submitKyc({
        universityId: sessionUniversityId,
        nationalIdNumber,
        bankCode,
        accountNumber,
        idDocumentUrl,
        liveSelfieUrl,
        guarantorPhone,
        transportMode,
      });
      if (!mountedRef.current || activeUserIdRef.current !== capturedUserId) return;
      setKyc(res.data);
      setKycMissing(false);
      setResubmitting(false);
    } catch (err) {
      if (mountedRef.current && activeUserIdRef.current === capturedUserId) {
        setError(err instanceof Error ? err.message : 'KYC submission failed');
      }
    } finally {
      if (mountedRef.current && activeUserIdRef.current === capturedUserId) {
        setKycSubmitting(false);
      }
    }
  }

  async function runTripAction(fn: () => Promise<unknown>) {
    if (actionBusyRef.current) return;
    const capturedUserId = sessionUserId;
    actionBusyRef.current = true;
    setBusyAction(true);
    setError(null);
    try {
      await fn();
      if (mountedRef.current && activeUserIdRef.current === capturedUserId) {
        await loadCourierWorkspace(true);
      }
    } catch (err) {
      if (mountedRef.current && activeUserIdRef.current === capturedUserId) {
        setError(err instanceof Error ? err.message : 'Action failed');
      }
    } finally {
      actionBusyRef.current = false;
      if (mountedRef.current && activeUserIdRef.current === capturedUserId) {
        setBusyAction(false);
      }
    }
  }

  const activeOffers = useMemo(
    () =>
      offers.filter(
        (offer) =>
          !dismissedOfferIdsRef.current.has(offer.offerId) && Date.parse(offer.expiresAt) > nowMs,
      ),
    [offers, nowMs],
  );
  const topOffer = presence?.online && activeOffers.length > 0 ? activeOffers[0] : null;
  const topOfferSecondsLeft = topOffer
    ? Math.max(0, Math.ceil((Date.parse(topOffer.expiresAt) - nowMs) / 1000))
    : 0;
  const topOfferProgressPct = Math.min(
    100,
    Math.max(0, (topOfferSecondsLeft / OFFER_TTL_SECONDS) * 100),
  );
  const topOfferEarningsMinor = topOffer
    ? topOffer.deliveryFeeMinor - Math.floor((topOffer.deliveryFeeMinor * 2000 + 5000) / 10_000)
    : 0;

  const selectedOrder = useMemo(() => {
    if (activeOrders.length === 0) return null;
    return activeOrders.find((o) => o.id === selectedOrderId) ?? activeOrders[0];
  }, [activeOrders, selectedOrderId]);

  useEffect(() => {
    setConfirmReleaseOrderId(null);
  }, [selectedOrder?.id, selectedOrder?.status]);

  async function handleOfferAction(kind: 'accept' | 'decline', offer: DispatchOfferResponse) {
    if (offerBusyRef.current || actionBusyRef.current) return;
    const capturedUserId = sessionUserId;
    offerBusyRef.current = true;
    if (kind === 'accept') {
      acceptingOfferRef.current = true;
      setZonePickerOpen(false);
    }
    offerPollSeqRef.current += 1;
    setOfferAction(kind);
    try {
      await runTripAction(async () => {
        try {
          if (kind === 'accept') {
            await api.deliveries.accept(offer.orderId);
            if (mountedRef.current && activeUserIdRef.current === capturedUserId) {
              radarModeRef.current = 'gps';
              setRadarMode('gps');
              setSelectedOrderId(offer.orderId);
              setActiveTab('dispatch');
            }
          } else {
            await api.dispatch.declineOffer(offer.offerId);
          }
          dismissedOfferIdsRef.current.add(offer.offerId);
          offerPollSeqRef.current += 1;
          if (mountedRef.current && activeUserIdRef.current === capturedUserId) {
            setOffers((prev) => prev.filter((item) => item.offerId !== offer.offerId));
          }
        } catch (err) {
          // Immediately clear expired/claimed offers on 404 or 409 so courier is not stuck looking at stale card
          if (err instanceof ApiError && (err.status === 404 || err.status === 409)) {
            dismissedOfferIdsRef.current.add(offer.offerId);
            offerPollSeqRef.current += 1;
            if (mountedRef.current && activeUserIdRef.current === capturedUserId) {
              setOffers((prev) => prev.filter((item) => item.offerId !== offer.offerId));
            }
          }
          throw err;
        }
      });
    } finally {
      offerBusyRef.current = false;
      acceptingOfferRef.current = false;
      if (mountedRef.current && activeUserIdRef.current === capturedUserId) {
        setOfferAction(null);
      }
    }
  }

  function handleWorkspaceTabKeyDown(e: ReactKeyboardEvent<HTMLButtonElement>, idx: number) {
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % WORKSPACE_TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + WORKSPACE_TABS.length) % WORKSPACE_TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = WORKSPACE_TABS.length - 1;
    else return;

    e.preventDefault();
    const nextTab = WORKSPACE_TABS[nextIdx];
    setActiveTab(nextTab.id);
    document.getElementById(`${tabIdPrefix}-tab-${nextTab.id}`)?.focus();
  }

  function selectActiveTrip(order: DeliveryOrderResponse) {
    setSelectedOrderId(order.id);
    const focusCoords =
      order.status === 'IN_TRANSIT'
        ? { lat: order.dropoffLat, lng: order.dropoffLng }
        : { lat: order.pickupLat, lng: order.pickupLng };
    setMapFocus((prev) => ({ coords: focusCoords, seq: (prev?.seq ?? 0) + 1 }));
  }

  function handleTripTabKeyDown(e: ReactKeyboardEvent<HTMLButtonElement>, idx: number) {
    if (activeOrders.length <= 1) return;
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % activeOrders.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + activeOrders.length) % activeOrders.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = activeOrders.length - 1;
    else return;

    e.preventDefault();
    const nextOrder = activeOrders[nextIdx];
    selectActiveTrip(nextOrder);
    document.getElementById(`${tabIdPrefix}-trip-${nextOrder.id}`)?.focus();
  }

  if (!session) {
    return <CourierProductShowcase onRequireAuth={onRequireAuth} />;
  }

  if (loading && !kyc && !kycMissing) {
    return (
      <div className="space-y-4">
        <div className="h-16 rounded-2xl border border-[var(--border)] bg-[var(--surface)] motion-safe:animate-pulse" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="h-[460px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] motion-safe:animate-pulse lg:col-span-7" />
          <div className="h-[460px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] motion-safe:animate-pulse lg:col-span-5" />
        </div>
      </div>
    );
  }

  // State 1: Regular customer who has NOT applied to be a courier yet (or editing a rejected application)
  if (kycMissing || resubmitting) {
    return (
      <div className="courier-application">
        <aside className="courier-application__intro">
          <div className="courier-application__intro-top">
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
              : 'Deliver packages across Ghana on your schedule. Submit your details once to unlock the courier hub and keep 80% per delivery.'}
          </p>
          <div className="courier-application__benefits">
            <div>
              <p>
                <strong>One-time verification</strong>
                <small>We review your Ghana Card / National ID and live selfie.</small>
              </p>
            </div>
            <div>
              <p>
                <strong>Keep 80% per delivery</strong>
                <small>Earn locally or on inter-city trips across Ghana.</small>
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
                className="peer sr-only"
              />
              {idDocumentUrl ? (
                <div className="courier-application__upload-preview flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 peer-focus-visible:ring-2 peer-focus-visible:ring-[#7356ed] peer-focus-visible:ring-offset-2">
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
                  className="courier-application__upload pressable flex min-h-14 cursor-pointer items-center justify-between rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-3 text-xs font-semibold text-slate-600 transition-colors hover:bg-white peer-focus-visible:ring-2 peer-focus-visible:ring-[#7356ed] peer-focus-visible:ring-offset-2"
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
                className="peer sr-only"
              />
              {liveSelfieUrl ? (
                <div className="courier-application__upload-preview flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 peer-focus-visible:ring-2 peer-focus-visible:ring-[#7356ed] peer-focus-visible:ring-offset-2">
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
                  className="courier-application__upload pressable flex min-h-14 cursor-pointer items-center justify-between rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-3 text-xs font-semibold text-slate-600 transition-colors hover:bg-white peer-focus-visible:ring-2 peer-focus-visible:ring-[#7356ed] peer-focus-visible:ring-offset-2"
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
      <div className="mx-auto max-w-lg space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-6 sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-extrabold text-[var(--ink)]">Courier application status</h1>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              {kyc.kycStatus === 'PENDING_APPROVAL'
                ? 'Your verification credentials are under review. Your courier hub unlocks as soon as an admin approves your KYC.'
                : 'Your courier profile is not currently active for deliveries. Contact DIGIYAC support for details.'}
            </p>
          </div>
          <KycStatusBadge status={kyc.kycStatus} />
        </div>

        <div className="space-y-2 border-t border-[var(--border)] pt-4 text-xs text-[var(--ink-muted)]">
          <div className="flex justify-between">
            <span>National ID</span>
            <span className="font-semibold text-[var(--ink)]">{kyc.nationalIdNumber}</span>
          </div>
          <div className="flex justify-between">
            <span>Transport mode</span>
            <span className="font-semibold text-[var(--ink)]">{kyc.transportMode}</span>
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
            className="pressable inline-flex min-h-10 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-2)]"
          >
            Check status
          </button>
        </div>
      </div>
    );
  }

  // State 3: Approved Courier Hub (Map-first Operate workspace)
  const debtRatioPct =
    wallet && wallet.debtLimitMinor > 0 && wallet.availableBalanceMinor < 0
      ? Math.min(100, Math.round((Math.abs(wallet.availableBalanceMinor) / wallet.debtLimitMinor) * 100))
      : 0;

  const dispatchBadgeCount = activeOffers.length + activeOrders.length;

  // Map bindings prioritized by current courier task: Incoming Offer > Selected Active Trip > Standby Radar
  const mapPickupPin = topOffer
    ? { lat: topOffer.pickupLat, lng: topOffer.pickupLng }
    : selectedOrder
      ? { lat: selectedOrder.pickupLat, lng: selectedOrder.pickupLng }
      : undefined;
  const mapDropoffPin = !topOffer && selectedOrder
    ? { lat: selectedOrder.dropoffLat, lng: selectedOrder.dropoffLng }
    : undefined;
  const mapPickupLabel = topOffer
    ? topOffer.pickupLabel
    : selectedOrder
      ? selectedOrder.pickupLabel
      : undefined;
  const mapDropoffLabel = !topOffer && selectedOrder ? selectedOrder.dropoffLabel : undefined;
  // Never render a manual/fallback pin as live courier GPS while an active delivery is in progress
  const mapCourierPin = hasLiveDeliveryTrips
    ? liveGpsCoords
    : radarMode === 'gps'
      ? liveGpsCoords ?? radarLocation.coords
      : radarLocation.coords;
  const mapCenter = mapPickupPin ?? mapCourierPin ?? radarLocation.coords;
  const mapCourierEtaLabel = topOffer
    ? formatDistanceLabel(topOffer.distanceMeters)
    : presence?.online
      ? '15 km radar'
      : 'Offline';

  const selectedOrderStep = selectedOrder ? getTripStepIndex(selectedOrder.status) : 0;
  const selectedOrderNavCoords = selectedOrder
    ? selectedOrder.status === 'IN_TRANSIT'
      ? { lat: selectedOrder.dropoffLat, lng: selectedOrder.dropoffLng, label: 'Drop-off' }
      : { lat: selectedOrder.pickupLat, lng: selectedOrder.pickupLng, label: 'Pickup' }
    : null;
  const selectedPickupPhoto = selectedOrder ? photoUrlByOrder[selectedOrder.id] ?? '' : '';
  const selectedPickupCode = selectedOrder ? pickupCodeByOrder[selectedOrder.id] ?? '' : '';
  const selectedDeliveryOtp = selectedOrder ? otpByOrder[selectedOrder.id] ?? '' : '';

  return (
    <div className="space-y-4">
      {/* Top Command Bar */}
      <header className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Segmented Workspace Tabs (WAI-ARIA compliant) */}
        <div
          role="tablist"
          aria-label="Courier workspace sections"
          className="inline-flex w-full items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 sm:w-auto"
        >
          {WORKSPACE_TABS.map((tab, idx) => {
            const isSelected = activeTab === tab.id;
            const count = tab.id === 'dispatch' ? dispatchBadgeCount : 0;
            return (
              <button
                key={tab.id}
                id={`${tabIdPrefix}-tab-${tab.id}`}
                role="tab"
                type="button"
                tabIndex={isSelected ? 0 : -1}
                aria-selected={isSelected}
                aria-controls={`${tabIdPrefix}-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleWorkspaceTabKeyDown(e, idx)}
                className={`pressable inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition-colors sm:flex-initial ${
                  isSelected
                    ? 'bg-[#7356ed] text-white'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <span>{tab.label}</span>
                {count > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                      isSelected
                        ? 'bg-[#2b2046] text-white'
                        : 'bg-[var(--brand-tint)] text-[var(--brand-ink)]'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Radar Zone + Wallet Snapshot + Online Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          {/* Active Radar Zone Trigger */}
          <div ref={zonePopoverRef} className="relative">
            <button
              ref={zoneTriggerRef}
              type="button"
              disabled={hasLiveDeliveryTrips}
              aria-expanded={zonePickerOpen}
              aria-controls={zonePickerOpen ? zoneDialogId : undefined}
              onClick={() => setZonePickerOpen((open) => !open)}
              title={
                hasLiveDeliveryTrips
                  ? 'Live GPS is locked while an active delivery is in progress'
                  : 'View or change your 15 km dispatch radar zone'
              }
              className="pressable inline-flex min-h-10 max-w-[230px] items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-2)] disabled:cursor-not-allowed disabled:opacity-75"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0 text-[var(--brand-ink)]">
                <path
                  d="M12 21s7-5.8 7-11a7 7 0 1 0-14 0c0 5.2 7 11 7 11Z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="2" />
              </svg>
              <span className="truncate">{radarLocation.name}</span>
              <span className="shrink-0 rounded-full bg-[var(--brand-tint)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--brand-ink)]">
                {radarMode === 'gps' ? 'GPS' : 'Zone'}
              </span>
            </button>

            {zonePickerOpen && !hasLiveDeliveryTrips && (
              <div
                id={zoneDialogId}
                role="dialog"
                aria-label="Standby radar zone"
                className="fixed inset-x-4 top-24 z-40 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 shadow-[0_18px_40px_-14px_rgba(11,34,48,0.28)] sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-80"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-bold text-[var(--ink)]">Standby radar zone (15 km)</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setZonePickerOpen(false);
                      zoneTriggerRef.current?.focus();
                    }}
                    aria-label="Close zone picker"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                  >
                    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    </svg>
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                  Orders with pickups within 15 km of this point are offered to you while online.
                </p>

                <div className="mt-3">
                  <LocationSearchInput
                    label="Standby radar zone"
                    value={radarLocation}
                    onChange={(next) => void handleSelectStandbyZone(next)}
                    biasCoords={radarLocation.coords}
                    placeholder="Search Accra, Takoradi, Kumasi..."
                    markerShape="circle"
                  />
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {GHANA_POPULAR_PLACES.slice(0, 5).map((place) => (
                    <button
                      key={place.id}
                      type="button"
                      onClick={() =>
                        void handleSelectStandbyZone({
                          id: place.id,
                          name: place.name,
                          coords: place.coords,
                        })
                      }
                      className="pressable rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink)] hover:border-[#7356ed] hover:text-[var(--brand-ink)]"
                    >
                      {place.name}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => void handleUseDeviceGpsZone()}
                  className="pressable mt-3 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--brand-ink)] hover:bg-[var(--surface-2)]"
                >
                  Use live device GPS
                </button>
              </div>
            )}
          </div>

          {/* Compact Wallet Pill */}
          {wallet && (
            <button
              type="button"
              onClick={() => setActiveTab('earnings')}
              className="pressable hidden min-h-10 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-bold text-[var(--ink)] tabular-nums hover:bg-[var(--surface-2)] md:inline-flex"
            >
              <span>{formatMinorCurrency(wallet.availableBalanceMinor, wallet.currency)}</span>
              <span
                className={`h-2 w-2 rounded-full ${
                  wallet.cashDeliveriesLocked ? 'bg-[var(--danger)]' : 'bg-[var(--ok)]'
                }`}
                aria-hidden="true"
              />
            </button>
          )}

          {/* Global Online / Offline Toggle */}
          <button
            type="button"
            disabled={presenceBusy}
            onClick={() => void handleToggleOnline()}
            className={`pressable inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-xs font-bold transition-colors disabled:opacity-55 ${
              presence?.online
                ? 'border border-[var(--ok)]/35 bg-[var(--ok-tint)] text-[var(--ok)] hover:bg-[var(--ok)]/15'
                : 'bg-[#7356ed] text-white hover:bg-[#5d43df]'
            }`}
          >
            <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
              {presence?.online && (
                <span className="absolute inline-flex h-full w-full rounded-full bg-[var(--ok)] opacity-70 motion-safe:animate-ping" />
              )}
              <span
                className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                  presence?.online ? 'bg-[var(--ok)]' : 'bg-white'
                }`}
              />
            </span>
            <span>
              {presenceBusy ? 'Updating...' : presence?.online ? 'Online · Go offline' : 'Go online'}
            </span>
          </button>
        </div>
      </header>

      {/* Non-blocking Incoming Offer Banner when viewing another tab */}
      {topOffer && activeTab !== 'dispatch' && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#7356ed]/40 bg-[var(--brand-tint)] px-4 py-3"
        >
          <div className="min-w-0">
            <div className="text-xs font-bold text-[var(--brand-ink)] tabular-nums">
              Incoming delivery offer · {topOfferSecondsLeft}s left ·{' '}
              {formatMinorCurrency(topOfferEarningsMinor, 'GHS')} earnings
            </div>
            <div className="truncate text-xs text-[var(--ink)]">
              {topOffer.pickupLabel} to {topOffer.dropoffLabel}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('dispatch')}
            className="pressable min-h-9 rounded-full bg-[#7356ed] px-4 text-xs font-bold text-white hover:bg-[#5d43df]"
          >
            View offer
          </button>
        </div>
      )}

      {/* Inline Error Alert */}
      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-tint)] px-4 py-2.5 text-xs font-semibold text-[var(--danger)]"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="inline-flex min-h-8 shrink-0 items-center rounded px-2 hover:bg-[var(--danger)]/15"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: DISPATCH (Map-First Operate Split) */}
      {activeTab === 'dispatch' && (
        <div
          id={`${tabIdPrefix}-panel-dispatch`}
          role="tabpanel"
          aria-labelledby={`${tabIdPrefix}-tab-dispatch`}
          className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start"
        >
          {/* Left: Live Map Canvas */}
          <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] lg:col-span-7">
            <div className="pointer-events-none absolute top-3 left-3 z-10 flex max-w-[calc(100%-6rem)] items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg)]/95 px-3 py-1.5 text-xs font-semibold text-[var(--ink)] shadow-sm backdrop-blur-sm">
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${
                  topOffer
                    ? 'bg-[#7356ed]'
                    : presence?.online
                      ? 'bg-[var(--ok)]'
                      : 'bg-[var(--ink-muted)]'
                }`}
              />
              <span className="truncate">
                {topOffer
                  ? `Incoming offer · ${topOfferSecondsLeft}s left`
                  : selectedOrder
                    ? `Trip ${selectedOrder.trackingCode} · ${selectedOrder.pickupLabel}`
                    : presence?.online
                      ? `Scanning 15 km around ${radarLocation.name}`
                      : `Offline · ${radarLocation.name}`}
              </span>
            </div>

            <CampusMap
              center={mapCenter}
              pickupPin={mapPickupPin}
              dropoffPin={mapDropoffPin}
              courierPin={mapCourierPin}
              courierHeading={courierHeading}
              courierEtaLabel={mapCourierEtaLabel}
              pickupLabel={mapPickupLabel}
              dropoffLabel={mapDropoffLabel}
              landmarks={GHANA_POPULAR_PLACES}
              focusRequest={mapFocus}
              heightClass="h-[340px] sm:h-[440px] lg:h-[580px]"
            />
          </div>

          {/* Right: Focused Action Panel */}
          <div className="space-y-4 lg:col-span-5">
            {/* Priority 1: Live Incoming Offer Card */}
            {topOffer ? (
              <section
                aria-label="Incoming delivery offer"
                className="overflow-hidden rounded-2xl border border-[#7356ed]/45 bg-[var(--bg)]"
              >
                <div className="h-1.5 w-full overflow-hidden bg-[var(--surface-2)]">
                  <div
                    className="h-full w-full origin-left bg-[#7356ed] motion-safe:transition-transform duration-1000 ease-linear"
                    style={{ transform: `scaleX(${topOfferProgressPct / 100})` }}
                  />
                </div>

                <div className="space-y-4 p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                        <span className="absolute inline-flex h-full w-full rounded-full bg-[#7356ed] opacity-75 motion-safe:animate-ping" />
                        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#7356ed]" />
                      </span>
                      <h2 className="text-sm font-bold text-[var(--ink)]">Incoming delivery offer</h2>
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

                  <div className="flex items-end justify-between gap-3 rounded-xl bg-[var(--surface)] p-3.5">
                    <div>
                      <div className="text-[11px] font-semibold text-[var(--ink-muted)]">
                        Your earnings (80%)
                      </div>
                      <div className="mt-0.5 text-3xl font-extrabold tracking-tight text-[var(--ink)] tabular-nums">
                        {formatMinorCurrency(topOfferEarningsMinor, 'GHS')}
                      </div>
                      <div className="mt-1 text-xs text-[var(--ink-muted)] tabular-nums">
                        {formatDistanceLabel(topOffer.distanceMeters)} · Fee{' '}
                        {formatMinorCurrency(topOffer.deliveryFeeMinor, 'GHS')}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        topOffer.paymentMode === 'ESCROW'
                          ? 'bg-[var(--ok-tint)] text-[var(--ok)]'
                          : 'bg-[var(--surface-2)] text-[var(--ink)]'
                      }`}
                    >
                      {topOffer.paymentMode === 'ESCROW' ? 'Escrow paid' : 'Pay on delivery'}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full border-2 border-[var(--ink)] bg-[var(--bg)]" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="text-[11px] text-[var(--ink-muted)]">Pickup</div>
                        <div className="font-bold text-[var(--ink)]">{topOffer.pickupLabel}</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <span className="mt-1 h-2.5 w-2.5 shrink-0 border-2 border-[#7356ed] bg-[var(--bg)]" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="text-[11px] text-[var(--ink-muted)]">Drop-off</div>
                        <div className="font-bold text-[var(--ink)]">{topOffer.dropoffLabel}</div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-2 text-[11px] text-[var(--ink-muted)]">
                      <span className="truncate">{topOffer.packageDescription}</span>
                      <span className="shrink-0 font-semibold tabular-nums">{topOffer.trackingCode}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => void handleOfferAction('decline', topOffer)}
                      className="pressable min-h-11 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--surface-2)] disabled:opacity-50"
                    >
                      {offerAction === 'decline' ? 'Declining...' : 'Decline'}
                    </button>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => void handleOfferAction('accept', topOffer)}
                      className="pressable min-h-11 rounded-full bg-[#7356ed] px-4 text-sm font-bold text-white hover:bg-[#5d43df] disabled:opacity-50"
                    >
                      {offerAction === 'accept' ? 'Accepting...' : 'Accept delivery'}
                    </button>
                  </div>
                </div>
              </section>
            ) : (
              /* Standby Radar Status Card */
              <section
                aria-label="Dispatch radar status"
                className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-[var(--ink)]">
                      {presence?.online ? 'Listening for nearby offers' : 'You are offline'}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                      {presence?.online
                        ? `Scanning 15 km around ${radarLocation.name} (${transportRangeLabel(kyc?.transportMode)}). Matching orders appear here automatically.`
                        : 'Go online to share your active zone and receive 20-second delivery offers near you.'}
                    </p>
                  </div>
                </div>

                {presence?.online && hasLiveDeliveryTrips && (
                  <div
                    className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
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
                          : 'Live GPS telemetry streaming to customer'}
                    </span>
                  </div>
                )}

                {presence?.online && presence.cashBlocked && (
                  <div className="rounded-xl bg-[var(--warn-tint)] px-3 py-2 text-xs font-medium text-[var(--warn)]">
                    Pay-on-delivery offers are paused until your commission balance is settled. Prepaid escrow trips remain active.
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {!presence?.online ? (
                    <button
                      type="button"
                      disabled={presenceBusy}
                      onClick={() => void handleToggleOnline()}
                      className="pressable min-h-10 rounded-full bg-[#7356ed] px-5 text-xs font-bold text-white hover:bg-[#5d43df] disabled:opacity-50"
                    >
                      {presenceBusy ? 'Going online...' : 'Go online now'}
                    </button>
                  ) : !hasLiveDeliveryTrips ? (
                    <button
                      type="button"
                      onClick={() => setZonePickerOpen(true)}
                      className="pressable min-h-9 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-2)]"
                    >
                      Switch standby zone
                    </button>
                  ) : null}
                </div>
              </section>
            )}

            {/* Priority 2: Focused Active Delivery Execution */}
            {activeOrders.length > 0 && selectedOrder && (
              <section
                aria-label="Active delivery"
                className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[var(--ink)]">
                    Active delivery {activeOrders.length > 1 ? `(${activeOrders.length})` : ''}
                  </h2>
                  <OrderStatusBadge status={selectedOrder.status} />
                </div>

                {/* Horizontal Trip Switcher when courier has multiple active deliveries */}
                {activeOrders.length > 1 && (
                  <div
                    role="tablist"
                    aria-label="Active deliveries"
                    className="chip-scroll flex items-center gap-2 overflow-x-auto pb-1"
                  >
                    {activeOrders.map((order, idx) => {
                      const active = order.id === selectedOrder.id;
                      return (
                        <button
                          key={order.id}
                          id={`${tabIdPrefix}-trip-${order.id}`}
                          role="tab"
                          type="button"
                          tabIndex={active ? 0 : -1}
                          aria-selected={active}
                          aria-controls={`${tabIdPrefix}-trip-panel`}
                          onClick={() => selectActiveTrip(order)}
                          onKeyDown={(e) => handleTripTabKeyDown(e, idx)}
                          className={`pressable shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold tabular-nums transition-colors ${
                            active
                              ? 'border-[#7356ed] bg-[#7356ed] text-white'
                              : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-2)]'
                          }`}
                        >
                          {order.trackingCode}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div
                  id={`${tabIdPrefix}-trip-panel`}
                  role={activeOrders.length > 1 ? 'tabpanel' : undefined}
                  aria-labelledby={
                    activeOrders.length > 1 ? `${tabIdPrefix}-trip-${selectedOrder.id}` : undefined
                  }
                  className="space-y-4"
                >
                  {/* 3-Step Visual Delivery Stepper */}
                  <ol className="grid grid-cols-3 gap-2 text-center text-[11px] font-semibold">
                    {[
                      { step: 1, label: 'Pickup' },
                      { step: 2, label: 'In transit' },
                      { step: 3, label: 'Delivered' },
                    ].map((item) => {
                      const done = selectedOrderStep > item.step;
                      const current = selectedOrderStep === item.step;
                      return (
                        <li
                          key={item.step}
                          className={`rounded-lg px-2 py-1.5 ${
                            current
                              ? 'bg-[var(--brand-tint)] font-bold text-[var(--brand-ink)]'
                              : done
                                ? 'bg-[var(--ok-tint)] text-[var(--ok)]'
                                : 'bg-[var(--surface)] text-[var(--ink-muted)]'
                          }`}
                        >
                          {item.step}. {item.label}
                        </li>
                      );
                    })}
                  </ol>

                  {/* Route & Quick Actions (Chat + Navigate) */}
                  <div className="space-y-2 rounded-xl bg-[var(--surface)] p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--ink)] tabular-nums">
                        {selectedOrder.trackingCode}
                      </span>
                      <span className="font-bold text-[var(--ink)] tabular-nums">
                        {formatMinorCurrency(selectedOrder.deliveryFeeMinor, selectedOrder.currency)} ·{' '}
                        {selectedOrder.paymentMode === 'ESCROW' ? 'Escrow' : 'Cash'}
                      </span>
                    </div>
                    <div className="text-[var(--ink)]">
                      <span className="font-semibold">{selectedOrder.pickupLabel}</span>
                      <span className="mx-1.5 text-[var(--ink-muted)]">→</span>
                      <span className="font-semibold">{selectedOrder.dropoffLabel}</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[var(--ink-muted)]">
                      <span>Recipient: {selectedOrder.receiverName}</span>
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/orders/${selectedOrder.id}/chat`}
                          className="pressable inline-flex min-h-8 items-center rounded-full bg-[#7356ed] px-3 text-xs font-bold text-white hover:bg-[#5d43df]"
                        >
                          Chat
                        </Link>
                        {selectedOrderNavCoords && (
                          <a
                            href={buildDirectionsUrl(
                              selectedOrderNavCoords.lat,
                              selectedOrderNavCoords.lng,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="pressable inline-flex min-h-8 items-center rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-2)]"
                          >
                            Navigate ({selectedOrderNavCoords.label})
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Step Action Controls */}
                  {selectedOrder.status === 'ASSIGNED' && (
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => {
                          setConfirmReleaseOrderId(null);
                          void runTripAction(async () => {
                            const coords = await requireRealGpsForDeliveryAction('pickup arrival');
                            if (!coords) return;
                            await api.deliveries.arrivePickup(selectedOrder.id, coords);
                          });
                        }}
                        className="pressable min-h-11 w-full rounded-full bg-[#7356ed] px-4 text-sm font-bold text-white hover:bg-[#5d43df] disabled:opacity-50"
                      >
                        {busyAction ? 'Updating...' : 'Confirm arrival at pickup'}
                      </button>

                      {confirmReleaseOrderId === selectedOrder.id ? (
                        <div
                          role="region"
                          aria-label="Confirm release trip"
                          onKeyDown={(e) => {
                            if (e.key === 'Escape' && !busyAction) {
                              e.preventDefault();
                              setConfirmReleaseOrderId(null);
                            }
                          }}
                          className="space-y-2.5 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-tint)] p-3"
                        >
                          <div className="text-xs leading-relaxed text-[var(--ink)]">
                            <span className="font-bold text-[var(--danger)]">
                              Release this trip to another courier?
                            </span>{' '}
                            The order returns to nearby dispatch immediately.
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => setConfirmReleaseOrderId(null)}
                              className="pressable min-h-10 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface)] disabled:opacity-50"
                            >
                              Keep trip
                            </button>
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => {
                                const targetOrderId = selectedOrder.id;
                                const capturedUserId = sessionUserId;
                                void runTripAction(async () => {
                                  setReleasingTrip(true);
                                  try {
                                    await api.deliveries.release(targetOrderId);
                                    if (mountedRef.current && activeUserIdRef.current === capturedUserId) {
                                      setConfirmReleaseOrderId(null);
                                    }
                                  } finally {
                                    if (mountedRef.current && activeUserIdRef.current === capturedUserId) {
                                      setReleasingTrip(false);
                                    }
                                  }
                                });
                              }}
                              className="pressable min-h-10 rounded-full bg-[#c81e1e] px-3 text-xs font-bold text-white hover:bg-[#9b1c1c] disabled:opacity-50"
                            >
                              {releasingTrip ? 'Releasing...' : 'Confirm release'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => setConfirmReleaseOrderId(selectedOrder.id)}
                          className="pressable min-h-10 w-full rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:border-[var(--danger)]/40 hover:bg-[var(--danger-tint)] hover:text-[var(--danger)] disabled:opacity-50"
                        >
                          Release trip
                        </button>
                      )}
                    </div>
                  )}

                  {selectedOrder.status === 'ARRIVED_PICKUP' && (
                    <div className="space-y-3">
                      <div>
                        <label
                          htmlFor={`pickup-code-${selectedOrder.id}`}
                          className="mb-1 block text-xs font-semibold text-[var(--ink)]"
                        >
                          4-digit sender pickup code
                        </label>
                        <input
                          id={`pickup-code-${selectedOrder.id}`}
                          inputMode="numeric"
                          maxLength={4}
                          value={selectedPickupCode}
                          onChange={(e) =>
                            setPickupCodeByOrder((p) => ({
                              ...p,
                              [selectedOrder.id]: e.target.value.replace(/\D/g, '').slice(0, 4),
                            }))
                          }
                          placeholder="Enter 4-digit code"
                          className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm font-semibold tracking-widest text-[var(--ink)] placeholder:tracking-normal placeholder:font-normal placeholder:text-[var(--ink-muted)] outline-none focus:border-[#7356ed]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`pickup-photo-${selectedOrder.id}`}
                          className="mb-1 block text-xs font-semibold text-[var(--ink)]"
                        >
                          Parcel pickup photo
                        </label>
                        <input
                          id={`pickup-photo-${selectedOrder.id}`}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          capture="environment"
                          onChange={(e) => {
                            void handlePickupProofUpload(selectedOrder.id, e.target.files?.[0]);
                            e.currentTarget.value = '';
                          }}
                          className="peer sr-only"
                        />
                        {selectedPickupPhoto ? (
                          <div className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 peer-focus-visible:ring-2 peer-focus-visible:ring-[#7356ed] peer-focus-visible:ring-offset-2">
                            <img
                              src={selectedPickupPhoto}
                              alt="Parcel pickup proof"
                              className="h-12 w-16 shrink-0 rounded-lg border border-[var(--border)] object-cover"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-semibold text-[var(--ink)]">
                                {photoNameByOrder[selectedOrder.id] || 'Parcel photo attached'}
                              </div>
                              <div className="mt-1 flex gap-3 text-[11px] font-semibold">
                                <label
                                  htmlFor={`pickup-photo-${selectedOrder.id}`}
                                  className="cursor-pointer text-[var(--brand-ink)] hover:underline"
                                >
                                  Retake
                                </label>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPhotoUrlByOrder((p) => {
                                      const next = { ...p };
                                      delete next[selectedOrder.id];
                                      return next;
                                    });
                                    setPhotoNameByOrder((p) => {
                                      const next = { ...p };
                                      delete next[selectedOrder.id];
                                      return next;
                                    });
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
                            htmlFor={`pickup-photo-${selectedOrder.id}`}
                            className="pressable flex min-h-12 cursor-pointer items-center justify-between rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--ink-muted)] hover:border-[#7356ed] hover:text-[var(--ink)] peer-focus-visible:ring-2 peer-focus-visible:ring-[#7356ed] peer-focus-visible:ring-offset-2"
                          >
                            <span>Take or upload parcel photo</span>
                            <span className="rounded-full bg-[#7356ed] px-3 py-1 text-[11px] font-bold text-white">
                              Add photo
                            </span>
                          </label>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={busyAction || selectedPickupCode.length < 4 || !selectedPickupPhoto}
                        onClick={() => {
                          if (!isSafePickupPhotoUrl(selectedPickupPhoto)) {
                            setError('Please attach a valid JPG, PNG, or WebP parcel photo.');
                            return;
                          }
                          void runTripAction(() =>
                            api.deliveries.confirmPickup(selectedOrder.id, {
                              pickupCode: selectedPickupCode,
                              pickupPhotoUrl: selectedPickupPhoto,
                            }),
                          );
                        }}
                        className="pressable min-h-11 w-full rounded-full bg-[#7356ed] px-4 text-sm font-bold text-white hover:bg-[#5d43df] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {busyAction ? 'Confirming...' : 'Confirm pickup & start trip'}
                      </button>
                    </div>
                  )}

                  {selectedOrder.status === 'IN_TRANSIT' && (
                    <div className="space-y-3">
                      {!selectedOrder.arrivedDropoffAt && (
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() =>
                            void runTripAction(async () => {
                              const coords = await requireRealGpsForDeliveryAction('drop-off arrival');
                              if (!coords) return;
                              await api.deliveries.arriveDropoff(selectedOrder.id, coords);
                            })
                          }
                          className="pressable min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--ink)] hover:bg-[var(--surface-2)] disabled:opacity-50"
                        >
                          Mark arrived at drop-off gate
                        </button>
                      )}

                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          inputMode="numeric"
                          maxLength={4}
                          autoComplete="one-time-code"
                          aria-label="4-digit recipient OTP"
                          value={selectedDeliveryOtp}
                          onChange={(e) =>
                            setOtpByOrder((p) => ({
                              ...p,
                              [selectedOrder.id]: e.target.value.replace(/\D/g, '').slice(0, 4),
                            }))
                          }
                          placeholder="4-digit recipient OTP"
                          className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm font-semibold tracking-widest text-[var(--ink)] placeholder:tracking-normal placeholder:font-normal placeholder:text-[var(--ink-muted)] outline-none focus:border-[#7356ed]"
                        />
                        <button
                          type="button"
                          disabled={busyAction || selectedDeliveryOtp.length < 4}
                          onClick={() =>
                            void runTripAction(() =>
                              api.deliveries.complete(selectedOrder.id, {
                                deliveryOtp: selectedDeliveryOtp,
                              }),
                            )
                          }
                          className="pressable min-h-11 rounded-full bg-[#7356ed] px-5 text-sm font-bold text-white hover:bg-[#5d43df] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {busyAction ? 'Verifying...' : 'Complete delivery'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: INTER-CITY RELAY */}
      {activeTab === 'intercity' && (
        <div
          id={`${tabIdPrefix}-panel-intercity`}
          role="tabpanel"
          aria-labelledby={`${tabIdPrefix}-tab-intercity`}
          className="mx-auto max-w-2xl"
        >
          <TravelerTripsCard universityId={session.user.universityId} />
        </div>
      )}

      {/* TAB 3: EARNINGS & LEDGER */}
      {activeTab === 'earnings' && (
        <div
          id={`${tabIdPrefix}-panel-earnings`}
          role="tabpanel"
          aria-labelledby={`${tabIdPrefix}-tab-earnings`}
          className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start"
        >
          <div className="space-y-4 lg:col-span-5">
            {wallet && (
              <section
                aria-label="Courier wallet balance"
                className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold text-[var(--ink-muted)]">Courier wallet balance</h2>
                  <span
                    className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      wallet.cashDeliveriesLocked
                        ? 'bg-[var(--danger-tint)] text-[var(--danger)]'
                        : 'bg-[var(--ok-tint)] text-[var(--ok)]'
                    }`}
                  >
                    {wallet.cashDeliveriesLocked ? 'Cash pings paused' : 'Eligible for all trips'}
                  </span>
                </div>

                <div className="text-3xl font-extrabold tracking-tight text-[var(--ink)] tabular-nums">
                  {formatMinorCurrency(wallet.availableBalanceMinor, wallet.currency)}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)] tabular-nums">
                  <span>Locked: {formatMinorCurrency(wallet.lockedBalanceMinor, wallet.currency)}</span>
                  <span>Commission limit: {formatMinorCurrency(-wallet.debtLimitMinor, wallet.currency)}</span>
                </div>

                {debtRatioPct > 0 && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                    <div
                      className="h-full rounded-full bg-[var(--warn)]"
                      style={{ width: `${debtRatioPct}%` }}
                    />
                  </div>
                )}

                <div className="pt-1">
                  <Link
                    to="/wallet"
                    className="pressable inline-flex min-h-10 w-full items-center justify-center rounded-full bg-[#7356ed] px-4 text-xs font-bold text-white hover:bg-[#5d43df]"
                  >
                    Manage MoMo payouts &amp; top-ups
                  </Link>
                </div>
              </section>
            )}

            {kyc && (
              <section
                aria-label="Courier profile"
                className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[var(--ink)]">Courier profile</h2>
                  <KycStatusBadge status={kyc.kycStatus} />
                </div>
                <dl className="space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--ink-muted)]">Ghana Card / ID</dt>
                    <dd className="font-semibold text-[var(--ink)]">{kyc.nationalIdNumber}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--ink-muted)]">Transport mode</dt>
                    <dd className="font-semibold text-[var(--ink)]">
                      {kyc.transportMode} ({transportRangeLabel(kyc.transportMode)})
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--ink-muted)]">Trust tier &amp; rating</dt>
                    <dd className="font-semibold text-[var(--ink)] tabular-nums">
                      Tier {kyc.trustTier} · ★ {kyc.ratingAvg}
                    </dd>
                  </div>
                </dl>
              </section>
            )}
          </div>

          <section
            aria-label="Recent ledger entries"
            className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5 lg:col-span-7"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--ink)]">Recent ledger entries</h2>
              <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                {transactions.length} {transactions.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>

            {transactions.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--ink-muted)]">
                Completed delivery payouts and commission settlements will appear here.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[var(--border)]">
                {transactions.slice(0, 12).map((tx) => (
                  <div key={tx.postingId} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-[var(--ink)]">{tx.description}</div>
                      <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                        {tx.referenceType ?? tx.direction}
                      </div>
                    </div>
                    <div
                      className={`shrink-0 font-bold tabular-nums ${
                        tx.signedDeltaMinor >= 0 ? 'text-[var(--ok)]' : 'text-[var(--ink)]'
                      }`}
                    >
                      {tx.signedDeltaMinor >= 0 ? '+' : ''}
                      {formatMinorCurrency(tx.signedDeltaMinor, tx.currency)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
