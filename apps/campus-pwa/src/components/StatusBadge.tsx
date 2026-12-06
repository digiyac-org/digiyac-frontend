import type { OrderStatus, RunnerKycStatus } from '@digiyac/shared';

const ORDER_LABELS: Record<OrderStatus, { label: string; tone: 'neutral' | 'brand' | 'ok' | 'warn' | 'danger' }> = {
  AWAITING_PAYMENT: { label: 'Awaiting Escrow', tone: 'warn' },
  SEARCHING_RUNNER: { label: 'Finding Courier', tone: 'brand' },
  ASSIGNED: { label: 'Courier Assigned', tone: 'brand' },
  ARRIVED_PICKUP: { label: 'At Pickup', tone: 'brand' },
  IN_TRANSIT: { label: 'In Transit', tone: 'ok' },
  DELIVERED: { label: 'Delivered', tone: 'ok' },
  DISPUTED: { label: 'Disputed', tone: 'danger' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
  REFUNDED: { label: 'Refunded', tone: 'neutral' },
};

const KYC_LABELS: Record<RunnerKycStatus, { label: string; tone: 'neutral' | 'brand' | 'ok' | 'warn' | 'danger' }> = {
  PENDING_APPROVAL: { label: 'Pending Review', tone: 'warn' },
  APPROVED: { label: 'Approved Courier', tone: 'ok' },
  REJECTED: { label: 'Action Required', tone: 'danger' },
  SUSPENDED: { label: 'Suspended', tone: 'danger' },
};

const TONE_CLASS = {
  neutral: 'bg-slate-100 text-slate-600',
  brand: 'bg-[#e6f7ff] text-[#0b2230]',
  ok: 'bg-[var(--ok-tint)] text-[var(--ok)]',
  warn: 'bg-[var(--warn-tint)] text-[var(--warn)]',
  danger: 'bg-[var(--danger-tint)] text-[var(--danger)]',
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const cfg = ORDER_LABELS[status];
  return (
    <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${TONE_CLASS[cfg.tone]}`}>
      {cfg.label}
    </span>
  );
}

export function KycStatusBadge({ status }: { status: RunnerKycStatus }) {
  const cfg = KYC_LABELS[status];
  return (
    <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${TONE_CLASS[cfg.tone]}`}>
      {cfg.label}
    </span>
  );
}
