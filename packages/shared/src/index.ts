export type PaymentMode = 'ESCROW' | 'PAY_ON_DELIVERY';

export type OrderStatus =
  | 'CREATED'
  | 'AWAITING_PAYMENT'
  | 'SEARCHING_RUNNER'
  | 'ASSIGNED'
  | 'ARRIVED_PICKUP'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'DISPUTED'
  | 'REFUNDED';

export type RunnerKycStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export type TransportMode = 'FOOT' | 'BICYCLE' | 'SCOOTER' | 'BIKE';

export interface MoneyDto {
  amountMinor: number;
  currency: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
  timestamp: string;
}

export interface Coordinates {
  lat: number;
  lng: number;
}

export function formatMinorCurrency(amountMinor: number, currency = 'NGN'): string {
  const major = amountMinor / 100;
  try {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(major);
  } catch {
    return `${currency} ${major.toFixed(2)}`;
  }
}

export async function fetchApi<T>(path: string, init?: RequestInit): Promise<ApiResponse<T>> {
  const response = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const payload = (await response.json()) as ApiResponse<T>;
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || `Request failed with status ${response.status}`);
  }
  return payload;
}
