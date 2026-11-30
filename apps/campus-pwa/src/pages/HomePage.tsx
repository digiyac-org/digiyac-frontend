import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CAMPUS_LANDMARKS,
  distanceMeters,
  estimateDeliveryFeeMinor,
  formatMinorCurrency,
  type PaymentMode,
} from '@digiyac/shared';
import { CampusMap } from '../components/CampusMap';
import { useSession } from '../hooks/useSession';

interface HomePageProps {
  onRequireAuth: () => void;
}

const SEND_CATEGORIES = [
  {
    title: 'Keys & Passes',
    body: 'Send forgotten hostel keys, ID cards, or access passes between halls in minutes.',
    to: '/send',
    cta: 'Details',
    icon: (
      <svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true">
        <rect x="8" y="16" width="40" height="24" rx="6" fill="#F2F2F2" />
        <circle cx="20" cy="28" r="6" fill="#141414" />
        <path d="M26 28H40M36 28V33" stroke="#4C6B22" strokeWidth="3" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: 'Notes & Lab Gear',
    body: 'Deliver bound handouts, calculators, or lab coats straight to the lecture hall.',
    to: '/send',
    cta: 'Details',
    icon: (
      <svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true">
        <rect x="12" y="10" width="32" height="36" rx="5" fill="#141414" />
        <rect x="18" y="18" width="20" height="3" rx="1.5" fill="#FFFFFF" />
        <rect x="18" y="26" width="14" height="3" rx="1.5" fill="#B5C99A" />
        <rect x="18" y="34" width="18" height="3" rx="1.5" fill="#A3A3A3" />
      </svg>
    ),
  },
  {
    title: 'OTP Escrow',
    body: 'Prepaid delivery fees stay locked until your friend confirms their 4-digit code.',
    to: '/send',
    cta: 'Details',
    icon: (
      <svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true">
        <path d="M28 8L44 15V27C44 37.5 37.1 45.8 28 49C18.9 45.8 12 37.5 12 27V15L28 8Z" fill="#EDF3E4" />
        <path d="M22 28L26.5 32.5L35 23.5" stroke="#4C6B22" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    title: 'Meals & Parcels',
    body: 'Hand off warm food packs, care packages, or chargers across campus corridors.',
    to: '/send',
    cta: 'Details',
    icon: (
      <svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true">
        <rect x="11" y="18" width="34" height="26" rx="5" fill="#F2F2F2" />
        <path d="M20 18V14C20 11.8 21.8 10 24 10H32C34.2 10 36 11.8 36 14V18" stroke="#141414" strokeWidth="3" />
        <rect x="24" y="25" width="8" height="4" rx="2" fill="#4C6B22" />
      </svg>
    ),
  },
  {
    title: 'Track by Code',
    body: 'Share a live tracking link so your friend can follow arrival timing without an app.',
    to: '/orders',
    cta: 'Details',
    icon: (
      <svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true">
        <circle cx="28" cy="24" r="12" fill="#141414" />
        <circle cx="28" cy="24" r="5" fill="#EDF3E4" />
        <path d="M28 36L28 47" stroke="#4C6B22" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: 'Courier Payouts',
    body: 'Verified students claim deliveries along their walk and keep 80% of every fee.',
    to: '/runner',
    cta: 'Details',
    icon: (
      <svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true">
        <circle cx="28" cy="18" r="7" fill="#141414" />
        <path d="M16 42C16 34.8 21.4 30 28 30C34.6 30 40 34.8 40 42" stroke="#4C6B22" strokeWidth="4" strokeLinecap="round" />
      </svg>
    ),
  },
];

export function HomePage({ onRequireAuth }: HomePageProps) {
  const session = useSession();
  const navigate = useNavigate();
  const [pickupId, setPickupId] = useState(CAMPUS_LANDMARKS[1].id);
  const [dropoffId, setDropoffId] = useState(CAMPUS_LANDMARKS[2].id);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('ESCROW');
  const [trackCode, setTrackCode] = useState('');

  const pickup = CAMPUS_LANDMARKS.find((l) => l.id === pickupId) ?? CAMPUS_LANDMARKS[1];
  const dropoff = CAMPUS_LANDMARKS.find((l) => l.id === dropoffId) ?? CAMPUS_LANDMARKS[2];
  const feeMinor = estimateDeliveryFeeMinor(pickup.coords, dropoff.coords);
  const meters = Math.round(distanceMeters(pickup.coords, dropoff.coords));

  function handleQuickTrack(e: FormEvent) {
    e.preventDefault();
    const cleaned = trackCode.trim().toUpperCase();
    if (!cleaned) return;
    navigate(`/d/${encodeURIComponent(cleaned)}`);
  }

  return (
    <div className="bg-white text-[var(--ink)]">
      {/* Section 1: Split Hero on Pure White */}
      <section className="mx-auto max-w-7xl px-4 pt-10 pb-16 sm:px-6 sm:pt-14 lg:px-8 lg:py-18">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Route Composer */}
          <div className="space-y-6 lg:col-span-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-muted)]">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" className="text-[var(--accent)]" aria-hidden="true">
                <path d="M8 1.5C5.24 1.5 3 3.74 3 6.5c0 3.75 5 8 5 8s5-4.25 5-8c0-2.76-2.24-5-5-5zm0 6.75A1.75 1.75 0 1 1 8 4.75a1.75 1.75 0 0 1 0 3.5z" />
              </svg>
              <span>UNILAG, Akoka</span>
              <a
                href="#campus-radar"
                className="text-[var(--ink)] underline underline-offset-4 decoration-[var(--border)] hover:decoration-[var(--ink)]"
              >
                View campus map
              </a>
            </div>

            <h1 className="font-display text-[2.4rem] font-extrabold leading-[1.06] tracking-[-0.03em] text-[var(--ink)] sm:text-5xl lg:text-[3.35rem]">
              Send anything across campus in minutes
            </h1>

            <p className="max-w-[46ch] text-base leading-relaxed text-[var(--ink-muted)]">
              Hostel keys, lecture notes, chargers, or meals handed off by verified student couriers with 4-digit OTP escrow protection.
            </p>

            <div>
              <button
                type="button"
                onClick={() => setPaymentMode((m) => (m === 'ESCROW' ? 'PAY_ON_DELIVERY' : 'ESCROW'))}
                className="pressable inline-flex items-center gap-2 rounded-full bg-[var(--accent-tint)] px-4 py-2 text-sm font-semibold text-[var(--ink)]"
              >
                <svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor" className="text-[var(--accent)]" aria-hidden="true">
                  <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zm.75 3.25v3.19l2.22 1.33-.77 1.29L7.25 8.8V4.75h1.5z" />
                </svg>
                <span>{paymentMode === 'ESCROW' ? 'Dispatch now · Escrow OTP' : 'Dispatch now · Pay at gate'}</span>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <path d="M4.22 6.22a.75.75 0 0 1 1.06 0L8 8.94l2.72-2.72a.75.75 0 1 1 1.06 1.06l-3.25 3.25a.75.75 0 0 1-1.06 0L4.22 7.28a.75.75 0 0 1 0-1.06z" />
                </svg>
              </button>
            </div>

            {/* Stacked Mist Route Inputs */}
            <div className="relative space-y-3">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-7 bottom-7 left-[23px] z-10 w-px bg-[var(--border)]"
              />

              <div className="relative flex h-14 items-center gap-3 rounded-xl bg-[var(--surface)] px-4 text-[var(--ink)]">
                <span
                  aria-hidden="true"
                  className="relative z-20 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border-[3px] border-[var(--ink)] bg-white"
                />
                <select
                  aria-label="Pickup location"
                  value={pickupId}
                  onChange={(e) => setPickupId(e.target.value)}
                  className="min-w-0 flex-1 appearance-none bg-transparent text-sm font-semibold text-[var(--ink)] outline-none"
                >
                  {CAMPUS_LANDMARKS.map((lm) => (
                    <option key={lm.id} value={lm.id}>
                      {lm.name} ({lm.zone})
                    </option>
                  ))}
                </select>
                <Link
                  to="/send"
                  state={{ pickupId: pickup.id, dropoffId: dropoff.id, paymentMode }}
                  aria-label="Open map pin selector"
                  className="shrink-0 p-1 text-[var(--ink)] hover:opacity-70"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M21 3L3 10.53v.98l6.84 2.65L12.48 21h.98L21 3z" />
                  </svg>
                </Link>
              </div>

              <div className="relative flex h-14 items-center gap-3 rounded-xl bg-[var(--surface)] px-4 text-[var(--ink)]">
                <span
                  aria-hidden="true"
                  className="relative z-20 h-3.5 w-3.5 shrink-0 border-[3px] border-[var(--accent)] bg-white"
                />
                <select
                  aria-label="Drop-off location"
                  value={dropoffId}
                  onChange={(e) => setDropoffId(e.target.value)}
                  className="min-w-0 flex-1 appearance-none bg-transparent text-sm font-semibold text-[var(--ink)] outline-none"
                >
                  {CAMPUS_LANDMARKS.map((lm) => (
                    <option key={lm.id} value={lm.id}>
                      {lm.name} ({lm.zone})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-1">
              <Link
                to="/send"
                state={{ pickupId: pickup.id, dropoffId: dropoff.id, paymentMode }}
                className="pressable hover-cta inline-flex min-h-12 items-center justify-center rounded-xl bg-[var(--cta-bg)] px-6 py-3 text-sm font-bold text-white tabular-nums"
              >
                See fee · {formatMinorCurrency(feeMinor, 'NGN')}
              </Link>

              {session ? (
                <Link
                  to="/orders"
                  className="text-sm font-semibold text-[var(--ink)] underline underline-offset-8 decoration-[var(--border)] hover:decoration-[var(--ink)]"
                >
                  Check your recent activity
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className="text-sm font-semibold text-[var(--ink)] underline underline-offset-8 decoration-[var(--border)] hover:decoration-[var(--ink)]"
                >
                  Log in to check your activity
                </button>
              )}
            </div>
          </div>

          {/* Right Single Decisive Sunlit Editorial Photograph */}
          <div className="relative lg:col-span-7">
            <img
              src="/images/hero-campus-handoff.jpg"
              alt="Two university students smiling during a parcel handoff on a sunlit campus walkway"
              className="aspect-[4/3] w-full rounded-2xl object-cover sm:aspect-[16/11]"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[var(--surface)] px-5 py-4 sm:absolute sm:inset-x-5 sm:bottom-5 sm:mt-0 sm:bg-white/95 sm:backdrop-blur-md">
              <div>
                <div className="text-sm font-bold text-[var(--ink)]">Walking between lectures?</div>
                <div className="text-xs text-[var(--ink-muted)]">
                  Average hall-to-faculty walk: 9 mins · Keep 80% per delivery
                </div>
              </div>
              <Link
                to="/runner"
                className="pressable hover-cta inline-flex min-h-10 items-center rounded-full bg-[var(--cta-bg)] px-5 py-2 text-xs font-bold text-white"
              >
                Earn as courier
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Cool-Mist Band — 6 Pure White Bento Cards */}
      <section className="bg-[var(--surface)] py-16 lg:py-22">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-extrabold tracking-[-0.025em] text-[var(--ink)] sm:text-4xl">
            Explore what you can send on DIGIYAC
          </h2>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {SEND_CATEGORIES.map((item) => (
              <article
                key={item.title}
                className="flex items-center justify-between gap-4 rounded-2xl bg-white p-6"
              >
                <div className="flex min-w-0 flex-1 flex-col items-start justify-between gap-5">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[var(--ink)]">{item.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-muted)]">{item.body}</p>
                  </div>
                  <Link
                    to={item.to}
                    className="pressable hover-surface inline-flex min-h-9 items-center rounded-full bg-[var(--surface)] px-4 py-1.5 text-xs font-bold text-[var(--ink)]"
                  >
                    {item.cta}
                  </Link>
                </div>
                <div className="shrink-0">{item.icon}</div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Section 3: Pure White Band — 3-Step Overlapping Obsidian-Badge Photo Cards */}
      <section className="bg-white py-16 lg:py-22">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-extrabold tracking-[-0.025em] text-[var(--ink)] sm:text-4xl">
            How to send a package
          </h2>

          <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
            <article>
              <img
                src="/images/card-escrow-parcel.jpg"
                alt="Pin pickup and drop-off campus landmarks"
                loading="lazy"
                className="ml-4 aspect-[16/10] w-[calc(100%-1rem)] rounded-2xl object-cover"
              />
              <div className="relative z-10 -mt-9 flex h-15 w-15 items-center justify-center rounded-2xl bg-[var(--ink)] text-white">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" />
                </svg>
              </div>
              <h3 className="font-display mt-5 text-lg font-bold text-[var(--ink)]">Pin pickup and drop-off</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                Select your hostel porter lodge and your friend&apos;s faculty or hall on DIGIYAC, then choose Escrow or Pay on Delivery.
              </p>
            </article>

            <article>
              <img
                src="/images/card-student-courier.jpg"
                alt="Student courier accepting campus delivery request"
                loading="lazy"
                className="ml-4 aspect-[16/10] w-[calc(100%-1rem)] rounded-2xl object-cover"
              />
              <div className="relative z-10 -mt-9 flex h-15 w-15 items-center justify-center rounded-2xl bg-[var(--ink)] text-white">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-4.42 0-8 2.24-8 5v1h16v-1c0-2.76-3.58-5-8-5z" />
                </svg>
              </div>
              <h3 className="font-display mt-5 text-lg font-bold text-[var(--ink)]">Get matched with a courier</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                A verified student courier nearby accepts your request, checks into the 50m pickup geofence, and logs your 4-digit pickup code.
              </p>
            </article>

            <article>
              <img
                src="/images/mosaic-hostel-gate.jpg"
                alt="Recipient verifying 4-digit OTP at hostel gate"
                loading="lazy"
                className="ml-4 aspect-[16/10] w-[calc(100%-1rem)] rounded-2xl object-cover"
              />
              <div className="relative z-10 -mt-9 flex h-15 w-15 items-center justify-center rounded-2xl bg-[var(--ink)] text-white">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 2L4 5.5v5.5c0 5.05 3.41 9.77 8 11 4.59-1.23 8-5.95 8-11V5.5L12 2zm-1.5 13.5l-3.5-3.5 1.41-1.41L10.5 12.67l5.09-5.09L17 9l-6.5 6.5z" />
                </svg>
              </div>
              <h3 className="font-display mt-5 text-lg font-bold text-[var(--ink)]">Confirm with 4-digit OTP</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                Track arrival at the drop-off gate in real time. Escrow payouts release only after your friend reads out their 4-digit OTP.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* Section 4: Cool-Mist Band — Campus Radar & Live Tracking */}
      <section id="campus-radar" className="bg-[var(--surface)] py-16 lg:py-22">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-6 lg:col-span-5">
            <h2 className="font-display text-3xl font-extrabold leading-tight tracking-[-0.03em] text-[var(--ink)] sm:text-4xl">
              Sending across faculties today?
            </h2>
            <p className="text-base leading-relaxed text-[var(--ink-muted)]">
              Check live distances ({meters}m between {pickup.name} and {dropoff.name}) or enter a tracking code to follow an active parcel.
            </p>

            <form
              onSubmit={handleQuickTrack}
              className="flex items-center rounded-xl border border-[var(--border)] bg-white p-1.5"
            >
              <input
                value={trackCode}
                onChange={(e) => setTrackCode(e.target.value)}
                placeholder="Enter tracking code (DGY-XXXXXX)"
                aria-label="Tracking code"
                className="min-w-0 flex-1 bg-transparent px-3.5 py-2 text-sm text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)]"
              />
              <button
                type="submit"
                className="pressable hover-cta shrink-0 rounded-lg bg-[var(--cta-bg)] px-4 py-2 text-xs font-bold text-white"
              >
                Track
              </button>
            </form>

            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-tint)] px-5 py-2.5 text-sm font-bold text-[var(--ink)]">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" className="text-[var(--accent)]" aria-hidden="true">
                  <path d="M8 1.5C5.24 1.5 3 3.74 3 6.5c0 3.75 5 8 5 8s5-4.25 5-8c0-2.76-2.24-5-5-5zm0 6.75A1.75 1.75 0 1 1 8 4.75a1.75 1.75 0 0 1 0 3.5z" />
                </svg>
                UNILAG Akoka
              </span>
            </div>
          </div>

          <div className="relative lg:col-span-7">
            <CampusMap
              center={pickup.coords}
              pickupPin={pickup.coords}
              dropoffPin={dropoff.coords}
              heightClass="h-80 sm:h-[400px]"
            />
            <div className="pointer-events-none absolute top-4 left-4 rounded-xl bg-white/95 px-4 py-2.5 text-xs font-bold text-[var(--ink)] backdrop-blur-sm">
              {pickup.name} to {dropoff.name} · {formatMinorCurrency(feeMinor, 'NGN')}
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Pure White Band — More ways to use DIGIYAC */}
      <section className="bg-white py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-extrabold tracking-[-0.025em] text-[var(--ink)] sm:text-4xl">
            More ways to use DIGIYAC
          </h2>

          <div className="mt-10 grid max-w-4xl grid-cols-1 gap-10 md:grid-cols-2">
            <article>
              <img
                src="/images/mosaic-lecture-notes.jpg"
                alt="Student packing lecture notes and charger for campus dispatch"
                loading="lazy"
                className="ml-4 aspect-[16/10] w-[calc(100%-1rem)] rounded-2xl object-cover"
              />
              <div className="relative z-10 -mt-9 flex h-15 w-15 items-center justify-center rounded-2xl bg-[var(--accent-tint)] text-[var(--accent)]">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M20 7h-3V5a2 2 0 0 0-2-2H9a2 2 0 0 0-2 2v2H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2zM9 5h6v2H9V5z" />
                </svg>
              </div>
              <h3 className="font-display mt-5 text-lg font-bold text-[var(--ink)]">
                Send items within minutes
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                Get fast campus delivery of forgotten keys, care packages, chargers, and lecture notes with zero guesswork.
              </p>
              <Link
                to="/send"
                className="mt-4 inline-block text-sm font-bold text-[var(--ink)] underline underline-offset-8 decoration-[var(--border)] hover:decoration-[var(--ink)]"
              >
                Send a package
              </Link>
            </article>

            <article>
              <img
                src="/images/card-student-courier.jpg"
                alt="Student courier walking between campus lecture halls"
                loading="lazy"
                className="ml-4 aspect-[16/10] w-[calc(100%-1rem)] rounded-2xl object-cover"
              />
              <div className="relative z-10 -mt-9 flex h-15 w-15 items-center justify-center rounded-2xl bg-[var(--accent-tint)] text-[var(--accent)]">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 10.41l3.29 3.3-1.42 1.41L11 13.24V6h2z" />
                </svg>
              </div>
              <h3 className="font-display mt-5 text-lg font-bold text-[var(--ink)]">
                Earn along your lecture route
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                Submit your matric KYC once, accept packages along your daily campus walk, and track instant ledger payouts.
              </p>
              <Link
                to="/runner"
                className="mt-4 inline-block text-sm font-bold text-[var(--ink)] underline underline-offset-8 decoration-[var(--border)] hover:decoration-[var(--ink)]"
              >
                Open Courier Hub
              </Link>
            </article>
          </div>
        </div>
      </section>
    </div>
  );
}
