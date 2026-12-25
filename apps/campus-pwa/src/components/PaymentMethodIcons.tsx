export function MtnMomoBadge() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-9 w-12 shrink-0 items-center justify-center rounded-xl bg-[#ffcc00] font-display text-[10px] font-black tracking-tight text-[#111827] shadow-xs sm:h-10 sm:w-14 sm:text-[11px]"
    >
      MTN
    </span>
  );
}

export function TelecelCashBadge() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-9 w-12 shrink-0 items-center justify-center rounded-xl bg-[#e60026] font-display text-[9px] font-black tracking-tight text-white shadow-xs sm:h-10 sm:w-14 sm:text-[10px]"
    >
      Telecel
    </span>
  );
}

export function AtMoneyBadge() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-9 w-12 shrink-0 items-center justify-center rounded-xl bg-[#003b8e] font-display text-[9px] font-black tracking-tight text-white shadow-xs sm:h-10 sm:w-14 sm:text-[10px]"
    >
      AT
    </span>
  );
}

export function CardBrandsBadge() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-9 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] shadow-xs sm:h-10 sm:w-14"
    >
      <span className="flex items-center">
        <span className="h-4 w-4 rounded-full bg-[#eb001b]" />
        <span className="-ml-1.5 h-4 w-4 rounded-full bg-[#f79e1b]/90" />
      </span>
    </span>
  );
}

export function ShieldCheckIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}
