import { useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';

interface ShowcaseItem<T extends string> {
  id: T;
  title: string;
  description: string;
  icon: ReactNode;
}

/* ==========================================================================
   CRISP STROKE ICONS (1.75px uniform weight, single consistent system)
   ========================================================================== */

function IconRadar() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden="true">
      <circle cx="12" cy="12" r="2.25" />
      <path d="M16.24 7.76a6 6 0 0 1 0 8.49" />
      <path d="M7.76 16.24a6 6 0 0 1 0-8.49" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
      <path d="M4.93 19.07a10 10 0 0 1 0-14.14" />
    </svg>
  );
}

function IconShieldCheck() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden="true">
      <path d="M12 3l7 3v5c0 4.5-3 8.4-7 10-4-1.6-7-5.5-7-10V6l7-3z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  );
}

function IconClockList() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function IconZap() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden="true">
      <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
    </svg>
  );
}

function IconWallet() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden="true">
      <rect x="3" y="6" width="18" height="13" rx="2.5" />
      <path d="M3 10h18" />
      <circle cx="16.5" cy="14.5" r="1" fill="currentColor" />
    </svg>
  );
}

function IconRoute() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden="true">
      <circle cx="6" cy="18" r="2.5" />
      <circle cx="18" cy="6" r="2.5" />
      <path d="M8.5 18H13a3 3 0 0 0 3-3V9.5" />
      <path d="M16 9.5V8.5" />
    </svg>
  );
}

function IconChevron({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`h-4 w-4 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
        open ? 'rotate-180 text-[var(--brand-ink)]' : 'text-[var(--ink-muted)]'
      }`}
      aria-hidden="true"
    >
      <path d="M5 7.5L10 12.5L15 7.5" />
    </svg>
  );
}

function IconSearch() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true">
      <circle cx="9" cy="9" r="5.75" />
      <path d="M13.5 13.5L17 17" />
    </svg>
  );
}

/* ==========================================================================
   INTERACTIVE EDITORIAL FEATURE ACCORDION (Apple / Linear Style)
   ========================================================================== */

function FeatureAccordion<T extends string>({
  items,
  activeId,
  onSelect,
  ariaLabel,
}: {
  items: readonly ShowcaseItem<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  ariaLabel: string;
}) {
  function handleKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = items[(index + 1) % items.length];
      onSelect(next.id);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = items[(index - 1 + items.length) % items.length];
      onSelect(prev.id);
    }
  }

  return (
    <div
      className="divide-y divide-[var(--border)] border-y border-[var(--border)]"
      role="tablist"
      aria-label={ariaLabel}
    >
      {items.map((item, idx) => {
        const isActive = activeId === item.id;
        return (
          <div key={item.id} className="relative">
            <button
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-expanded={isActive}
              onClick={() => onSelect(item.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className="group flex w-full items-center justify-between gap-3 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7356ed] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-[background-color,color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                    isActive
                      ? 'bg-[#7356ed]/12 text-[var(--brand-ink)]'
                      : 'bg-[var(--surface)] text-[var(--ink-muted)] group-hover:text-[var(--ink)]'
                  }`}
                >
                  {item.icon}
                </span>
                <span
                  className={`text-[13.5px] font-semibold tracking-[-0.01em] transition-colors duration-200 sm:text-[14px] ${
                    isActive ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)] group-hover:text-[var(--ink)]'
                  }`}
                >
                  {item.title}
                </span>
              </div>
              <IconChevron open={isActive} />
            </button>

            <div
              className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                isActive ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
              }`}
            >
              <div className="overflow-hidden">
                <p className="pb-3 pl-10 pr-4 text-[13px] leading-[1.5] text-[var(--ink-muted)] [text-wrap:pretty]">
                  {item.description}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ==========================================================================
   PRECISION SMARTPHONE HARDWARE FRAME + VECTOR STREET MAP CANVAS
   ========================================================================== */

function PhoneHardwareFrame({
  screenKey,
  children,
}: {
  screenKey: string;
  children: ReactNode;
}) {
  return (
    <div className="relative flex items-center justify-center rounded-[1.5rem] bg-[var(--surface)] px-4 py-5 sm:rounded-[1.75rem] sm:px-6 sm:py-5 lg:py-5">
      {/* Precision titanium outer shell with directional elevation shadow */}
      <div className="relative w-[244px] rounded-[2.5rem] bg-gradient-to-b from-[#333b4d] via-[#171b24] to-[#0f131b] p-[2px] shadow-[0_24px_48px_-14px_rgba(9,11,16,0.30),0_8px_18px_-6px_rgba(9,11,16,0.14)] sm:w-[254px] xl:w-[266px] xl:rounded-[2.65rem]">
        {/* Subtle side hardware keys */}
        <span
          aria-hidden="true"
          className="absolute -left-[3px] top-[72px] h-5 w-[2.5px] rounded-l bg-[#2d3444]"
        />
        <span
          aria-hidden="true"
          className="absolute -left-[3px] top-[104px] h-9 w-[2.5px] rounded-l bg-[#2d3444]"
        />
        <span
          aria-hidden="true"
          className="absolute -right-[3px] top-[90px] h-11 w-[2.5px] rounded-r bg-[#2d3444]"
        />

        {/* Inner dark bezel */}
        <div className="rounded-[2.38rem] bg-[#0b0e14] p-[5.5px] xl:rounded-[2.52rem] xl:p-[6px]">
          {/* Live app viewport — sized so the complete phone + stage fits above the fold on 660px+ viewports */}
          <div className="relative flex h-[432px] flex-col overflow-hidden rounded-[2.05rem] bg-[var(--bg)] text-[var(--ink)] select-none sm:h-[446px] xl:h-[464px] xl:rounded-[2.15rem]">
            {/* iOS-style status bar + Dynamic Island */}
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 pt-2 text-[10px] font-bold text-[var(--ink)] tabular-nums">
              <span>9:41</span>
              <div
                aria-hidden="true"
                className="absolute left-1/2 top-1.5 flex h-[18px] w-[68px] -translate-x-1/2 items-center justify-end rounded-full bg-[#090b10] px-1.5"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#1b2232]" />
              </div>
              <div className="flex items-center gap-1 opacity-80" aria-hidden="true">
                <span className="inline-flex items-end gap-[1.5px]">
                  <span className="h-1 w-[2px] rounded-sm bg-current" />
                  <span className="h-1.5 w-[2px] rounded-sm bg-current" />
                  <span className="h-2 w-[2px] rounded-sm bg-current" />
                </span>
                <span className="h-2 w-3.5 rounded-[2.5px] border border-current p-[1px]">
                  <span className="block h-full w-3/4 rounded-[1px] bg-current" />
                </span>
              </div>
            </div>

            <div key={screenKey} className="dash-enter flex h-full flex-col">
              {children}
            </div>

            {/* Bottom home indicator */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-center pb-1.5 pt-1">
              <span aria-hidden="true" className="h-1 w-20 rounded-full bg-[var(--ink)]/20" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Crisp geometric street-map canvas rendered in pure vector geometry
 * (adapts cleanly to both light mode and Obsidian Graphite dark mode).
 */
function VectorRouteMap({
  mode,
  pickupTag,
  dropoffTag,
}: {
  mode: 'radar' | 'route' | 'corridor';
  pickupTag: string;
  dropoffTag: string;
}) {
  return (
    <div className="relative flex-1 overflow-hidden bg-[var(--surface)]">
      <svg
        viewBox="0 0 300 280"
        className="h-full w-full"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {/* Subtle city blocks */}
        <rect x="18" y="34" width="54" height="44" rx="6" className="fill-[var(--surface-2)]/70" />
        <rect x="92" y="26" width="76" height="38" rx="6" className="fill-[var(--surface-2)]/70" />
        <rect x="188" y="32" width="88" height="52" rx="6" className="fill-[var(--surface-2)]/65" />
        <rect x="24" y="102" width="64" height="56" rx="6" className="fill-[var(--surface-2)]/60" />
        <rect x="110" y="96" width="60" height="48" rx="6" className="fill-[var(--surface-2)]/75" />
        <rect x="194" y="108" width="78" height="62" rx="6" className="fill-[var(--surface-2)]/65" />
        <rect x="34" y="180" width="72" height="52" rx="6" className="fill-[var(--surface-2)]/55" />
        <rect x="128" y="176" width="84" height="44" rx="6" className="fill-[var(--surface-2)]/70" />

        {/* Arterial street grid */}
        <path
          d="M0 84 H300 M0 166 H300 M82 0 V280 M180 0 V280"
          className="stroke-[var(--bg)]"
          strokeWidth="8"
          fill="none"
        />
        <path
          d="M0 84 H300 M0 166 H300 M82 0 V280 M180 0 V280"
          className="stroke-[var(--border)]"
          strokeWidth="1"
          fill="none"
          opacity="0.7"
        />
        <path
          d="M0 228 L180 166 L300 128"
          className="stroke-[var(--bg)]"
          strokeWidth="5"
          fill="none"
        />

        {/* Active delivery route polyline */}
        {mode === 'corridor' ? (
          <path
            d="M58 192 C 110 176, 152 122, 232 96"
            stroke="#7356ed"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray="6 6"
            fill="none"
          />
        ) : (
          <path
            d="M78 182 L82 166 L180 166 L180 84 L224 84"
            stroke="#7356ed"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        )}

        {/* Pickup origin dot */}
        <circle
          cx={mode === 'corridor' ? 58 : 78}
          cy={mode === 'corridor' ? 192 : 182}
          r="7"
          className="fill-[var(--bg)]"
          stroke="#7356ed"
          strokeWidth="3.5"
        />

        {/* Drop-off destination pin */}
        <circle
          cx={mode === 'corridor' ? 232 : 224}
          cy={mode === 'corridor' ? 96 : 84}
          r="7"
          fill="#7356ed"
        />
        <circle
          cx={mode === 'corridor' ? 232 : 224}
          cy={mode === 'corridor' ? 96 : 84}
          r="2.8"
          fill="#ffffff"
        />

        {/* Courier live position marker (for active route mode) */}
        {mode === 'route' && (
          <g transform="translate(180 122)">
            <circle r="11" fill="#7356ed" opacity="0.2" />
            <circle r="6" fill="#090b10" stroke="#ffffff" strokeWidth="2.5" />
          </g>
        )}
      </svg>

      {/* Live pulsing pickup radar overlay for matching mode */}
      {mode === 'radar' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-[21%] top-[59%] flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
        >
          <span className="dispatch-radar-ring absolute inset-0 rounded-full border-2 border-[#7356ed]/55 bg-[#7356ed]/12" />
          <span className="dispatch-radar-ring dispatch-radar-ring--delay absolute inset-0 rounded-full border-2 border-[#7356ed]/35" />
        </div>
      )}

      {/* Floating minimalist map pin callouts */}
      <div className="pointer-events-none absolute left-4 top-12 rounded-lg bg-[var(--bg)]/95 px-2.5 py-1 text-[10px] font-bold text-[var(--ink)] shadow-sm ring-1 ring-[var(--border)]">
        {dropoffTag}
      </div>
      <div className="pointer-events-none absolute bottom-5 right-4 rounded-lg bg-[#090b10]/90 px-2.5 py-1 text-[10px] font-semibold text-white shadow-sm">
        {pickupTag}
      </div>
    </div>
  );
}

/* ==========================================================================
   1. ACTIVITY PAGE (/orders) LOGGED-OUT SHOWCASE
   ========================================================================== */

type ActivityTabId = 'matching' | 'handoff' | 'history';

const ACTIVITY_ITEMS: readonly ShowcaseItem<ActivityTabId>[] = [
  {
    id: 'matching',
    title: 'Live courier matching',
    description: 'Watch nearby verified couriers receive your request in real time before pickup begins.',
    icon: <IconRadar />,
  },
  {
    id: 'handoff',
    title: '4-digit OTP escrow release',
    description: 'Delivery fees stay held safely in escrow until your recipient confirms handoff with the 4-digit OTP.',
    icon: <IconShieldCheck />,
  },
  {
    id: 'history',
    title: 'Every receipt in one feed',
    description: 'Re-open shareable recipient tracking links, escrow receipts, and inter-city bookings anytime.',
    icon: <IconClockList />,
  },
];

export function ActivityProductShowcase({ onRequireAuth }: { onRequireAuth: () => void }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<ActivityTabId>('matching');
  const [trackingCode, setTrackingCode] = useState('');

  function handleQuickTrack(e: FormEvent) {
    e.preventDefault();
    const cleaned = trackingCode.trim().toUpperCase();
    if (!cleaned) return;
    navigate(`/d/${encodeURIComponent(cleaned)}`);
  }

  return (
    <section className="dash-enter mx-auto max-w-5xl md:-mt-4">
      <div className="grid grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-10">
        {/* Left: Calm editorial hierarchy, stacked quick-track + primary CTA, collapsible accordion */}
        <div className="space-y-4 lg:col-span-6 lg:space-y-5">
          <div className="space-y-2.5">
            <h1 className="font-display text-balance text-[clamp(1.65rem,2.5vw,2.2rem)] font-bold leading-[1.12] tracking-[-0.028em] text-[var(--ink)]">
              Track every parcel, live.
            </h1>
            <p className="max-w-[42ch] text-[14px] leading-[1.55] text-[var(--ink-muted)] [text-wrap:pretty] sm:text-[14.5px]">
              Sign in for your delivery history and recipient links, or enter a tracking code to check status now.
            </p>
          </div>

          {/* Clean, non-competing action hierarchy */}
          <div className="max-w-sm space-y-2.5">
            <form
              onSubmit={handleQuickTrack}
              className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 pl-3 transition-colors duration-150 focus-within:border-[#7356ed] focus-within:bg-[var(--bg)]"
            >
              <IconSearch />
              <input
                type="text"
                value={trackingCode}
                onChange={(e) => setTrackingCode(e.target.value)}
                placeholder="Tracking code (e.g. DGY-A8K2M1)"
                aria-label="Enter tracking code"
                maxLength={24}
                className="w-full min-w-0 bg-transparent text-[13px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none"
              />
              <button
                type="submit"
                className="pressable shrink-0 rounded-lg bg-[var(--ink)] px-3 py-1.5 text-xs font-semibold text-[var(--bg)] transition-opacity hover:opacity-90"
              >
                Track
              </button>
            </form>

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
              <button
                type="button"
                onClick={onRequireAuth}
                className="pressable inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full bg-[#7356ed] px-5 text-[13.5px] font-semibold text-white transition-colors duration-150 hover:bg-[#5d43df] sm:w-auto"
              >
                <span>Sign in to view activity</span>
                <span aria-hidden="true">→</span>
              </button>
              <Link
                to="/signup"
                className="text-center text-[13.5px] font-medium text-[var(--ink-muted)] underline decoration-[var(--border-strong)] underline-offset-4 transition-colors hover:text-[var(--ink)] sm:text-left"
              >
                Create account
              </Link>
            </div>
          </div>

          <FeatureAccordion
            items={ACTIVITY_ITEMS}
            activeId={activeTab}
            onSelect={setActiveTab}
            ariaLabel="Activity preview features"
          />
        </div>

        {/* Right: Precision device mockup */}
        <div className="lg:col-span-6">
          <PhoneHardwareFrame screenKey={activeTab}>
            {activeTab === 'matching' && (
              <>
                <VectorRouteMap mode="radar" pickupTag="Osu Oxford St" dropoffTag="East Legon · 14m" />
                <div className="relative z-10 -mt-3.5 rounded-t-[1.25rem] bg-[var(--bg)] px-4 pb-5 pt-2 shadow-[0_-10px_24px_rgba(9,11,16,0.1)]">
                  <div className="mx-auto mb-2 h-1 w-8 rounded-full bg-[var(--border)]" aria-hidden="true" />
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="font-bold text-[var(--brand-ink)]">Matching courier</span>
                    <span className="font-semibold text-[var(--ink-muted)] tabular-nums">0:12</span>
                  </div>
                  <div className="font-display mt-0.5 text-[14px] font-extrabold text-[var(--ink)]">
                    Pinging verified riders nearby
                  </div>
                  <div className="mt-2 space-y-1 border-t border-[var(--border)] pt-2 text-[11.5px]">
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--ink-muted)]">Route</span>
                      <span className="font-semibold text-[var(--ink)]">Osu to East Legon</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--ink-muted)]">Escrow fee</span>
                      <span className="font-bold text-[var(--ink)] tabular-nums">GH₵24.00</span>
                    </div>
                  </div>
                  <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                    <div className="dispatch-scan-bar h-full w-1/3 rounded-full bg-[#7356ed]" />
                  </div>
                </div>
              </>
            )}

            {activeTab === 'handoff' && (
              <>
                <VectorRouteMap mode="route" pickupTag="Kwame M. · 4 mins" dropoffTag="East Legon" />
                <div className="relative z-10 -mt-3.5 rounded-t-[1.25rem] bg-[var(--bg)] px-4 pb-5 pt-2 shadow-[0_-10px_24px_rgba(9,11,16,0.1)]">
                  <div className="mx-auto mb-2 h-1 w-8 rounded-full bg-[var(--border)]" aria-hidden="true" />
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="font-bold text-[var(--ok)]">Courier on the way</span>
                    <span className="font-bold text-[var(--ink-muted)] tabular-nums">DGY-8K4M2P</span>
                  </div>
                  <div className="font-display mt-0.5 text-[14px] font-extrabold text-[var(--ink)]">
                    Kwame M. · Bike Courier
                  </div>

                  <div className="mt-2 grid grid-cols-2 divide-x divide-[var(--border)] border-y border-[var(--border)] py-2 text-center">
                    <div>
                      <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                        Pickup code
                      </div>
                      <div className="font-display mt-0.5 text-base font-extrabold tracking-widest text-[var(--ink)] tabular-nums">
                        4829
                      </div>
                    </div>
                    <div>
                      <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                        Delivery OTP
                      </div>
                      <div className="font-display mt-0.5 text-base font-extrabold tracking-widest text-[var(--brand-ink)] tabular-nums">
                        ••••
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 rounded-full bg-[#7356ed] py-2 text-center text-[11.5px] font-bold text-white">
                    Share live tracking link
                  </div>
                </div>
              </>
            )}

            {activeTab === 'history' && (
              <div className="flex h-full flex-col px-4 pb-5 pt-11">
                <div className="flex items-baseline justify-between">
                  <div className="font-display text-[15px] font-extrabold text-[var(--ink)]">Activity</div>
                  <span className="text-[10px] font-semibold text-[var(--ink-muted)]">Sample feed</span>
                </div>

                <div className="mt-2.5 divide-y divide-[var(--border)] border-t border-[var(--border)]">
                  {[
                    {
                      code: 'DGY-9M2K1Q',
                      route: 'Osu to East Legon',
                      status: 'In transit',
                      statusClass: 'text-[var(--brand-ink)]',
                      fee: 'GH₵24.00',
                      meta: 'Today · Escrow',
                    },
                    {
                      code: 'DGY-4P7X9A',
                      route: 'Adum to KNUST Gate',
                      status: 'Delivered',
                      statusClass: 'text-[var(--ok)]',
                      fee: 'GH₵18.00',
                      meta: 'Yesterday · Escrow',
                    },
                    {
                      code: 'DGY-6R3V2C',
                      route: 'Takoradi to Accra',
                      status: 'Inter-city',
                      statusClass: 'text-[var(--ink-muted)]',
                      fee: 'GH₵45.00',
                      meta: 'Dec 28 · Corridor',
                    },
                    {
                      code: 'DGY-2W9L5N',
                      route: 'Tema to Spintex',
                      status: 'Delivered',
                      statusClass: 'text-[var(--ok)]',
                      fee: 'GH₵30.00',
                      meta: 'Dec 24 · Cash',
                    },
                  ].map((row) => (
                    <div key={row.code} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate text-[11.5px] font-bold text-[var(--ink)]">{row.route}</div>
                        <div className="mt-0.5 text-[10px] text-[var(--ink-muted)] tabular-nums">
                          {row.code} · {row.meta}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-[11.5px] font-extrabold text-[var(--ink)] tabular-nums">{row.fee}</div>
                        <div className={`mt-0.5 text-[9.5px] font-bold ${row.statusClass}`}>{row.status}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </PhoneHardwareFrame>
        </div>
      </div>
    </section>
  );
}

/* ==========================================================================
   2. BECOME A COURIER (/runner) LOGGED-OUT SHOWCASE
   ========================================================================== */

type CourierTabId = 'offer' | 'earnings' | 'corridor';

const COURIER_ITEMS: readonly ShowcaseItem<CourierTabId>[] = [
  {
    id: 'offer',
    title: '20-second local parcel offers',
    description: 'Go online on foot, bicycle, scooter, or bike and see your exact 80% take-home before accepting.',
    icon: <IconZap />,
  },
  {
    id: 'earnings',
    title: 'Direct Mobile Money payouts',
    description: 'Escrow fees settle the moment the recipient confirms the 4-digit OTP. Withdraw via MTN, Telecel, or AT.',
    icon: <IconWallet />,
  },
  {
    id: 'corridor',
    title: 'Earn on inter-city trips',
    description: 'Traveling between Accra, Kumasi, Takoradi, or Cape Coast? Post your route and carry verified parcels.',
    icon: <IconRoute />,
  },
];

export function CourierProductShowcase({ onRequireAuth }: { onRequireAuth: () => void }) {
  const [activeTab, setActiveTab] = useState<CourierTabId>('offer');

  return (
    <section className="dash-enter mx-auto max-w-5xl md:-mt-4">
      <div className="grid grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-10">
        {/* Left: Calm editorial headline, clean CTAs, collapsible accordion */}
        <div className="space-y-4 lg:col-span-6 lg:space-y-5">
          <div className="space-y-2.5">
            <h1 className="font-display text-balance text-[clamp(1.65rem,2.5vw,2.2rem)] font-bold leading-[1.12] tracking-[-0.028em] text-[var(--ink)]">
              Deliver on your schedule across Ghana.
            </h1>
            <p className="max-w-[42ch] text-[14px] leading-[1.55] text-[var(--ink-muted)] [text-wrap:pretty] sm:text-[14.5px]">
              Keep 80% of every delivery fee. Complete one-time Ghana Card verification to accept local runs or
              inter-city trips.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
            <Link
              to="/signup?intent=courier"
              className="pressable inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full bg-[#7356ed] px-6 text-[13.5px] font-semibold text-white transition-colors duration-150 hover:bg-[#5d43df] sm:w-auto"
            >
              <span>Apply as courier</span>
              <span aria-hidden="true">→</span>
            </Link>
            <button
              type="button"
              onClick={onRequireAuth}
              className="text-center text-[13.5px] font-medium text-[var(--ink-muted)] underline decoration-[var(--border-strong)] underline-offset-4 transition-colors hover:text-[var(--ink)] sm:text-left"
            >
              Already a courier? Log in
            </button>
          </div>

          <FeatureAccordion
            items={COURIER_ITEMS}
            activeId={activeTab}
            onSelect={setActiveTab}
            ariaLabel="Courier preview features"
          />
        </div>

        {/* Right: Precision courier device mockup */}
        <div className="lg:col-span-6">
          <PhoneHardwareFrame screenKey={activeTab}>
            {activeTab === 'offer' && (
              <>
                <VectorRouteMap mode="route" pickupTag="320m to pickup" dropoffTag="Airport Res." />
                <div className="relative z-10 -mt-3.5 rounded-t-[1.25rem] bg-[var(--bg)] px-4 pb-5 pt-2 shadow-[0_-10px_24px_rgba(9,11,16,0.12)]">
                  <div className="mb-2 h-1 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                    <div className="h-full w-4/5 rounded-full bg-[#7356ed]" />
                  </div>
                  <div className="flex items-baseline justify-between">
                    <div>
                      <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                        Your take-home (80%)
                      </div>
                      <div className="font-display text-lg font-extrabold text-[var(--ink)] tabular-nums">
                        GH₵32.00
                      </div>
                    </div>
                    <span className="rounded-full bg-[#090b10] px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                      16s left
                    </span>
                  </div>

                  <div className="mt-2 space-y-0.5 border-t border-[var(--border)] pt-2 text-[11.5px]">
                    <div className="truncate font-bold text-[var(--ink)]">Osu Oxford St to Airport Residential</div>
                    <div className="text-[10.5px] text-[var(--ink-muted)]">Escrow paid · Small parcel · 3.4 km</div>
                  </div>

                  <div className="mt-2.5 flex gap-2">
                    <div className="flex-1 rounded-full bg-[#7356ed] py-1.5 text-center text-[11.5px] font-bold text-white">
                      Accept delivery
                    </div>
                    <div className="rounded-full border border-[var(--border)] px-3 py-1.5 text-[11.5px] font-semibold text-[var(--ink-muted)]">
                      Decline
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'earnings' && (
              <div className="flex h-full flex-col justify-between px-4 pb-5 pt-11">
                <div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[var(--ink-muted)]">Courier Wallet</span>
                    <span className="font-bold text-[var(--ok)]">GHS · Active</span>
                  </div>
                  <div className="font-display mt-0.5 text-2xl font-extrabold tracking-tight text-[var(--ink)] tabular-nums">
                    GH₵485.00
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-[var(--ink-muted)]">
                    Available for Mobile Money payout
                  </div>

                  <div className="mt-3 divide-y divide-[var(--border)] border-t border-[var(--border)]">
                    {[
                      { title: 'Escrow settlement', sub: 'Osu to East Legon', amount: '+GH₵25.60', positive: true },
                      { title: 'Corridor payout', sub: 'Accra to Kumasi', amount: '+GH₵40.00', positive: true },
                      { title: 'MTN MoMo payout', sub: '024***4812 · Paid', amount: '-GH₵200.00', positive: false },
                      { title: 'Escrow settlement', sub: 'Adum to KNUST', amount: '+GH₵14.40', positive: true },
                    ].map((tx, idx) => (
                      <div key={idx} className="flex items-center justify-between py-2">
                        <div>
                          <div className="text-[11.5px] font-bold text-[var(--ink)]">{tx.title}</div>
                          <div className="text-[10px] text-[var(--ink-muted)]">{tx.sub}</div>
                        </div>
                        <div
                          className={`text-[11.5px] font-extrabold tabular-nums ${
                            tx.positive ? 'text-[var(--ok)]' : 'text-[var(--ink)]'
                          }`}
                        >
                          {tx.amount}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-full bg-[#7356ed] py-2 text-center text-[11.5px] font-bold text-white">
                  Withdraw to Mobile Money
                </div>
              </div>
            )}

            {activeTab === 'corridor' && (
              <>
                <VectorRouteMap mode="corridor" pickupTag="Accra · Circle VIP" dropoffTag="Kumasi · Kejetia" />
                <div className="relative z-10 -mt-3.5 rounded-t-[1.25rem] bg-[var(--bg)] px-4 pb-5 pt-2 shadow-[0_-10px_24px_rgba(9,11,16,0.12)]">
                  <div className="mx-auto mb-2 h-1 w-8 rounded-full bg-[var(--border)]" aria-hidden="true" />
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="font-bold text-[var(--ok)]">Open inter-city trip</span>
                    <span className="font-semibold text-[var(--ink-muted)]">Departs 2:30 PM</span>
                  </div>
                  <div className="font-display mt-0.5 text-[14px] font-extrabold text-[var(--ink)]">
                    Accra to Kumasi
                  </div>
                  <div className="mt-2 flex items-center justify-between border-y border-[var(--border)] py-2 text-[11.5px]">
                    <div>
                      <div className="text-[9.5px] text-[var(--ink-muted)]">Booked slots</div>
                      <div className="font-bold text-[var(--ink)] tabular-nums">2 of 4 filled</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[9.5px] text-[var(--ink-muted)]">Est. take-home</div>
                      <div className="font-display text-[15px] font-extrabold text-[var(--brand-ink)] tabular-nums">
                        GH₵80.00
                      </div>
                    </div>
                  </div>
                  <div className="mt-2.5 rounded-full bg-[#7356ed] py-2 text-center text-[11.5px] font-bold text-white">
                    Post an inter-city trip
                  </div>
                </div>
              </>
            )}
          </PhoneHardwareFrame>
        </div>
      </div>
    </section>
  );
}
