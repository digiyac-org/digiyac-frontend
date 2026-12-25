export type FintechPaymentMethod = 'MTN_MOMO' | 'TELECEL_CASH' | 'CARD';
export type FintechPaymentStatus = 'IDLE' | 'PROCESSING' | 'SUCCESS' | 'PENDING' | 'FAILED';
export type WalletTxType = 'DELIVERY_EARNING' | 'ESCROW_RELEASE' | 'WITHDRAWAL' | 'COMMISSION' | 'BONUS';
export type WalletTxStatus = 'SUCCESS' | 'PENDING' | 'FAILED';

export interface MockCheckoutOrder {
  orderId: string;
  trackingCode: string;
  pickupLabel: string;
  dropoffLabel: string;
  packageDescription: string;
  receiverName: string;
  deliveryFeeMinor: number;
  escrowFeeMinor: number;
  serviceFeeMinor: number;
  totalMinor: number;
  currency: 'GHS';
}

export interface SimulatePaymentRequest {
  orderId: string;
  trackingCode: string;
  amountMinor: number;
  method: FintechPaymentMethod;
  phoneNumber?: string;
  cardLast4?: string;
  simulatedOutcome?: 'SUCCESS' | 'PENDING' | 'FAILED';
}

export interface SimulatePaymentResponse {
  reference: string;
  orderId: string;
  trackingCode: string;
  amountMinor: number;
  currency: 'GHS';
  method: FintechPaymentMethod;
  status: 'SUCCESS' | 'PENDING' | 'FAILED';
  message: string;
  timestamp: string;
  simulated: true;
  channelLabel: string;
}

export interface EarningsDataPoint {
  label: string;
  amountMinor: number;
  deliveries: number;
}

export interface MockWalletTransaction {
  id: string;
  reference: string;
  type: WalletTxType;
  description: string;
  amountMinor: number; // positive = credit, negative = debit
  currency: 'GHS';
  status: WalletTxStatus;
  createdAt: string;
  meta?: {
    orderCode?: string;
    channel?: string;
    phone?: string;
    route?: string;
  };
}

export interface MockCourierWalletData {
  courierName: string;
  currency: 'GHS';
  availableBalanceMinor: number;
  totalEarningsMinor: number;
  pendingEarningsMinor: number;
  totalWithdrawalsMinor: number;
  completedDeliveries: number;
  weeklySeries: EarningsDataPoint[];
  monthlySeries: EarningsDataPoint[];
  transactions: MockWalletTransaction[];
}

export interface WithdrawRequest {
  amountMinor: number;
  channel: 'MTN_MOMO' | 'TELECEL_CASH';
  phoneNumber: string;
  simulatedOutcome?: 'SUCCESS' | 'PENDING' | 'FAILED';
}

export interface WithdrawResponse {
  reference: string;
  amountMinor: number;
  channel: 'MTN_MOMO' | 'TELECEL_CASH';
  phoneNumber: string;
  status: 'SUCCESS' | 'PENDING' | 'FAILED';
  message: string;
  timestamp: string;
  simulated: true;
}

/** Configurable mock withdrawal settings (replace with backend config later). */
export const MOCK_WITHDRAWAL_CONFIG = {
  currency: 'GHS' as const,
  minWithdrawalMinor: 2_000, // GH₵20.00
  maxSingleWithdrawalMinor: 500_000, // GH₵5,000.00
  withdrawalFeeMinor: 0,
};

export function formatGhanaPhoneInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 12);
  if (digits.startsWith('233')) {
    const rest = digits.slice(3, 12);
    if (rest.length <= 2) return `+233 ${rest}`.trim();
    if (rest.length <= 5) return `+233 ${rest.slice(0, 2)} ${rest.slice(2)}`;
    return `+233 ${rest.slice(0, 2)} ${rest.slice(2, 5)} ${rest.slice(5)}`;
  }
  const local = digits.slice(0, 10);
  if (local.length <= 3) return local;
  if (local.length <= 6) return `${local.slice(0, 3)} ${local.slice(3)}`;
  return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
}

const GHANA_MOBILE_REGEX = /^(?:0|233)(?:2[0345678]|5[034579])\d{7}$/;

export function isValidGhanaPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return GHANA_MOBILE_REGEX.test(digits);
}

/**
 * Strictly parse a major-unit decimal string (up to 2 decimals) into exact
 * integer minor units without floating-point arithmetic.
 */
export function parseMajorToMinor(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed)) return null;
  const [wholePart, fracPart = ''] = trimmed.split('.');
  const whole = Number(wholePart);
  const frac = Number(fracPart.padEnd(2, '0'));
  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(frac)) return null;
  const minor = whole * 100 + frac;
  return Number.isSafeInteger(minor) ? minor : null;
}

export function maskPhoneNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 4) return raw;
  return `•••• ${digits.slice(-4)}`;
}

export function formatCardNumber(raw: string): string {
  return raw
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(.{4})/g, '$1 ')
    .trim();
}

export function formatExpiryInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function detectCardBrand(cardNumber: string): 'VISA' | 'MASTERCARD' | 'UNKNOWN' {
  const digits = cardNumber.replace(/\D/g, '');
  if (digits.startsWith('4')) return 'VISA';
  if (/^(5[1-5]|222[1-9]|22[3-9]|2[3-6]|27[01]|2720)/.test(digits)) return 'MASTERCARD';
  return 'UNKNOWN';
}

function generateMockRef(prefix: string): string {
  const random = Math.floor(100000 + Math.random() * 900000);
  return `${prefix}-${random}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function getMockCheckoutOrder(orderRef?: string): MockCheckoutOrder {
  const ref = orderRef?.trim() || 'DGY-482910';
  return {
    orderId: '7f2c9a4e-3d81-4b22-a610-892ef0048291',
    trackingCode: ref.toUpperCase().startsWith('DGY-') ? ref.toUpperCase() : `DGY-${ref.slice(0, 6).toUpperCase()}`,
    pickupLabel: 'Accra Central, Makola',
    dropoffLabel: 'East Legon, American House',
    packageDescription: 'Sealed document envelope & laptop charger',
    receiverName: 'Kwame Mensah',
    deliveryFeeMinor: 2_500, // GH₵25.00
    escrowFeeMinor: 250, // GH₵2.50
    serviceFeeMinor: 0,
    totalMinor: 2_750, // GH₵27.50
    currency: 'GHS',
  };
}

/**
 * Mock Paystack checkout processor (frontend-only simulation).
 * Replace this implementation with POST /api/v1/payments/initialize later.
 */
export async function simulatePaystackPayment(
  req: SimulatePaymentRequest,
): Promise<SimulatePaymentResponse> {
  await delay(1400);
  const outcome = req.simulatedOutcome ?? 'SUCCESS';
  const channelLabel =
    req.method === 'MTN_MOMO'
      ? `MTN Mobile Money (${maskPhoneNumber(req.phoneNumber ?? '')})`
      : req.method === 'TELECEL_CASH'
        ? `Telecel Cash (${maskPhoneNumber(req.phoneNumber ?? '')})`
        : `Debit/Credit Card (•••• ${req.cardLast4 ?? '4242'})`;

  const messages: Record<'SUCCESS' | 'PENDING' | 'FAILED', string> = {
    SUCCESS: 'Simulated payment confirmed. Delivery escrow is marked as funded in this preview.',
    PENDING: 'Authorization prompt sent (simulated). Waiting for mobile money confirmation.',
    FAILED: 'Simulated payment was declined or timed out. No charge was made.',
  };

  return {
    reference: generateMockRef('PSK-SIM'),
    orderId: req.orderId,
    trackingCode: req.trackingCode,
    amountMinor: req.amountMinor,
    currency: 'GHS',
    method: req.method,
    status: outcome,
    message: messages[outcome],
    timestamp: new Date().toISOString(),
    simulated: true,
    channelLabel,
  };
}

function isoDaysAgo(days: number, hour = 14, minute = 20): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function getMockCourierWallet(courierName = 'Kojo Boateng'): MockCourierWalletData {
  return {
    courierName,
    currency: 'GHS',
    availableBalanceMinor: 64_850, // GH₵648.50
    totalEarningsMinor: 184_200, // GH₵1,842.00
    pendingEarningsMinor: 12_400, // GH₵124.00
    totalWithdrawalsMinor: 106_950, // GH₵1,069.50
    completedDeliveries: 68,
    weeklySeries: [
      { label: 'Mon', amountMinor: 4_800, deliveries: 3 },
      { label: 'Tue', amountMinor: 7_200, deliveries: 5 },
      { label: 'Wed', amountMinor: 5_600, deliveries: 4 },
      { label: 'Thu', amountMinor: 9_400, deliveries: 6 },
      { label: 'Fri', amountMinor: 12_800, deliveries: 8 },
      { label: 'Sat', amountMinor: 10_500, deliveries: 7 },
      { label: 'Sun', amountMinor: 6_200, deliveries: 4 },
    ],
    monthlySeries: [
      { label: 'Wk 1', amountMinor: 38_400, deliveries: 14 },
      { label: 'Wk 2', amountMinor: 44_900, deliveries: 17 },
      { label: 'Wk 3', amountMinor: 52_600, deliveries: 20 },
      { label: 'Wk 4', amountMinor: 48_300, deliveries: 17 },
    ],
    transactions: [
      {
        id: 'tx-1001',
        reference: 'TXN-884120',
        type: 'ESCROW_RELEASE',
        description: 'Escrow payout released · DGY-482910',
        amountMinor: 2_000,
        currency: 'GHS',
        status: 'SUCCESS',
        createdAt: isoDaysAgo(0, 11, 42),
        meta: { orderCode: 'DGY-482910', route: 'Accra Central → East Legon' },
      },
      {
        id: 'tx-1002',
        reference: 'TXN-884087',
        type: 'DELIVERY_EARNING',
        description: 'Local parcel dropoff · DGY-482744',
        amountMinor: 3_200,
        currency: 'GHS',
        status: 'PENDING',
        createdAt: isoDaysAgo(0, 9, 15),
        meta: { orderCode: 'DGY-482744', route: 'Kumasi Adum → Ahodwo' },
      },
      {
        id: 'tx-1003',
        reference: 'WDL-559102',
        type: 'WITHDRAWAL',
        description: 'MTN MoMo withdrawal (simulated)',
        amountMinor: -25_000,
        currency: 'GHS',
        status: 'SUCCESS',
        createdAt: isoDaysAgo(1, 16, 30),
        meta: { channel: 'MTN Mobile Money', phone: '•••• 4567' },
      },
      {
        id: 'tx-1004',
        reference: 'TXN-883901',
        type: 'BONUS',
        description: 'Peak-hour Friday delivery bonus',
        amountMinor: 4_500,
        currency: 'GHS',
        status: 'SUCCESS',
        createdAt: isoDaysAgo(2, 20, 5),
      },
      {
        id: 'tx-1005',
        reference: 'COM-441082',
        type: 'COMMISSION',
        description: 'Platform commission (20%) · DGY-481203',
        amountMinor: -500,
        currency: 'GHS',
        status: 'SUCCESS',
        createdAt: isoDaysAgo(3, 14, 18),
        meta: { orderCode: 'DGY-481203' },
      },
      {
        id: 'tx-1006',
        reference: 'TXN-883512',
        type: 'ESCROW_RELEASE',
        description: 'Escrow payout released · DGY-480912',
        amountMinor: 4_800,
        currency: 'GHS',
        status: 'SUCCESS',
        createdAt: isoDaysAgo(4, 13, 12),
        meta: { orderCode: 'DGY-480912', route: 'Takoradi Market Circle → Airport Ridge' },
      },
      {
        id: 'tx-1007',
        reference: 'WDL-558844',
        type: 'WITHDRAWAL',
        description: 'Telecel Cash withdrawal (simulated)',
        amountMinor: -15_000,
        currency: 'GHS',
        status: 'FAILED',
        createdAt: isoDaysAgo(6, 10, 44),
        meta: { channel: 'Telecel Cash', phone: '•••• 8812' },
      },
      {
        id: 'tx-1008',
        reference: 'TXN-882994',
        type: 'DELIVERY_EARNING',
        description: 'Express documents delivery · DGY-479311',
        amountMinor: 3_600,
        currency: 'GHS',
        status: 'SUCCESS',
        createdAt: isoDaysAgo(8, 15, 27),
        meta: { orderCode: 'DGY-479311', route: 'Cape Coast → Elmina' },
      },
      {
        id: 'tx-1009',
        reference: 'WDL-557901',
        type: 'WITHDRAWAL',
        description: 'MTN MoMo withdrawal (simulated)',
        amountMinor: -30_000,
        currency: 'GHS',
        status: 'SUCCESS',
        createdAt: isoDaysAgo(12, 18, 9),
        meta: { channel: 'MTN Mobile Money', phone: '•••• 4567' },
      },
      {
        id: 'tx-1010',
        reference: 'TXN-881402',
        type: 'ESCROW_RELEASE',
        description: 'Escrow payout released · DGY-476120',
        amountMinor: 5_200,
        currency: 'GHS',
        status: 'SUCCESS',
        createdAt: isoDaysAgo(16, 12, 50),
        meta: { orderCode: 'DGY-476120', route: 'Accra Central → East Legon' },
      },
    ],
  };
}

/**
 * Mock courier withdrawal handler (frontend-only simulation).
 * Replace with POST /api/v1/wallets/withdraw later.
 */
export async function simulateCourierWithdrawal(
  req: WithdrawRequest,
): Promise<WithdrawResponse> {
  await delay(1250);
  const outcome = req.simulatedOutcome ?? 'SUCCESS';
  const channelName = req.channel === 'MTN_MOMO' ? 'MTN Mobile Money' : 'Telecel Cash';
  const messages: Record<'SUCCESS' | 'PENDING' | 'FAILED', string> = {
    SUCCESS: `Simulated ${channelName} transfer recorded for preview. No real funds were moved.`,
    PENDING: `Simulated ${channelName} payout is queued for processing. No real funds were moved.`,
    FAILED: `Simulated ${channelName} payout failed. Your preview wallet balance was not debited.`,
  };

  return {
    reference: generateMockRef('WDL-SIM'),
    amountMinor: req.amountMinor,
    channel: req.channel,
    phoneNumber: req.phoneNumber,
    status: outcome,
    message: messages[outcome],
    timestamp: new Date().toISOString(),
    simulated: true,
  };
}
