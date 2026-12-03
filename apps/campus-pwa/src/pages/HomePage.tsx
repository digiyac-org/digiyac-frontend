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
    title: 'Keys & IDs',
    body: 'Rush forgotten hostel keys or ID cards between halls in minutes.',
    presetDescription: 'Hostel keys and student ID',
    paymentMode: 'ESCROW' as PaymentMode,
    icon: (
      <svg width="48" height="48" viewBox="0 0 56 56" fill="none" aria-hidden="true">
        <rect x="8" y="16" width="40" height="24" rx="6" fill="#E6F7FF" />
        <circle cx="20" cy="28" r="6" fill="#0B2230" />
        <path d="M26 28H40M36 28V33" stroke="#0284C7" strokeWidth="3" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: 'Notes & Lab Gear',
    body: 'Deliver bound handouts, calculators, or lab coats before class starts.',
    presetDescription: 'Bound lecture notes and lab manual',
    paymentMode: 'ESCROW' as PaymentMode,
    icon: (
      <svg width="48" height="48" viewBox="0 0 56 56" fill="none" aria-hidden="true">
        <rect x="12" y="10" width="32" height="36" rx="5" fill="#A9E6FF" />
        <rect x="18" y="18" width="20" height="3" rx="1.5" fill="#0B2230" />
        <rect x="18" y="26" width="14" height="3" rx="1.5" fill="#0284C7" />
        <rect x="18" y="34" width="18" height="3" rx="1.5" fill="#0B2230" />
      </svg>
    ),
  },
  {
    title: 'Meals & Care Packs',
    body: 'Hand off warm food packs or care parcels from hostel to faculty.',
    presetDescription: 'Warm food pack from hostel',
    paymentMode: 'PAY_ON_DELIVERY' as PaymentMode,
    icon: (
      <svg width="48" height="48" viewBox="0 0 56 56" fill="none" aria-hidden="true">
        <rect x="11" y="18" width="34" height="26" rx="5" fill="#A9E6FF" />
        <path d="M20 18V14C20 11.8 21.8 10 24 10H32C34.2 10 36 11.8 36 14V18" stroke="#0B2230" strokeWidth="3" />
        <rect x="24" y="25" width="8" height="4" rx="2" fill="#0B2230" />
      </svg>
    ),
  },
  {
    title: 'OTP Escrow',
    body: 'Prepaid delivery fees stay locked until your friend reads out their 4-digit OTP.',
    presetDescription: 'Chargers and fragile parcel',
    paymentMode: 'ESCROW' as PaymentMode,
    icon: (
      <svg width="48" height="48" viewBox="0 0 56 56" fill="none" aria-hidden="true">
        <path d="M28 8L44 15V27C44 37.5 37.1 45.8 28 49C18.9 45.8 12 37.5 12 27V15L28 8Z" fill="#E6F7FF" />
        <path d="M22 28L26.5 32.5L35 23.5" stroke="#0B2230" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
];

const GHANA_CAMPUSES = [
  { name: 'TTU Takoradi', status: 'Active', active: true },
  { name: 'KNUST Kumasi', status: 'Next', active: false },
  { name: 'UG Legon', status: 'Planned', active: false },
  { name: 'UCC Cape Coast', status: 'Planned', active: false },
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
    <div className="bg-white text-[#0b2230]">
      {/* Section 1: Compact Split Hero on Pure White */}
      <section className="mx-auto max-w-7xl px-4 pt-6 pb-12 sm:px-6 sm:pt-10 lg:px-8 lg:py-12">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left Compact Route Composer */}
          <div className="max-w-md space-y-4 lg:col-span-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 sm:text-sm">
              <svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor" className="text-[#0284c7]" aria-hidden="true">
                <path d="M8 1.5C5.24 1.5 3 3.74 3 6.5c0 3.75 5 8 5 8s5-4.25 5-8c0-2.76-2.24-5-5-5zm0 6.75A1.75 1.75 0 1 1 8 4.75a1.75 1.75 0 0 1 0 3.5z" />
              </svg>
              <span>TTU, Takoradi</span>
              <a
                href="#campus-radar"
                className="text-[#0b2230] underline underline-offset-4 decoration-slate-300 hover:decoration-[#0b2230]"
              >
                View campus map
              </a>
            </div>

            <h1 className="font-display text-3xl font-extrabold leading-[1.08] tracking-[-0.03em] text-[#0b2230] sm:text-4xl lg:text-[2.75rem]">
              Send on campus
            </h1>

            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              Keys, notes, or parcels delivered by verified TTU couriers.
            </p>

            <div>
              <button
                type="button"
                onClick={() => setPaymentMode((m) => (m === 'ESCROW' ? 'PAY_ON_DELIVERY' : 'ESCROW'))}
                className="pressable inline-flex items-center gap-2 rounded-full bg-[#e6f7ff] px-3.5 py-1.5 text-xs font-bold text-[#0b2230] hover:bg-[#d2f0ff] sm:text-sm"
              >
                <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" className="text-[#0284c7]" aria-hidden="true">
                  <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zm.75 3.25v3.19l2.22 1.33-.77 1.29L7.25 8.8V4.75h1.5z" />
                </svg>
                <span>{paymentMode === 'ESCROW' ? 'Dispatch now · Escrow OTP' : 'Dispatch now · Pay at gate'}</span>
                <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <path d="M4.22 6.22a.75.75 0 0 1 1.06 0L8 8.94l2.72-2.72a.75.75 0 1 1 1.06 1.06l-3.25 3.25a.75.75 0 0 1-1.06 0L4.22 7.28a.75.75 0 0 1 0-1.06z" />
                </svg>
              </button>
            </div>

            {/* Compact Stacked Route Inputs */}
            <div className="relative space-y-2.5">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-6 bottom-6 left-[21px] z-10 w-px bg-slate-300"
              />

              <div className="relative flex h-12 items-center gap-3 rounded-xl bg-slate-100 px-3.5 text-[#0b2230]">
                <span
                  aria-hidden="true"
                  className="relative z-20 flex h-3 w-3 shrink-0 items-center justify-center rounded-full border-[3px] border-[#0b2230] bg-white"
                />
                <select
                  aria-label="Pickup location"
                  value={pickupId}
                  onChange={(e) => setPickupId(e.target.value)}
                  className="min-w-0 flex-1 appearance-none bg-transparent text-sm font-semibold text-[#0b2230] outline-none"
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
                  className="shrink-0 p-1 text-[#0b2230] hover:opacity-70"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M21 3L3 10.53v.98l6.84 2.65L12.48 21h.98L21 3z" />
                  </svg>
                </Link>
              </div>

              <div className="relative flex h-12 items-center gap-3 rounded-xl bg-slate-100 px-3.5 text-[#0b2230]">
                <span
                  aria-hidden="true"
                  className="relative z-20 h-3 w-3 shrink-0 border-[3px] border-[#0284c7] bg-white"
                />
                <select
                  aria-label="Drop-off location"
                  value={dropoffId}
                  onChange={(e) => setDropoffId(e.target.value)}
                  className="min-w-0 flex-1 appearance-none bg-transparent text-sm font-semibold text-[#0b2230] outline-none"
                >
                  {CAMPUS_LANDMARKS.map((lm) => (
                    <option key={lm.id} value={lm.id}>
                      {lm.name} ({lm.zone})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <Link
                to="/send"
                state={{ pickupId: pickup.id, dropoffId: dropoff.id, paymentMode }}
                className="pressable inline-flex min-h-11 items-center justify-center rounded-xl bg-[#a9e6ff] px-5 py-2.5 text-sm font-bold text-[#0b2230] tabular-nums hover:bg-[#8fdcff]"
              >
                See fee · {formatMinorCurrency(feeMinor, 'GHS')}
              </Link>

              {session ? (
                <Link
                  to="/orders"
                  className="text-sm font-semibold text-[#0b2230] underline underline-offset-8 decoration-slate-300 hover:decoration-[#0b2230]"
                >
                  Check your activity
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className="text-sm font-semibold text-[#0b2230] underline underline-offset-8 decoration-slate-300 hover:decoration-[#0b2230]"
                >
                  Log in to check activity
                </button>
              )}
            </div>
          </div>

          {/* Right Delivery Illustration */}
          <div className="flex flex-col items-center lg:col-span-7">
            <img
              src="/images/hero.jpg"
              alt="Courier walking out of a mobile route map carrying a campus parcel"
              className="w-full max-w-xl object-contain"
            />
            <div className="mt-3 flex w-full max-w-xl flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#f3fbff] px-5 py-3.5">
              <div className="text-xs font-semibold text-[#0b2230] sm:text-sm">
                Walking or riding between lectures? Keep 80% per delivery.
              </div>
              <Link
                to="/runner"
                className="pressable inline-flex min-h-9 items-center rounded-full bg-[#a9e6ff] px-4 py-1.5 text-xs font-bold text-[#0b2230] hover:bg-[#8fdcff]"
              >
                Earn as courier
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: 4 Interactive Errand Tiles */}
      <section className="bg-[#f5fbff] py-14 lg:py-18">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-[#0b2230] sm:text-3xl">
              Built for everyday campus errands
            </h2>
            <Link
              to="/send"
              className="text-sm font-bold text-[#0b2230] underline underline-offset-6 decoration-slate-300 hover:decoration-[#0b2230]"
            >
              Start a dispatch
            </Link>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SEND_CATEGORIES.map((item) => (
              <Link
                key={item.title}
                to="/send"
                state={{
                  pickupId: pickup.id,
                  dropoffId: dropoff.id,
                  paymentMode: item.paymentMode,
                  presetDescription: item.presetDescription,
                }}
                className="pressable flex flex-col justify-between gap-5 rounded-2xl bg-white p-5 hover:bg-[#fafdff]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0b2230]">{item.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.body}</p>
                  </div>
                  <div className="shrink-0">{item.icon}</div>
                </div>
                <span className="inline-flex w-fit items-center rounded-full bg-[#e6f7ff] px-3.5 py-1 text-xs font-bold text-[#0b2230]">
                  Send this
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Section 3: 3-Step Cohesive Flat-Vector Sequence */}
      <section className="bg-white py-14 lg:py-18">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-[#0b2230] sm:text-3xl">
            How to send a package
          </h2>

          <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-3">
            <article>
              <div className="rounded-2xl bg-[#f5fbff] p-4">
                <img
                  src="/images/step-pin-campus.jpg"
                  alt="Pin pickup and drop-off campus landmarks on smartphone map"
                  loading="lazy"
                  className="aspect-[16/10] w-full rounded-xl bg-white object-contain"
                />
              </div>
              <div className="relative z-10 -mt-6 ml-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#a9e6ff] text-xs font-extrabold text-[#0b2230] tabular-nums">
                01
              </div>
              <h3 className="font-display mt-4 text-lg font-bold text-[#0b2230]">Pin pickup and drop-off</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Choose your pickup point and your friend&apos;s hostel or faculty at TTU, then pick Escrow or Pay at gate.
              </p>
            </article>

            <article>
              <div className="rounded-2xl bg-[#f5fbff] p-4">
                <img
                  src="/images/step-match-courier.jpg"
                  alt="Verified TTU student courier walking with a parcel"
                  loading="lazy"
                  className="aspect-[16/10] w-full rounded-xl bg-white object-contain"
                />
              </div>
              <div className="relative z-10 -mt-6 ml-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#a9e6ff] text-xs font-extrabold text-[#0b2230] tabular-nums">
                02
              </div>
              <h3 className="font-display mt-4 text-lg font-bold text-[#0b2230]">Matched with a TTU courier</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                A verified student courier nearby accepts your order, checks into the 50m pickup geofence, and logs your 4-digit pickup code.
              </p>
            </article>

            <article>
              <div className="rounded-2xl bg-[#f5fbff] p-4">
                <img
                  src="/images/step-otp-handoff.jpg"
                  alt="Students verifying a 4-digit OTP at the hostel gate"
                  loading="lazy"
                  className="aspect-[16/10] w-full rounded-xl bg-white object-contain"
                />
              </div>
              <div className="relative z-10 -mt-6 ml-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#a9e6ff] text-xs font-extrabold text-[#0b2230] tabular-nums">
                03
              </div>
              <h3 className="font-display mt-4 text-lg font-bold text-[#0b2230]">Confirm with 4-digit OTP</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Share your live link on WhatsApp. Escrow funds release only when your friend confirms their 4-digit delivery OTP.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* Section 4: Live TTU Campus Radar + Ghana Expansion Strip */}
      <section id="campus-radar" className="bg-[#f5fbff] py-14 lg:py-18">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-5 lg:col-span-5">
            <h2 className="font-display text-2xl font-extrabold leading-tight tracking-[-0.03em] text-[#0b2230] sm:text-3xl">
              Live at TTU, expanding across Ghana
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              Check live distances ({meters}m between {pickup.name} and {dropoff.name}) or enter a tracking code to follow an active parcel.
            </p>

            <form
              onSubmit={handleQuickTrack}
              className="flex items-center rounded-xl border border-slate-200 bg-white p-1.5"
            >
              <input
                value={trackCode}
                onChange={(e) => setTrackCode(e.target.value)}
                placeholder="Enter tracking code (DGY-XXXXXX)"
                aria-label="Tracking code"
                className="min-w-0 flex-1 bg-transparent px-3.5 py-2 text-sm text-[#0b2230] outline-none placeholder:text-slate-500"
              />
              <button
                type="submit"
                className="pressable shrink-0 rounded-lg bg-[#a9e6ff] px-4 py-2 text-xs font-bold text-[#0b2230] hover:bg-[#8fdcff]"
              >
                Track
              </button>
            </form>

            <div className="grid grid-cols-2 gap-2 pt-1">
              {GHANA_CAMPUSES.map((campus) => (
                <div
                  key={campus.name}
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs ${campus.active ? 'bg-[#e6f7ff] font-bold text-[#0b2230]' : 'bg-white font-medium text-slate-600'
                    }`}
                >
                  <span>{campus.name}</span>
                  <span className={campus.active ? 'text-[#0284c7]' : 'text-slate-400'}>{campus.status}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="relative lg:col-span-7">
            <CampusMap
              center={pickup.coords}
              pickupPin={pickup.coords}
              dropoffPin={dropoff.coords}
              pickupLabel={pickup.name}
              dropoffLabel={dropoff.name}
              landmarks={CAMPUS_LANDMARKS}
              heightClass="h-80 sm:h-[400px]"
            />
            <div className="pointer-events-none absolute top-4 left-4 z-10 rounded-xl border border-slate-200/80 bg-white/95 px-4 py-2.5 text-xs font-bold text-[#0b2230] shadow-sm backdrop-blur-sm">
              {pickup.name} to {dropoff.name} · {formatMinorCurrency(feeMinor, 'GHS')}
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Student Courier Callout Banner */}
      <section className="bg-white py-14 lg:py-18">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 rounded-2xl bg-[#e6f7ff] p-7 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl space-y-2">
              <h2 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-[#0b2230] sm:text-3xl">
                Earn between lectures at TTU
              </h2>
              <p className="text-sm leading-relaxed text-slate-700 sm:text-base">
                Verify your student ID once, accept deliveries along your daily hostel-to-faculty walk, and keep 80% of every delivery fee.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/runner"
                className="pressable inline-flex min-h-11 items-center rounded-full bg-white px-6 py-2.5 text-sm font-bold text-[#0b2230] hover:bg-slate-50"
              >
                Apply as TTU courier
              </Link>
              <Link
                to="/send"
                className="pressable inline-flex min-h-11 items-center rounded-full bg-[#a9e6ff] px-6 py-2.5 text-sm font-bold text-[#0b2230] hover:bg-[#8fdcff]"
              >
                Send a package
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
