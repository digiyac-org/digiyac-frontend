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

const QUICK_ERRANDS = [
  { label: 'Hostel keys', presetDescription: 'Hostel keys and student ID', paymentMode: 'ESCROW' as PaymentMode },
  { label: 'Lecture notes', presetDescription: 'Bound lecture notes and lab manual', paymentMode: 'ESCROW' as PaymentMode },
  { label: 'Food pack', presetDescription: 'Warm food pack from hostel', paymentMode: 'PAY_ON_DELIVERY' as PaymentMode },
  { label: 'Charger', presetDescription: 'Phone charger and power cable', paymentMode: 'ESCROW' as PaymentMode },
];

const SPEC_FACTS = [
  { value: 'From GH₵5', label: 'Distance-calculated fare' },
  { value: '50m', label: 'GPS arrival geofence' },
  { value: '4-digit', label: 'OTP escrow release' },
  { value: '80%', label: 'Kept by TTU couriers' },
];

const WORKFLOW_STEPS = [
  {
    number: '01',
    title: 'Pin pickup and drop-off',
    body: "Choose your pickup landmark and your friend's hostel or faculty at TTU to lock the fare.",
  },
  {
    number: '02',
    title: 'Verified courier check-in',
    body: 'A vetted student courier accepts nearby, enters the 50m geofence, and logs pickup proof.',
  },
  {
    number: '03',
    title: '4-digit OTP escrow release',
    body: 'Prepaid funds release only when your friend confirms their 4-digit delivery code in person.',
  },
];

export function HomePage({ onRequireAuth }: HomePageProps) {
  const session = useSession();
  const navigate = useNavigate();
  const [pickupId, setPickupId] = useState(CAMPUS_LANDMARKS[1].id);
  const [dropoffId, setDropoffId] = useState(CAMPUS_LANDMARKS[2].id);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('ESCROW');
  const [activeStep, setActiveStep] = useState<0 | 1 | 2>(0);
  const [trackCode, setTrackCode] = useState('');

  const pickup = CAMPUS_LANDMARKS.find((l) => l.id === pickupId) ?? CAMPUS_LANDMARKS[1];
  const dropoff = CAMPUS_LANDMARKS.find((l) => l.id === dropoffId) ?? CAMPUS_LANDMARKS[2];
  const feeMinor = estimateDeliveryFeeMinor(pickup.coords, dropoff.coords);
  const courierShareMinor = Math.round(feeMinor * 0.8);
  const platformFeeMinor = feeMinor - courierShareMinor;
  const meters = Math.round(distanceMeters(pickup.coords, dropoff.coords));

  function handleQuickTrack(e: FormEvent) {
    e.preventDefault();
    const cleaned = trackCode.trim().toUpperCase();
    if (!cleaned) return;
    navigate(`/d/${encodeURIComponent(cleaned)}`);
  }

  return (
    <div className="bg-white text-[#0b2230]">
      {/* Band 1: Spacious Split Hero + 1-Tap Errand Chips */}
      <section className="mx-auto max-w-6xl px-5 pt-12 pb-16 sm:px-8 sm:pt-18 sm:pb-24 lg:py-24">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="max-w-md lg:col-span-5">
            <h1 className="font-display text-4xl font-extrabold leading-[1.06] tracking-[-0.03em] text-[#0b2230] sm:text-5xl">
              Send on campus
            </h1>

            <p className="mt-4 max-w-[36ch] text-base leading-relaxed text-slate-600">
              Keys, notes, or parcels across TTU, Takoradi by verified student couriers.
            </p>

            {/* Tight Route Composer */}
            <div className="relative mt-8 space-y-2.5">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-6 bottom-6 left-[21px] z-10 w-px bg-slate-200"
              />

              <div className="relative flex h-12 items-center gap-3 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 text-[#0b2230] focus-within:border-[#0284c7] focus-within:bg-white">
                <span
                  aria-hidden="true"
                  className="relative z-20 flex h-2.5 w-2.5 shrink-0 rounded-full border-[2.5px] border-[#0b2230] bg-white"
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
                  className="shrink-0 p-1 text-slate-500 hover:text-[#0b2230]"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M21 3L3 10.53v.98l6.84 2.65L12.48 21h.98L21 3z" />
                  </svg>
                </Link>
              </div>

              <div className="relative flex h-12 items-center gap-3 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 text-[#0b2230] focus-within:border-[#0284c7] focus-within:bg-white">
                <span
                  aria-hidden="true"
                  className="relative z-20 h-2.5 w-2.5 shrink-0 border-[2.5px] border-[#0284c7] bg-white"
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

            {/* Quiet Payment Mode Switch */}
            <div className="mt-4 flex items-center gap-5 text-xs" role="group" aria-label="Payment mode">
              <button
                type="button"
                onClick={() => setPaymentMode('ESCROW')}
                aria-pressed={paymentMode === 'ESCROW'}
                className={`pressable py-1 ${paymentMode === 'ESCROW'
                  ? 'font-bold text-[#0b2230] underline decoration-[#0284c7] decoration-2 underline-offset-6'
                  : 'font-medium text-slate-500 hover:text-[#0b2230]'
                  }`}
              >
                Escrow OTP
              </button>
              <button
                type="button"
                onClick={() => setPaymentMode('PAY_ON_DELIVERY')}
                aria-pressed={paymentMode === 'PAY_ON_DELIVERY'}
                className={`pressable py-1 ${paymentMode === 'PAY_ON_DELIVERY'
                  ? 'font-bold text-[#0b2230] underline decoration-[#0284c7] decoration-2 underline-offset-6'
                  : 'font-medium text-slate-500 hover:text-[#0b2230]'
                  }`}
              >
                Pay at gate
              </button>
            </div>

            {/* Primary CTA */}
            <div className="mt-7 flex flex-wrap items-center gap-6">
              <Link
                to="/send"
                state={{ pickupId: pickup.id, dropoffId: dropoff.id, paymentMode }}
                className="pressable inline-flex min-h-12 items-center justify-center rounded-full bg-[#a9e6ff] px-7 text-sm font-bold text-[#0b2230] tabular-nums hover:bg-[#8fdcff]"
              >
                See fee · {formatMinorCurrency(feeMinor, 'GHS')}
              </Link>

              {session ? (
                <Link
                  to="/orders"
                  className="text-sm font-medium text-slate-600 underline decoration-slate-300 underline-offset-6 hover:text-[#0b2230] hover:decoration-[#0b2230]"
                >
                  Check activity
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className="text-sm font-medium text-slate-600 underline decoration-slate-300 underline-offset-6 hover:text-[#0b2230] hover:decoration-[#0b2230]"
                >
                  Log in
                </button>
              )}
            </div>

            {/* 1-Tap Quick Errand Presets */}
            <div className="mt-8 border-t border-slate-100 pt-5">
              <div className="flex flex-wrap items-center gap-2">
                {QUICK_ERRANDS.map((errand) => (
                  <Link
                    key={errand.label}
                    to="/send"
                    state={{
                      pickupId: pickup.id,
                      dropoffId: dropoff.id,
                      paymentMode: errand.paymentMode,
                      presetDescription: errand.presetDescription,
                    }}
                    className="pressable rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0b2230] hover:border-[#0284c7] hover:bg-[#f4faff]"
                  >
                    {errand.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <img
              src="/images/hero.jpg"
              alt="Courier walking out of a mobile route map carrying a campus parcel"
              className="mx-auto w-full max-w-lg object-contain lg:max-w-xl"
            />
          </div>
        </div>
      </section>

      {/* Band 2: Factual Spec Strip */}
      <section aria-label="Platform specifications" className="border-y border-slate-100 bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-2 divide-y divide-slate-100 px-5 sm:px-8 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          {SPEC_FACTS.map((fact) => (
            <div key={fact.label} className="py-7 sm:py-9 lg:px-8 lg:first:pl-0 lg:last:pr-0">
              <div className="font-display text-2xl font-extrabold tracking-[-0.025em] text-[#0b2230] tabular-nums sm:text-3xl">
                {fact.value}
              </div>
              <div className="mt-1.5 text-xs font-medium text-slate-600">{fact.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Band 3: Interactive Product Preview */}
      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28 lg:py-32">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <h2 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-[#0b2230] sm:text-3xl">
              From pin to 4-digit handoff
            </h2>

            <div className="mt-8 space-y-2" role="tablist" aria-label="Delivery workflow steps">
              {WORKFLOW_STEPS.map((step, idx) => {
                const selected = activeStep === idx;
                return (
                  <button
                    key={step.number}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveStep(idx as 0 | 1 | 2)}
                    className={`pressable block w-full rounded-xl px-4 py-4 text-left ${selected ? 'bg-[#f4faff]' : 'bg-white hover:bg-slate-50'
                      }`}
                  >
                    <div className="flex items-baseline gap-3">
                      <span
                        className={`text-xs font-bold tracking-wider tabular-nums ${selected ? 'text-[#0369a1]' : 'text-slate-500'
                          }`}
                      >
                        {step.number}
                      </span>
                      <span className="font-display text-base font-bold text-[#0b2230]">{step.title}</span>
                    </div>
                    <p className="mt-1.5 pl-7 text-sm leading-relaxed text-slate-600">{step.body}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Interactive Order Card Stage */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl bg-[#f4f9fc] p-5 sm:p-10">
              <div className="rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <div className="text-xs font-semibold text-slate-500">Sample TTU Dispatch</div>
                    <div className="mt-0.5 font-display text-base font-extrabold text-[#0b2230] tabular-nums">
                      DGY-849201
                    </div>
                  </div>
                  <span className="rounded-full bg-[#e6f7ff] px-3 py-1 text-xs font-bold text-[#0b2230]">
                    {activeStep === 0 && 'Awaiting pickup'}
                    {activeStep === 1 && 'At 50m geofence'}
                    {activeStep === 2 && 'Delivered · OTP verified'}
                  </span>
                </div>

                {/* Live Route Readout */}
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl bg-slate-50 px-4 py-3">
                    <div className="text-xs font-medium text-slate-500">Pickup</div>
                    <div className="mt-0.5 text-sm font-bold text-[#0b2230]">{pickup.name}</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 px-4 py-3">
                    <div className="text-xs font-medium text-slate-500">Drop-off</div>
                    <div className="mt-0.5 text-sm font-bold text-[#0b2230]">{dropoff.name}</div>
                  </div>
                </div>

                {/* Step-Specific Live Detail */}
                {activeStep === 0 && (
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
                    <div>
                      <div className="text-xs font-medium text-slate-500">
                        {paymentMode === 'ESCROW' ? 'Escrow locked fee' : 'Pay at gate fee'} · {meters}m
                      </div>
                      <div className="mt-0.5 font-display text-2xl font-extrabold text-[#0b2230] tabular-nums">
                        {formatMinorCurrency(feeMinor, 'GHS')}
                      </div>
                    </div>
                    <Link
                      to="/send"
                      state={{ pickupId: pickup.id, dropoffId: dropoff.id, paymentMode }}
                      className="pressable inline-flex min-h-10 items-center rounded-full bg-[#a9e6ff] px-5 text-xs font-bold text-[#0b2230] hover:bg-[#8fdcff]"
                    >
                      Dispatch this route
                    </Link>
                  </div>
                )}

                {activeStep === 1 && (
                  <div className="mt-5 space-y-3 border-t border-slate-100 pt-5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-500">Assigned TTU courier</span>
                      <span className="font-bold text-[#0b2230]">Verified student · Foot</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-500">GPS arrival check</span>
                      <span className="font-bold text-[#0369a1] tabular-nums">18m from {pickup.name}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-500">Pickup proof</span>
                      <span className="font-bold text-[#0b2230]">Photo + 4-digit sender code</span>
                    </div>
                  </div>
                )}

                {activeStep === 2 && (
                  <div className="mt-5 space-y-4 border-t border-slate-100 pt-5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-500">Recipient 4-digit OTP</span>
                      <div className="flex items-center gap-1.5 font-mono text-sm font-extrabold text-[#0b2230] tabular-nums">
                        {['4', '8', '2', '9'].map((digit, i) => (
                          <span
                            key={i}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#e6f7ff]"
                          >
                            {digit}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                      <span className="text-slate-600">
                        Courier payout (80%):{' '}
                        <strong className="text-[#0b2230]">{formatMinorCurrency(courierShareMinor, 'GHS')}</strong>
                      </span>
                      <span className="text-slate-600">
                        Platform fee (20%):{' '}
                        <strong className="text-[#0b2230]">{formatMinorCurrency(platformFeeMinor, 'GHS')}</strong>
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Band 4a: Live TTU Map + Quick Track */}
      <section id="campus-radar" className="mx-auto max-w-6xl border-t border-slate-100 px-5 py-20 sm:px-8 sm:py-28">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="space-y-6 lg:col-span-5">
            <div className="space-y-3">
              <h2 className="font-display text-2xl font-extrabold leading-tight tracking-[-0.025em] text-[#0b2230] sm:text-3xl">
                Live at TTU, Takoradi
              </h2>
              <p className="max-w-[36ch] text-sm leading-relaxed text-slate-600 tabular-nums sm:text-base">
                {meters}m from {pickup.name} to {dropoff.name}. Expanding next to KNUST, UG Legon, and UCC.
              </p>
            </div>

            <form
              onSubmit={handleQuickTrack}
              className="flex h-12 items-center rounded-xl border border-slate-200 bg-white pl-3.5 pr-1.5 focus-within:border-[#0284c7]"
            >
              <input
                value={trackCode}
                onChange={(e) => setTrackCode(e.target.value)}
                placeholder="Tracking code (DGY-XXXXXX)"
                aria-label="Tracking code"
                className="min-w-0 flex-1 bg-transparent text-sm text-[#0b2230] outline-none placeholder:text-slate-500"
              />
              <button
                type="submit"
                className="pressable shrink-0 rounded-lg bg-[#a9e6ff] px-4 py-2 text-xs font-bold text-[#0b2230] hover:bg-[#8fdcff]"
              >
                Track
              </button>
            </form>
          </div>

          <div className="relative lg:col-span-7">
            <CampusMap
              center={pickup.coords}
              pickupPin={pickup.coords}
              dropoffPin={dropoff.coords}
              pickupLabel={pickup.name}
              dropoffLabel={dropoff.name}
              landmarks={CAMPUS_LANDMARKS}
              heightClass="h-80 sm:h-[420px]"
            />
            <div className="pointer-events-none absolute top-4 left-4 z-10 rounded-xl border border-slate-200/90 bg-white/95 px-4 py-2.5 text-xs font-bold text-[#0b2230] tabular-nums backdrop-blur-sm">
              {pickup.name} to {dropoff.name} · {formatMinorCurrency(feeMinor, 'GHS')}
            </div>
          </div>
        </div>
      </section>

      {/* Band 4b: Deep-Slate Courier Anchor */}
      <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8 sm:pb-28">
        <div className="flex flex-col gap-8 rounded-2xl bg-[#0b2230] px-7 py-10 text-white sm:px-12 sm:py-14 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl space-y-2.5">
            <h2 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-white sm:text-3xl">
              Earn between lectures at TTU
            </h2>
            <p className="text-sm leading-relaxed text-sky-100/90 sm:text-base">
              Verify your student ID once, accept deliveries along your daily hostel-to-faculty walk, and keep 80% of every fee.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/runner"
              className="pressable inline-flex min-h-11 items-center rounded-full bg-[#a9e6ff] px-6 text-sm font-bold text-[#0b2230] hover:bg-[#8fdcff]"
            >
              Apply as TTU courier
            </Link>
            <Link
              to="/send"
              className="pressable inline-flex min-h-11 items-center rounded-full border border-white/25 px-6 text-sm font-semibold text-white hover:bg-white/10"
            >
              Send a package
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
