export { applyTheme, getStoredTheme, initializeTheme, updateTheme, type ThemeMode } from './theme';

export type UserRole = 'CUSTOMER' | 'RUNNER' | 'ADMIN' | 'SUPER_ADMIN';

export type AccountTier = 'LIGHT' | 'STANDARD';

export type RunnerKycStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export type TransportMode = 'FOOT' | 'BICYCLE' | 'SCOOTER' | 'BIKE';

export type PaymentMode = 'ESCROW' | 'PAY_ON_DELIVERY';

export type FulfillmentMode = 'ON_DEMAND' | 'CORRIDOR_TRIP';

export type ParcelSize = 'ENVELOPE' | 'SMALL_BOX' | 'MEDIUM_BAG';

export type TravelerTripStatus = 'OPEN' | 'FULL' | 'DEPARTED' | 'COMPLETED' | 'CANCELLED';

export const GHANA_CORRIDOR_CITIES = ['Takoradi', 'Accra', 'Cape Coast', 'Kumasi', 'Tema', 'Tamale'] as const;

export const PARCEL_SIZE_BANDS: Record<
  ParcelSize,
  { label: string; suggestedMinor: number; minMinor: number; maxMinor: number; hint: string }
> = {
  ENVELOPE: {
    label: 'Envelope / Docs',
    suggestedMinor: 2_500,
    minMinor: 1_750,
    maxMinor: 3_250,
    hint: 'Keys, letters, contracts',
  },
  SMALL_BOX: {
    label: 'Small Box',
    suggestedMinor: 4_000,
    minMinor: 2_800,
    maxMinor: 5_200,
    hint: 'Shoes, charger, small parcel',
  },
  MEDIUM_BAG: {
    label: 'Medium Bag',
    suggestedMinor: 6_000,
    minMinor: 4_200,
    maxMinor: 7_800,
    hint: 'Backpack-sized parcel',
  },
};

export type OrderStatus =
  | 'AWAITING_PAYMENT'
  | 'SEARCHING_RUNNER'
  | 'ASSIGNED'
  | 'ARRIVED_PICKUP'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'DISPUTED'
  | 'CANCELLED'
  | 'REFUNDED';

export type PostingDirection = 'DEBIT' | 'CREDIT';

export type LedgerReferenceType =
  | 'ORDER_ESCROW_LOCK'
  | 'ORDER_SETTLEMENT'
  | 'ORDER_ESCROW_REFUND'
  | 'WALLET_TOPUP'
  | 'PAYOUT_HOLD'
  | 'PAYOUT_SETTLED'
  | 'PAYOUT_REVERSED';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface CampusLandmarkPreset {
  id: string;
  name: string;
  zone: string;
  coords: Coordinates;
}

export const DEFAULT_UNIVERSITY_ID = '11111111-1111-1111-1111-111111111111';
export const DEFAULT_CAMPUS_NAME = 'TTU Main Campus';

export const CAMPUS_LANDMARKS: CampusLandmarkPreset[] = [
  { id: 'ttu-central', name: 'TTU Main Campus', zone: 'Central', coords: { lat: 4.9091148, lng: -1.7564459 } },
  { id: 'oduro-block', name: 'Oduro Block', zone: 'Academic', coords: { lat: 4.9097171, lng: -1.756353 } },
  { id: 'ahanta-hall', name: 'Ahanta Hall', zone: 'Hostels', coords: { lat: 4.90699, lng: -1.7552393 } },
  { id: 'nzema-mensah', name: 'Nzema Mensah Hall', zone: 'Hostels', coords: { lat: 4.906844, lng: -1.7546232 } },
  { id: 'prof-duncan-hall', name: 'Prof. Duncan Hall', zone: 'Hostels', coords: { lat: 4.9073162, lng: -1.7540657 } },
  { id: 'university-hall', name: 'University Hall', zone: 'Hostels', coords: { lat: 4.9071706, lng: -1.75569 } },
  { id: 'src-hall', name: 'SRC Hall', zone: 'Campus', coords: { lat: 4.9069352, lng: -1.7549808 } },
  { id: 'engineering', name: 'Faculty of Engineering', zone: 'Academic', coords: { lat: 4.907552, lng: -1.7555028 } },
  { id: 'applied-arts', name: 'Faculty of Applied Arts & Tech', zone: 'Academic', coords: { lat: 4.9080206, lng: -1.7561417 } },
  { id: 'annan-block', name: 'Annan Block', zone: 'Academic', coords: { lat: 4.9098457, lng: -1.7561871 } },
  { id: 'ttu-clinic', name: 'TTU Clinic', zone: 'Campus', coords: { lat: 4.9075364, lng: -1.7554686 } },
];

export const GHANA_POPULAR_PLACES: CampusLandmarkPreset[] = [
  { id: 'accra-osu', name: 'Osu Oxford Street', zone: 'Accra', coords: { lat: 5.556, lng: -0.1819 } },
  { id: 'accra-east-legon', name: 'East Legon', zone: 'Accra', coords: { lat: 5.6358, lng: -0.1552 } },
  { id: 'accra-mall', name: 'Accra Mall', zone: 'Accra', coords: { lat: 5.6221, lng: -0.1731 } },
  { id: 'accra-airport-city', name: 'Airport City', zone: 'Accra', coords: { lat: 5.6052, lng: -0.1732 } },
  { id: 'takoradi-market-circle', name: 'Market Circle', zone: 'Takoradi', coords: { lat: 4.8974, lng: -1.7586 } },
  { id: 'ttu-main', name: 'TTU Main Campus', zone: 'Takoradi', coords: { lat: 4.9091, lng: -1.7564 } },
  { id: 'kumasi-knust', name: 'KNUST Campus', zone: 'Kumasi', coords: { lat: 6.6745, lng: -1.5716 } },
  { id: 'cape-coast-ucc', name: 'University of Cape Coast', zone: 'Cape Coast', coords: { lat: 5.1036, lng: -1.2825 } },
  { id: 'tema-community-1', name: 'Tema Community 1', zone: 'Tema', coords: { lat: 5.6698, lng: -0.0166 } },
  { id: 'tamale-central', name: 'Tamale Central', zone: 'Tamale', coords: { lat: 9.4075, lng: -0.8533 } },
];

export interface PlaceSuggestion {
  id: string;
  name: string;
  subtitle: string;
  lat: number | null;
  lng: number | null;
  city: string | null;
  region: string | null;
  provider: string;
  needsDetails?: boolean;
  category?: string | null;
  digitalAddress?: string | null;
}

export interface ReverseGeocodeResult {
  name: string;
  subtitle: string;
  lat: number;
  lng: number;
  city: string | null;
  region: string | null;
  provider: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
  timestamp: string;
}

export interface UserSummary {
  id: string;
  universityId: string | null;
  fullName: string;
  phone: string;
  email: string | null;
  role: UserRole;
  accountTier: AccountTier;
  suspended: boolean;
  phoneVerified?: boolean;
  emailVerified?: boolean;
}

export type OtpChannel = 'SMS' | 'WHATSAPP' | 'EMAIL';

export type OtpPurpose = 'SIGNUP';

export interface OtpRequestDto {
  channel: OtpChannel;
  purpose: OtpPurpose;
  destination: string;
}

export interface OtpChallengeResponse {
  challengeId: string;
  channel: OtpChannel;
  purpose: OtpPurpose;
  maskedDestination: string;
  expiresAt: string;
  resendAvailableAt: string;
}

export interface OtpVerifyRequest {
  challengeId: string;
  code: string;
}

export interface OtpVerifyResponse {
  verified: boolean;
  channel: OtpChannel;
  maskedDestination: string;
  verificationToken: string;
  verificationExpiresAt: string;
}

export interface AuthTokenResponse {
  accessToken: string;
  expiresInSeconds: number;
  refreshToken?: string | null;
  refreshExpiresInSeconds?: number;
  user: UserSummary;
}

export interface RefreshTokenRequest {
  refreshToken?: string;
}

export interface LogoutRequest {
  refreshToken?: string;
}

export interface PasswordResetRequest {
  identifier: string;
}

export interface PasswordResetConfirmRequest {
  token: string;
  newPassword: string;
}

export interface RegisterUserRequest {
  fullName: string;
  phone: string;
  email: string;
  password: string;
  universityId: string;
  otpVerificationToken?: string;
}

export interface LoginRequest {
  identifier: string;
  password: string;
}

export interface GuestCheckoutRequest {
  fullName: string;
  phone: string;
  universityId?: string;
}

export interface SubmitRunnerKycRequest {
  universityId: string;
  nationalIdNumber: string;
  bankCode: string;
  accountNumber: string;
  idDocumentUrl: string;
  liveSelfieUrl: string;
  guarantorPhone: string;
  transportMode: TransportMode;
}

export interface RunnerKycResponse {
  userId: string;
  universityId: string;
  nationalIdNumber: string;
  transportMode: TransportMode;
  kycStatus: RunnerKycStatus;
  trustTier: number;
  ratingAvg: number;
  online: boolean;
}

export interface AdminRunnerKycView {
  userId: string;
  universityId: string;
  fullName: string;
  phone: string;
  email: string | null;
  nationalIdNumber: string;
  transportMode: TransportMode;
  idDocumentUrl: string;
  liveSelfieUrl: string;
  guarantorPhone: string;
  kycStatus: RunnerKycStatus;
  trustTier: number;
  ratingAvg: number;
  online: boolean;
  createdAt: string;
}

export interface CreateDeliveryOrderRequest {
  universityId: string;
  pickupLandmarkId?: string | null;
  dropoffLandmarkId?: string | null;
  pickupLabel: string;
  dropoffLabel: string;
  pickupLat: number;
  pickupLng: number;
  dropoffLat: number;
  dropoffLng: number;
  receiverName: string;
  receiverPhone: string;
  packageDescription: string;
  paymentMode: PaymentMode;
  prohibitedItemsConfirmed: boolean;
}

export interface DeliveryOrderResponse {
  id: string;
  trackingCode: string;
  universityId: string;
  requesterId: string;
  runnerId: string | null;
  pickupLabel: string;
  dropoffLabel: string;
  pickupLat: number;
  pickupLng: number;
  dropoffLat: number;
  dropoffLng: number;
  receiverName: string;
  packageDescription: string;
  paymentMode: PaymentMode;
  currency: string;
  deliveryFeeMinor: number;
  status: OrderStatus;
  pickupPhotoUrl: string | null;
  arrivedDropoffAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
  prohibitedItemsConfirmed?: boolean;
  prohibitedItemsConfirmedAt?: string | null;
}

export interface OrderCreatedResponse {
  order: DeliveryOrderResponse;
  pickupCode: string;
  deliveryOtp: string;
}

export type TrackingLeg = 'TO_PICKUP' | 'AT_PICKUP' | 'TO_DROPOFF' | 'AT_DROPOFF';

export interface LiveCourierLocationView {
  lat: number;
  lng: number;
  headingDegrees: number | null;
  speedMps: number | null;
  distanceRemainingMeters: number;
  etaMinutes: number;
  estimatedArrivalAt: string;
  leg: TrackingLeg | string;
  updatedAt: string;
}

export interface OrderTrackingUpdateEvent {
  orderId: string;
  trackingCode: string | null;
  status: OrderStatus;
  lat: number | null;
  lng: number | null;
  headingDegrees: number | null;
  speedMps: number | null;
  distanceRemainingMeters: number | null;
  etaMinutes: number | null;
  estimatedArrivalAt: string | null;
  leg: TrackingLeg | string | null;
  updatedAt: string;
}

export interface PublicTrackingResponse {
  trackingCode: string;
  status: OrderStatus;
  paymentMode: PaymentMode;
  pickupLabel: string;
  dropoffLabel: string;
  pickupLat: number;
  pickupLng: number;
  dropoffLat: number;
  dropoffLng: number;
  currency: string;
  deliveryFeeMinor: number;
  waitingTimerStartedAt: string | null;
  deliveredAt: string | null;
  liveCourier?: LiveCourierLocationView | null;
}

export interface GeoLocationRequest {
  lat: number;
  lng: number;
}

export interface ConfirmPickupRequest {
  pickupPhotoUrl: string;
  pickupCode: string;
}

export interface CompleteDeliveryRequest {
  deliveryOtp: string;
}

export interface DisputeOrderRequest {
  reason: string;
}

export type ChatParticipantRole = 'REQUESTER' | 'COURIER' | 'ADMIN';

export interface OrderChatMessageResponse {
  id: string;
  orderId: string;
  trackingCode: string;
  senderId: string;
  senderName: string;
  senderRole: ChatParticipantRole;
  body: string;
  createdAt: string;
}

export interface OrderChatThreadResponse {
  orderId: string;
  trackingCode: string;
  orderStatus: OrderStatus;
  canSend: boolean;
  messages: OrderChatMessageResponse[];
}

export interface SendOrderChatMessageRequest {
  body: string;
}

export interface WalletSummaryResponse {
  userId: string;
  currency: string;
  availableBalanceMinor: number;
  lockedBalanceMinor: number;
  debtLimitMinor: number;
  cashDeliveriesLocked: boolean;
}

export interface WalletTransactionResponse {
  postingId: string;
  ledgerEntryId: string;
  direction: PostingDirection;
  amountMinor: number;
  signedDeltaMinor: number;
  currency: string;
  referenceType: LedgerReferenceType | null;
  referenceId: string | null;
  description: string;
  createdAt: string;
}

export type PaymentPurpose = 'WALLET_TOPUP' | 'ORDER_ESCROW';

export type PaymentChannel = 'MTN_MOMO' | 'TELECEL_CASH' | 'AT_MONEY' | 'CARD';

export type PaystackPaymentStatus =
  | 'INITIALIZED'
  | 'PENDING'
  | 'SUCCESS'
  | 'CREDITED_TO_WALLET'
  | 'FAILED'
  | 'ABANDONED';

export interface InitializePaymentRequest {
  purpose: PaymentPurpose;
  channel: PaymentChannel;
  amountMinor?: number;
  deliveryOrderId?: string;
  email?: string;
  phoneNumber?: string;
}

export interface PaymentTransactionResponse {
  id: string;
  reference: string;
  purpose: PaymentPurpose;
  provider: string;
  channel: PaymentChannel;
  deliveryOrderId: string | null;
  amountMinor: number;
  currency: string;
  status: PaystackPaymentStatus;
  authorizationUrl: string | null;
  accessCode: string | null;
  providerReference: string | null;
  displayText: string | null;
  gatewayResponse: string | null;
  failureReason: string | null;
  ledgerEntryId: string | null;
  verifiedAt: string | null;
  settledAt: string | null;
  createdAt: string;
}

export type PayoutChannel = 'MTN_MOMO' | 'TELECEL_CASH' | 'AT_MONEY';

export type WithdrawalStatus = 'PENDING' | 'PROCESSING' | 'SUCCESS' | 'FAILED' | 'REVERSED';

export interface RegisterPayoutRecipientRequest {
  channel: PayoutChannel;
  accountNumber: string;
  accountName: string;
}

export interface PayoutRecipientResponse {
  id: string;
  channel: PayoutChannel;
  bankCode: string;
  accountNumber: string;
  accountName: string;
  currency: string;
  paystackRecipientCode: string;
  active: boolean;
  createdAt: string;
}

export interface RequestWithdrawalRequest {
  recipientId: string;
  amountMinor: number;
  reason?: string;
}

export interface PayoutWithdrawalResponse {
  id: string;
  reference: string;
  recipientId: string;
  amountMinor: number;
  currency: string;
  status: WithdrawalStatus;
  paystackTransferCode: string | null;
  providerStatus: string | null;
  reason: string | null;
  failureReason: string | null;
  ledgerHoldEntryId: string | null;
  ledgerFinalEntryId: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface PlatformFinanceSnapshot {
  currency: string;
  escrowHeldMinor: number;
  platformRevenueMinor: number;
  gatewayClearingMinor: number;
}

export interface UniversityResponse {
  id: string;
  name: string;
  slug: string;
  currency: string;
  baseFeeMinor: number;
  commissionBps: number;
  debtLimitMinor: number;
  surgeMultiplier: number;
  active: boolean;
  createdAt: string;
}

export interface CampusLandmarkResponse {
  id: string;
  universityId: string;
  name: string;
  zoneCode: string;
  lat: number;
  lng: number;
  active: boolean;
  createdAt: string;
}

export interface CreateUniversityRequest {
  name: string;
  slug: string;
  currency?: string;
  baseFeeMinor?: number;
  commissionBps?: number;
  debtLimitMinor?: number;
  surgeMultiplier?: number;
}

export interface UpdateUniversityPricingRequest {
  baseFeeMinor?: number;
  commissionBps?: number;
  debtLimitMinor?: number;
  surgeMultiplier?: number;
  active?: boolean;
}

export interface CreateLandmarkRequest {
  name: string;
  zoneCode: string;
  lat: number;
  lng: number;
}

export interface RunnerPresenceRequest {
  universityId: string;
  lat: number;
  lng: number;
  headingDegrees?: number | null;
  speedMps?: number | null;
}

export interface RunnerPresenceResponse {
  runnerId: string;
  universityId: string;
  online: boolean;
  cashBlocked: boolean;
  heartbeatExpiresAt: string | null;
}

export interface DispatchOfferResponse {
  offerId: string;
  orderId: string;
  trackingCode: string;
  universityId: string;
  runnerId: string;
  pickupLabel: string;
  dropoffLabel: string;
  packageDescription: string;
  pickupLat: number;
  pickupLng: number;
  paymentMode: PaymentMode;
  deliveryFeeMinor: number;
  distanceMeters: number;
  expiresAt: string;
}

export interface TravelerTripResponse {
  id: string;
  travelerUserId: string;
  travelerName: string;
  universityId: string;
  originCity: string;
  destinationCity: string;
  meetingPoint: string;
  dropoffPoint: string;
  departureAt: string;
  maxParcelSize: ParcelSize;
  totalSlots: number;
  availableSlots: number;
  askingFeeMinor: number;
  currency: string;
  transportNote: string | null;
  status: TravelerTripStatus;
  createdAt: string;
}

export interface CreateTravelerTripRequest {
  universityId: string;
  originCity: string;
  destinationCity: string;
  meetingPoint: string;
  dropoffPoint: string;
  departureAt: string;
  maxParcelSize: ParcelSize;
  totalSlots: number;
  askingFeeMinor: number;
  transportNote?: string;
}

export interface BookCorridorTripRequest {
  receiverName: string;
  receiverPhone: string;
  packageDescription: string;
  parcelSize: ParcelSize;
  prohibitedItemsConfirmed: boolean;
}

const SESSION_STORAGE_KEY = 'digiyac.auth.session.v1';
const SESSION_EVENT = 'digiyac:session';
const ORDER_CHAT_STORAGE_PREFIX = 'digiyac.orderChat.v1.';
const SAVED_PLACES_STORAGE_PREFIX = 'digiyac.savedPlaces.v1.';
const UUID_PARAM_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function encodeUuidParam(id: string, label = 'orderId'): string {
  const trimmed = typeof id === 'string' ? id.trim() : '';
  if (!UUID_PARAM_REGEX.test(trimmed)) {
    throw new Error(`Invalid ${label} format`);
  }
  return encodeURIComponent(trimmed);
}

export function getStoredSession(): AuthTokenResponse | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthTokenResponse;
  } catch {
    return null;
  }
}

let sessionEpoch = 0;

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === SESSION_STORAGE_KEY || e.key === null) {
      sessionEpoch += 1;
    }
  });
}

export function saveStoredSession(session: AuthTokenResponse): void {
  sessionEpoch += 1;
  window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  window.dispatchEvent(new CustomEvent(SESSION_EVENT));
}

export function clearStoredSession(): void {
  sessionEpoch += 1;
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (
        key &&
        (key.startsWith(ORDER_CHAT_STORAGE_PREFIX) || key.startsWith(SAVED_PLACES_STORAGE_PREFIX))
      ) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors in restricted browsing contexts
  }
  window.dispatchEvent(new CustomEvent(SESSION_EVENT));
}

export function subscribeSession(listener: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === SESSION_STORAGE_KEY || e.key === null) listener();
  };
  window.addEventListener(SESSION_EVENT, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(SESSION_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function formatMinorCurrency(amountMinor: number, currency = 'GHS'): string {
  const major = amountMinor / 100;
  try {
    return new Intl.NumberFormat('en-GH', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(major);
  } catch {
    return `${currency} ${major.toFixed(2)}`;
  }
}

export function formatDistanceLabel(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '0 m';
  if (meters < 1_000) return `${Math.round(meters)} m`;
  return `${(meters / 1_000).toFixed(1)} km`;
}

export function formatRelativeSignal(isoTimestamp: string, nowMs: number): string {
  const parsed = Date.parse(isoTimestamp);
  if (!Number.isFinite(parsed)) return 'Live signal';
  const elapsedSec = Math.max(0, Math.floor((nowMs - parsed) / 1000));
  if (elapsedSec < 8) return 'Updated just now';
  if (elapsedSec < 60) return `Updated ${elapsedSec}s ago`;
  const mins = Math.floor(elapsedSec / 60);
  return `Updated ${mins}m ago`;
}

export function distanceMeters(a: Coordinates, b: Coordinates): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

export const BASE_DELIVERY_FEE_MINOR = 500;
export const DISTANCE_STEP_METERS = 100;
export const FEE_PER_DISTANCE_STEP_MINOR = 50;

/**
 * Piecewise tapered metro pricing matching backend ADR-0001:
 * 0-1 km: base (GH₵5.00) + GH₵0.50/100m (1 km = GH₵10.00)
 * 1-5 km: +GH₵2.50/km (5 km = GH₵20.00)
 * 5-20 km: +GH₵1.50/km (15 km = GH₵35.00)
 * >20 km: +GH₵1.00/km
 */
export function estimateDeliveryFeeMinor(pickup: Coordinates, dropoff: Coordinates): number {
  const meters = distanceMeters(pickup, dropoff);
  if (meters <= 0) return BASE_DELIVERY_FEE_MINOR;

  const tier1Meters = Math.min(meters, 1_000);
  const tier1Fee = Math.ceil(tier1Meters / 100) * 50;

  const tier2Meters = Math.max(0, Math.min(meters, 5_000) - 1_000);
  const tier2Fee = tier2Meters > 0 ? Math.ceil(tier2Meters / 1_000) * 250 : 0;

  const tier3Meters = Math.max(0, Math.min(meters, 20_000) - 5_000);
  const tier3Fee = tier3Meters > 0 ? Math.ceil(tier3Meters / 1_000) * 150 : 0;

  const tier4Meters = Math.max(0, meters - 20_000);
  const tier4Fee = tier4Meters > 0 ? Math.ceil(tier4Meters / 1_000) * 100 : 0;

  return BASE_DELIVERY_FEE_MINOR + tier1Fee + tier2Fee + tier3Fee + tier4Fee;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface FetchApiOptions extends RequestInit {
  skipSessionClearOn401?: boolean;
  skipAutoRefresh?: boolean;
}

const NON_REFRESHABLE_AUTH_PATHS = [
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/guest',
  '/api/v1/auth/refresh',
  '/api/v1/auth/logout',
  '/api/v1/auth/logout-all',
  '/api/v1/auth/password-reset/',
  '/api/v1/auth/otp/',
  '/api/v1/geo/places/',
];

function isNonRefreshableAuthPath(path: string): boolean {
  return NON_REFRESHABLE_AUTH_PATHS.some((prefix) => path.startsWith(prefix));
}

type RefreshOutcome =
  | { status: 'rotated'; session: AuthTokenResponse }
  | { status: 'invalidated'; message: string; httpStatus: number }
  | { status: 'transient_failure'; message: string; httpStatus: number };

interface InFlightRefresh {
  userId: string;
  startEpoch: number;
  promise: Promise<RefreshOutcome>;
}

let inFlightRefresh: InFlightRefresh | null = null;

async function withCrossTabRefreshLock<T>(work: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request('digiyac-auth-refresh', work);
  }
  return work();
}

async function refreshStoredSession(options: {
  expectedUserId: string;
  failedAccessToken?: string;
  forceRotate?: boolean;
}): Promise<RefreshOutcome> {
  const { expectedUserId, failedAccessToken, forceRotate = false } = options;

  if (
    inFlightRefresh &&
    inFlightRefresh.userId === expectedUserId &&
    inFlightRefresh.startEpoch === sessionEpoch
  ) {
    return inFlightRefresh.promise;
  }

  const startEpoch = sessionEpoch;
  const promise = withCrossTabRefreshLock<RefreshOutcome>(async () => {
    const latest = getStoredSession();
    if (!latest || latest.user.id !== expectedUserId) {
      return { status: 'transient_failure', message: 'Session changed', httpStatus: 401 };
    }
    if (!forceRotate && failedAccessToken && latest.accessToken !== failedAccessToken) {
      return { status: 'rotated', session: latest };
    }

    const refreshTokenToUse = latest.refreshToken ?? null;
    const accessTokenToUse = latest.accessToken;
    const lockEpoch = sessionEpoch;

    try {
      const headers: Record<string, string> = {};
      let body: string | undefined;
      if (refreshTokenToUse) {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify({ refreshToken: refreshTokenToUse });
      } else {
        headers['Authorization'] = `Bearer ${accessTokenToUse}`;
      }

      const response = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        headers,
        body,
      });
      const text = await response.text();
      let payload: ApiResponse<AuthTokenResponse> | null = null;
      try {
        payload = text ? (JSON.parse(text) as ApiResponse<AuthTokenResponse>) : null;
      } catch {
        payload = null;
      }

      // Re-verify storage identity before mutating so cross-tab account switches or logouts are never clobbered.
      const currentAfter = getStoredSession();
      if (
        sessionEpoch !== lockEpoch ||
        !currentAfter ||
        currentAfter.user.id !== expectedUserId ||
        (currentAfter.refreshToken ?? null) !== refreshTokenToUse ||
        currentAfter.accessToken !== accessTokenToUse
      ) {
        return { status: 'transient_failure', message: 'Session superseded', httpStatus: 401 };
      }

      if (!response.ok || !payload?.success || !payload.data?.accessToken) {
        const message = payload?.message || `Request failed (${response.status})`;
        if (response.status === 401 || response.status === 403) {
          clearStoredSession();
          return { status: 'invalidated', message, httpStatus: response.status };
        }
        return { status: 'transient_failure', message, httpStatus: response.status || 503 };
      }

      saveStoredSession(payload.data);
      return { status: 'rotated', session: payload.data };
    } catch {
      return {
        status: 'transient_failure',
        message: 'Network error while refreshing session',
        httpStatus: 503,
      };
    }
  }).finally(() => {
    if (inFlightRefresh?.promise === promise) {
      inFlightRefresh = null;
    }
  });

  inFlightRefresh = { userId: expectedUserId, startEpoch, promise };
  return promise;
}

export async function logoutSession(allDevices = false): Promise<void> {
  const snapshot = getStoredSession();
  // Immediately clear local storage & bump sessionEpoch BEFORE awaiting network calls so
  // in-flight refreshes cannot resurrect the session and another tab's new login cannot be wiped.
  clearStoredSession();

  if (!snapshot?.accessToken && !snapshot?.refreshToken) {
    return;
  }

  const endpoint = allDevices ? '/api/v1/auth/logout-all' : '/api/v1/auth/logout';
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 3000);
  try {
    let status = 401;
    if (snapshot.accessToken) {
      const res = await fetch(endpoint, {
        method: 'POST',
        keepalive: true,
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${snapshot.accessToken}`,
        },
        body:
          !allDevices && snapshot.refreshToken
            ? JSON.stringify({ refreshToken: snapshot.refreshToken })
            : undefined,
      });
      status = res.status;
    }

    // If the 15-min access JWT was already expired, silently exchange the snapshotted refresh token
    // (without touching localStorage) so the server-side refresh family / token_version is still revoked.
    if (status === 401 && snapshot.refreshToken) {
      const rotRes = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: snapshot.refreshToken }),
      });
      if (rotRes.ok) {
        const rotJson = (await rotRes.json().catch(() => null)) as ApiResponse<AuthTokenResponse> | null;
        const freshAccess = rotJson?.data?.accessToken;
        const freshRefresh = rotJson?.data?.refreshToken ?? snapshot.refreshToken;
        if (freshAccess) {
          await fetch(endpoint, {
            method: 'POST',
            keepalive: true,
            signal: controller.signal,
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${freshAccess}`,
            },
            body: !allDevices && freshRefresh ? JSON.stringify({ refreshToken: freshRefresh }) : undefined,
          });
        }
      }
    }
  } catch {
    // Best-effort server revocation; local session is already scrubbed.
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function fetchApi<T>(path: string, init?: FetchApiOptions): Promise<ApiResponse<T>> {
  const session = getStoredSession();
  const requestStartEpoch = sessionEpoch;
  const { skipSessionClearOn401, skipAutoRefresh, ...requestInit } = init ?? {};
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(requestInit.headers as Record<string, string> | undefined),
  };
  const usedAccessToken = !headers['Authorization'] ? session?.accessToken : undefined;
  const usedUserId = usedAccessToken ? session?.user.id : undefined;
  if (usedAccessToken) {
    headers['Authorization'] = `Bearer ${usedAccessToken}`;
  }

  const response = await fetch(path, {
    ...requestInit,
    headers,
  });

  const text = await response.text();
  let payload: ApiResponse<T> | null = null;
  try {
    payload = text ? (JSON.parse(text) as ApiResponse<T>) : null;
  } catch {
    payload = null;
  }

  let attemptedRefreshTransientFailure = false;
  if (
    response.status === 401 &&
    !skipAutoRefresh &&
    usedAccessToken &&
    usedUserId &&
    !isNonRefreshableAuthPath(path) &&
    session?.refreshToken
  ) {
    const outcome = await refreshStoredSession({
      expectedUserId: usedUserId,
      failedAccessToken: usedAccessToken,
    });
    if (outcome.status === 'rotated' && outcome.session.user.id === usedUserId) {
      return fetchApi<T>(path, {
        ...init,
        skipAutoRefresh: true,
        headers: {
          ...(requestInit.headers as Record<string, string> | undefined),
          Authorization: `Bearer ${outcome.session.accessToken}`,
        },
      });
    }
    if (outcome.status === 'transient_failure') {
      attemptedRefreshTransientFailure = true;
    }
  }

  if (!response.ok || !payload?.success) {
    if (
      response.status === 401 &&
      usedAccessToken &&
      usedUserId &&
      !skipSessionClearOn401 &&
      !attemptedRefreshTransientFailure &&
      sessionEpoch === requestStartEpoch
    ) {
      const current = getStoredSession();
      if (current?.accessToken === usedAccessToken && current.user.id === usedUserId) {
        clearStoredSession();
      }
    }
    throw new ApiError(payload?.message || `Request failed (${response.status})`, response.status);
  }
  return payload;
}

export const api = {
  system: {
    ping: () => fetchApi<{ service: string; status: string }>('/api/v1/system/ping'),
  },
  auth: {
    register: (body: RegisterUserRequest) =>
      fetchApi<AuthTokenResponse>('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify(body),
        skipSessionClearOn401: true,
        skipAutoRefresh: true,
      }),
    login: (body: LoginRequest) =>
      fetchApi<AuthTokenResponse>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify(body),
        skipSessionClearOn401: true,
        skipAutoRefresh: true,
      }),
    guest: (body: GuestCheckoutRequest) =>
      fetchApi<AuthTokenResponse>('/api/v1/auth/guest', {
        method: 'POST',
        body: JSON.stringify(body),
        skipSessionClearOn401: true,
        skipAutoRefresh: true,
      }),
    me: () => fetchApi<UserSummary>('/api/v1/auth/me', { skipSessionClearOn401: true }),
    refresh: async (overrideRefreshToken?: string): Promise<ApiResponse<AuthTokenResponse>> => {
      if (overrideRefreshToken) {
        return fetchApi<AuthTokenResponse>('/api/v1/auth/refresh', {
          method: 'POST',
          body: JSON.stringify({ refreshToken: overrideRefreshToken }),
          skipSessionClearOn401: true,
          skipAutoRefresh: true,
        });
      }
      const current = getStoredSession();
      if (!current?.user.id) {
        throw new ApiError('Refresh token or active session is required', 401);
      }
      const outcome = await refreshStoredSession({
        expectedUserId: current.user.id,
        forceRotate: true,
      });
      if (outcome.status === 'rotated') {
        return {
          success: true,
          message: 'Session refreshed',
          data: outcome.session,
          timestamp: new Date().toISOString(),
        };
      }
      throw new ApiError(outcome.message, outcome.httpStatus);
    },
    logout: (refreshToken?: string) => {
      const tokenToUse = refreshToken ?? getStoredSession()?.refreshToken ?? undefined;
      return fetchApi<void>('/api/v1/auth/logout', {
        method: 'POST',
        body: tokenToUse ? JSON.stringify({ refreshToken: tokenToUse }) : undefined,
        skipSessionClearOn401: true,
        skipAutoRefresh: true,
      });
    },
    logoutAll: () =>
      fetchApi<void>('/api/v1/auth/logout-all', {
        method: 'POST',
        skipSessionClearOn401: true,
        skipAutoRefresh: true,
      }),
    requestPasswordReset: (body: PasswordResetRequest) =>
      fetchApi<void>('/api/v1/auth/password-reset/request', {
        method: 'POST',
        body: JSON.stringify(body),
        skipSessionClearOn401: true,
        skipAutoRefresh: true,
      }),
    confirmPasswordReset: (body: PasswordResetConfirmRequest) =>
      fetchApi<void>('/api/v1/auth/password-reset/confirm', {
        method: 'POST',
        body: JSON.stringify(body),
        skipSessionClearOn401: true,
        skipAutoRefresh: true,
      }),
    requestOtp: (body: OtpRequestDto) =>
      fetchApi<OtpChallengeResponse>('/api/v1/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify(body),
        skipSessionClearOn401: true,
        skipAutoRefresh: true,
      }),
    verifyOtp: (body: OtpVerifyRequest) =>
      fetchApi<OtpVerifyResponse>('/api/v1/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify(body),
        skipSessionClearOn401: true,
        skipAutoRefresh: true,
      }),
  },
  geo: {
    searchPlaces: (
      query: string,
      options?: { bias?: Coordinates; limit?: number; sessionToken?: string; signal?: AbortSignal },
    ) => {
      const params = new URLSearchParams({ q: query });
      if (options?.bias) {
        params.set('lat', String(options.bias.lat));
        params.set('lng', String(options.bias.lng));
      }
      if (options?.limit) {
        params.set('limit', String(options.limit));
      }
      if (options?.sessionToken) {
        params.set('sessionToken', options.sessionToken);
      }
      return fetchApi<PlaceSuggestion[]>(`/api/v1/geo/places/search?${params.toString()}`, {
        signal: options?.signal,
        skipSessionClearOn401: true,
        skipAutoRefresh: true,
      });
    },
    getPlaceDetails: (placeId: string, sessionToken?: string, signal?: AbortSignal) => {
      const params = new URLSearchParams({ placeId });
      if (sessionToken) {
        params.set('sessionToken', sessionToken);
      }
      return fetchApi<PlaceSuggestion>(`/api/v1/geo/places/details?${params.toString()}`, {
        signal,
        skipSessionClearOn401: true,
        skipAutoRefresh: true,
      });
    },
    reverseGeocode: (coords: Coordinates, signal?: AbortSignal) => {
      const params = new URLSearchParams({
        lat: String(coords.lat),
        lng: String(coords.lng),
      });
      return fetchApi<ReverseGeocodeResult>(`/api/v1/geo/places/reverse?${params.toString()}`, {
        signal,
        skipSessionClearOn401: true,
        skipAutoRefresh: true,
      });
    },
  },
  runners: {
    submitKyc: (body: SubmitRunnerKycRequest) =>
      fetchApi<RunnerKycResponse>('/api/v1/runners/kyc', { method: 'POST', body: JSON.stringify(body) }),
    myKyc: () => fetchApi<RunnerKycResponse>('/api/v1/runners/kyc/me'),
  },
  deliveries: {
    create: (body: CreateDeliveryOrderRequest) =>
      fetchApi<OrderCreatedResponse>('/api/v1/deliveries', { method: 'POST', body: JSON.stringify(body) }),
    track: (trackingCode: string) =>
      fetchApi<PublicTrackingResponse>(`/api/v1/deliveries/track/${encodeURIComponent(trackingCode)}`),
    myOrders: () => fetchApi<DeliveryOrderResponse[]>('/api/v1/deliveries/my'),
    runnerActive: () => fetchApi<DeliveryOrderResponse[]>('/api/v1/deliveries/runner/active'),
    getById: (orderId: string) =>
      fetchApi<DeliveryOrderResponse>(`/api/v1/deliveries/${encodeUuidParam(orderId)}`),
    confirmEscrow: (orderId: string) =>
      fetchApi<DeliveryOrderResponse>(`/api/v1/deliveries/${encodeUuidParam(orderId)}/confirm-escrow`, {
        method: 'POST',
      }),
    payEscrow: (orderId: string) =>
      fetchApi<DeliveryOrderResponse>(`/api/v1/deliveries/${encodeUuidParam(orderId)}/pay-escrow`, {
        method: 'POST',
      }),
    accept: (orderId: string) =>
      fetchApi<DeliveryOrderResponse>(`/api/v1/deliveries/${encodeUuidParam(orderId)}/accept`, {
        method: 'POST',
      }),
    release: (orderId: string) =>
      fetchApi<DeliveryOrderResponse>(`/api/v1/deliveries/${encodeUuidParam(orderId)}/release`, {
        method: 'POST',
      }),
    arrivePickup: (orderId: string, body: GeoLocationRequest) =>
      fetchApi<DeliveryOrderResponse>(`/api/v1/deliveries/${encodeUuidParam(orderId)}/arrive-pickup`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    confirmPickup: (orderId: string, body: ConfirmPickupRequest) =>
      fetchApi<DeliveryOrderResponse>(`/api/v1/deliveries/${encodeUuidParam(orderId)}/pickup`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    arriveDropoff: (orderId: string, body: GeoLocationRequest) =>
      fetchApi<DeliveryOrderResponse>(`/api/v1/deliveries/${encodeUuidParam(orderId)}/arrive-dropoff`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    complete: (orderId: string, body: CompleteDeliveryRequest) =>
      fetchApi<DeliveryOrderResponse>(`/api/v1/deliveries/${encodeUuidParam(orderId)}/complete`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    dispute: (orderId: string, body: DisputeOrderRequest) =>
      fetchApi<DeliveryOrderResponse>(`/api/v1/deliveries/${encodeUuidParam(orderId)}/dispute`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    cancel: (orderId: string) =>
      fetchApi<DeliveryOrderResponse>(`/api/v1/deliveries/${encodeUuidParam(orderId)}/cancel`, {
        method: 'POST',
      }),
  },
  orderChat: {
    getThread: async (orderId: string) =>
      fetchApi<OrderChatThreadResponse>(`/api/v1/orders/${encodeUuidParam(orderId)}/chat`),
    getThreadByTrackingCode: async (trackingCode: string) => {
      const trimmed = typeof trackingCode === 'string' ? trackingCode.trim() : '';
      if (!trimmed) {
        throw new Error('Tracking code is required');
      }
      return fetchApi<OrderChatThreadResponse>(
        `/api/v1/orders/by-tracking/${encodeURIComponent(trimmed)}/chat`,
      );
    },
    sendMessage: async (orderId: string, body: string) =>
      fetchApi<OrderChatMessageResponse>(`/api/v1/orders/${encodeUuidParam(orderId)}/chat`, {
        method: 'POST',
        body: JSON.stringify({ body } satisfies SendOrderChatMessageRequest),
      }),
  },
  wallets: {
    me: (currency = 'GHS') =>
      fetchApi<WalletSummaryResponse>(`/api/v1/wallets/me?currency=${encodeURIComponent(currency)}`),
    myTransactions: (currency = 'GHS') =>
      fetchApi<WalletTransactionResponse[]>(`/api/v1/wallets/me/transactions?currency=${encodeURIComponent(currency)}`),
    systemSummary: (currency = 'GHS') =>
      fetchApi<PlatformFinanceSnapshot>(`/api/v1/wallets/system/summary?currency=${encodeURIComponent(currency)}`),
  },
  payments: {
    initialize: (body: InitializePaymentRequest) =>
      fetchApi<PaymentTransactionResponse>('/api/v1/payments/initialize', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    walletTopUp: (body: Omit<InitializePaymentRequest, 'purpose' | 'deliveryOrderId'>) =>
      fetchApi<PaymentTransactionResponse>('/api/v1/payments/wallet-topup', {
        method: 'POST',
        body: JSON.stringify({ ...body, purpose: 'WALLET_TOPUP' }),
      }),
    fundOrderEscrow: (
      orderId: string,
      body: Omit<InitializePaymentRequest, 'purpose' | 'deliveryOrderId'>,
    ) => {
      const safeOrderId = encodeUuidParam(orderId);
      return fetchApi<PaymentTransactionResponse>(`/api/v1/payments/escrow/${safeOrderId}`, {
        method: 'POST',
        body: JSON.stringify({ ...body, purpose: 'ORDER_ESCROW', deliveryOrderId: orderId.trim() }),
      });
    },
    verify: (reference: string) =>
      fetchApi<PaymentTransactionResponse>(`/api/v1/payments/verify/${encodeURIComponent(reference)}`),
    my: () => fetchApi<PaymentTransactionResponse[]>('/api/v1/payments/my'),
    latestEscrow: (orderId: string) =>
      fetchApi<PaymentTransactionResponse>(`/api/v1/payments/escrow/${encodeUuidParam(orderId)}`),
    getByReference: (reference: string) =>
      fetchApi<PaymentTransactionResponse>(`/api/v1/payments/${encodeURIComponent(reference)}`),
  },
  payouts: {
    registerRecipient: (body: RegisterPayoutRecipientRequest) =>
      fetchApi<PayoutRecipientResponse>('/api/v1/payouts/recipients', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    myRecipients: () => fetchApi<PayoutRecipientResponse[]>('/api/v1/payouts/recipients'),
    requestWithdrawal: (body: RequestWithdrawalRequest) =>
      fetchApi<PayoutWithdrawalResponse>('/api/v1/payouts/withdrawals', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    myWithdrawals: () => fetchApi<PayoutWithdrawalResponse[]>('/api/v1/payouts/withdrawals/my'),
    getWithdrawal: (reference: string) =>
      fetchApi<PayoutWithdrawalResponse>(`/api/v1/payouts/withdrawals/${encodeURIComponent(reference)}`),
    verifyWithdrawal: (reference: string) =>
      fetchApi<PayoutWithdrawalResponse>(`/api/v1/payouts/withdrawals/${encodeURIComponent(reference)}/verify`),
  },
  admin: {
    listRunnerKyc: (status?: RunnerKycStatus) =>
      fetchApi<AdminRunnerKycView[]>(
        status ? `/api/v1/admin/runners/kyc?status=${encodeURIComponent(status)}` : '/api/v1/admin/runners/kyc',
      ),
    approveRunnerKyc: (userId: string) =>
      fetchApi<AdminRunnerKycView>(`/api/v1/admin/runners/kyc/${encodeURIComponent(userId)}/approve`, {
        method: 'POST',
      }),
    rejectRunnerKyc: (userId: string) =>
      fetchApi<AdminRunnerKycView>(`/api/v1/admin/runners/kyc/${encodeURIComponent(userId)}/reject`, {
        method: 'POST',
      }),
    suspendRunnerKyc: (userId: string) =>
      fetchApi<AdminRunnerKycView>(`/api/v1/admin/runners/kyc/${encodeURIComponent(userId)}/suspend`, {
        method: 'POST',
      }),
  },
  campuses: {
    listActive: () => fetchApi<UniversityResponse[]>('/api/v1/campuses'),
    listAll: () => fetchApi<UniversityResponse[]>('/api/v1/campuses/all'),
    create: (body: CreateUniversityRequest) =>
      fetchApi<UniversityResponse>('/api/v1/campuses', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    updatePricing: (universityId: string, body: UpdateUniversityPricingRequest) =>
      fetchApi<UniversityResponse>(`/api/v1/campuses/${encodeURIComponent(universityId)}/pricing`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    listLandmarks: (universityId: string) =>
      fetchApi<CampusLandmarkResponse[]>(`/api/v1/campuses/${encodeURIComponent(universityId)}/landmarks`),
    createLandmark: (universityId: string, body: CreateLandmarkRequest) =>
      fetchApi<CampusLandmarkResponse>(`/api/v1/campuses/${encodeURIComponent(universityId)}/landmarks`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    deactivateLandmark: (universityId: string, landmarkId: string) =>
      fetchApi<null>(
        `/api/v1/campuses/${encodeURIComponent(universityId)}/landmarks/${encodeURIComponent(landmarkId)}`,
        { method: 'DELETE' },
      ),
  },
  dispatch: {
    myPresence: (universityId: string) =>
      fetchApi<RunnerPresenceResponse>(
        `/api/v1/dispatch/presence/me?universityId=${encodeURIComponent(universityId)}`,
        { skipSessionClearOn401: true },
      ),
    goOnline: (body: RunnerPresenceRequest) =>
      fetchApi<RunnerPresenceResponse>('/api/v1/dispatch/presence/online', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    heartbeat: (body: RunnerPresenceRequest) =>
      fetchApi<RunnerPresenceResponse>('/api/v1/dispatch/presence/heartbeat', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    telemetry: (body: RunnerPresenceRequest) =>
      fetchApi<RunnerPresenceResponse>('/api/v1/dispatch/telemetry', {
        method: 'POST',
        body: JSON.stringify(body),
        skipSessionClearOn401: true,
      }),
    goOffline: (universityId: string) =>
      fetchApi<RunnerPresenceResponse>(
        `/api/v1/dispatch/presence/offline?universityId=${encodeURIComponent(universityId)}`,
        { method: 'POST' },
      ),
    myOffers: () => fetchApi<DispatchOfferResponse[]>('/api/v1/dispatch/offers/my', { skipSessionClearOn401: true }),
    declineOffer: (offerId: string) =>
      fetchApi<null>(`/api/v1/dispatch/offers/${encodeURIComponent(offerId)}/decline`, { method: 'POST' }),
  },
  corridor: {
    listTrips: (originCity?: string, destinationCity?: string) => {
      const params = new URLSearchParams();
      if (originCity?.trim()) params.set('originCity', originCity.trim());
      if (destinationCity?.trim()) params.set('destinationCity', destinationCity.trim());
      const qs = params.toString();
      return fetchApi<TravelerTripResponse[]>(`/api/v1/corridor/trips${qs ? `?${qs}` : ''}`);
    },
    myTrips: () => fetchApi<TravelerTripResponse[]>('/api/v1/corridor/trips/my'),
    createTrip: (body: CreateTravelerTripRequest) =>
      fetchApi<TravelerTripResponse>('/api/v1/corridor/trips', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    bookTrip: (tripId: string, body: BookCorridorTripRequest) =>
      fetchApi<OrderCreatedResponse>(`/api/v1/corridor/trips/${encodeURIComponent(tripId)}/book`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    cancelTrip: (tripId: string) =>
      fetchApi<TravelerTripResponse>(`/api/v1/corridor/trips/${encodeURIComponent(tripId)}/cancel`, {
        method: 'POST',
      }),
  },
};
