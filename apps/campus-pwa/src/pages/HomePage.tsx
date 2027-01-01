import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  GHANA_POPULAR_PLACES,
  distanceMeters,
  estimateDeliveryFeeMinor,
  formatMinorCurrency,
  type PaymentMode,
} from '@digiyac/shared';
import { CampusMap } from '../components/CampusMap';
import { LocationSearchInput, type SelectedLocation } from '../components/LocationSearchInput';
import { useSession } from '../hooks/useSession';

const QUICK_ERRANDS = [
  { label: 'Documents', presetDescription: 'Envelope or important documents', paymentMode: 'ESCROW' as PaymentMode },
  { label: 'Small parcel', presetDescription: 'Small sealed box or package', paymentMode: 'ESCROW' as PaymentMode },
  { label: 'Food & groceries', presetDescription: 'Meal or grocery bag', paymentMode: 'PAY_ON_DELIVERY' as PaymentMode },
  { label: 'Electronics', presetDescription: 'Phone, laptop, or accessories', paymentMode: 'ESCROW' as PaymentMode },
];

const SPEC_FACTS = [
  { value: 'From GH₵5', label: 'Tapered distance fare' },
  { value: '50m', label: 'GPS arrival geofence' },
  { value: '4-digit', label: 'OTP escrow release' },
  { value: '80%', label: 'Kept by couriers' },
];

const WORKFLOW_STEPS = [
  {
    number: '01',
    title: 'Pin pickup and drop-off',
    body: 'Search any street, landmark, or area across Ghana to lock in your fair distance fare.',
  },
  {
    number: '02',
    title: 'Verified courier check-in',
    body: 'A vetted local courier accepts nearby, enters the 50m geofence, and logs pickup proof.',
  },
  {
    number: '03',
    title: '4-digit OTP escrow release',
    body: 'Prepaid funds release only when your recipient confirms their 4-digit delivery code in person.',
  },
];

export function HomePage() {
  const session = useSession();
  const navigate = useNavigate();
  const [pickup, setPickup] = useState<SelectedLocation>({
    id: GHANA_POPULAR_PLACES[0].id,
    name: GHANA_POPULAR_PLACES[0].name,
    coords: GHANA_POPULAR_PLACES[0].coords,
  });
  const [dropoff, setDropoff] = useState<SelectedLocation>({
    id: GHANA_POPULAR_PLACES[1].id,
    name: GHANA_POPULAR_PLACES[1].name,
    coords: GHANA_POPULAR_PLACES[1].coords,
  });
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('ESCROW');
  const [activeStep, setActiveStep] = useState<0 | 1 | 2>(0);
  const [trackCode, setTrackCode] = useState('');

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
              Send anywhere
            </h1>

            <p className="mt-4 max-w-[36ch] text-base leading-relaxed text-slate-600">
              Keys, documents, or parcels delivered anywhere across Ghana by verified local couriers.
            </p>

            {/* Tight Route Composer with Live Search & GPS */}
            <div className="relative mt-8 space-y-2.5">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-6 bottom-6 left-[21px] z-10 w-px bg-slate-200"
              />

              <LocationSearchInput
                label="Pickup location"
                value={pickup}
                onChange={setPickup}
                biasCoords={pickup.coords}
                markerShape="circle"
                variant="boxed"
                placeholder="Search pickup street, area, or landmark"
              />

              <LocationSearchInput
                label="Drop-off location"
                value={dropoff}
                onChange={setDropoff}
                biasCoords={pickup.coords}
                markerShape="square"
                variant="boxed"
                placeholder="Search drop-off street, area, or landmark"
              />
            </div>

            {/* Quiet Payment Mode Switch */}
            <div className="mt-4 flex items-center gap-5 text-xs" role="group" aria-label="Payment mode">
              <button
                type="button"
                onClick={() => setPaymentMode('ESCROW')}
                aria-pressed={paymentMode === 'ESCROW'}
                className={`pressable py-1 ${paymentMode === 'ESCROW'
                  ? 'font-bold text-[#0b2230] underline decoration-[#7356ed] decoration-2 underline-offset-6'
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
                  ? 'font-bold text-[#0b2230] underline decoration-[#7356ed] decoration-2 underline-offset-6'
                  : 'font-medium text-slate-500 hover:text-[#0b2230]'
                  }`}
              >
                Pay on delivery
              </button>
            </div>

            {/* Primary CTA */}
            <div className="mt-7 flex flex-wrap items-center gap-6">
              <Link
                to="/send"
                state={{
                  pickupId: pickup.id,
                  pickupLabel: pickup.name,
                  pickupCoords: pickup.coords,
                  dropoffId: dropoff.id,
                  dropoffLabel: dropoff.name,
                  dropoffCoords: dropoff.coords,
                  paymentMode,
                }}
                className="pressable inline-flex min-h-12 items-center justify-center rounded-full bg-[#7356ed] px-7 text-sm font-bold text-white tabular-nums hover:bg-[#5d43df]"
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
                <Link
                  to="/login"
                  state={{ from: '/' }}
                  className="text-sm font-medium text-slate-600 underline decoration-slate-300 underline-offset-6 hover:text-[#0b2230] hover:decoration-[#0b2230]"
                >
                  Log in
                </Link>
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
                      pickupLabel: pickup.name,
                      pickupCoords: pickup.coords,
                      dropoffId: dropoff.id,
                      dropoffLabel: dropoff.name,
                      dropoffCoords: dropoff.coords,
                      paymentMode: errand.paymentMode,
                      presetDescription: errand.presetDescription,
                    }}
                    className="pressable rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0b2230] hover:border-[#7356ed] hover:bg-[#f4f1ff]"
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
              alt="Courier walking out of a mobile route map carrying a parcel"
              className="dark-media-frame mx-auto w-full max-w-lg rounded-[20px] object-contain lg:max-w-xl"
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
                    className={`pressable block w-full rounded-xl px-4 py-4 text-left ${selected ? 'bg-[#f4f1ff]' : 'bg-white hover:bg-slate-50'
                      }`}
                  >
                    <div className="flex items-baseline gap-3">
                      <span
                        className={`text-xs font-bold tracking-wider tabular-nums ${selected ? 'text-[#4c35c8]' : 'text-slate-500'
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
            <div className="rounded-2xl bg-[var(--surface)] p-5 sm:p-10">
              <div className="rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <div className="text-xs font-semibold text-slate-500">Live Dispatch Preview</div>
                    <div className="mt-0.5 font-display text-base font-extrabold text-[#0b2230] tabular-nums">
                      DGY-849201
                    </div>
                  </div>
                  <span className="rounded-full bg-[#eeeaff] px-3 py-1 text-xs font-bold text-[#0b2230]">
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
                        {paymentMode === 'ESCROW' ? 'Escrow locked fee' : 'Pay on delivery fee'} ·{' '}
                        {meters < 1000 ? `${meters}m` : `${(meters / 1000).toFixed(1)} km`}
                      </div>
                      <div className="mt-0.5 font-display text-2xl font-extrabold text-[#0b2230] tabular-nums">
                        {formatMinorCurrency(feeMinor, 'GHS')}
                      </div>
                    </div>
                    <Link
                      to="/send"
                      state={{
                        pickupId: pickup.id,
                        pickupLabel: pickup.name,
                        pickupCoords: pickup.coords,
                        dropoffId: dropoff.id,
                        dropoffLabel: dropoff.name,
                        dropoffCoords: dropoff.coords,
                        paymentMode,
                      }}
                      className="pressable inline-flex min-h-10 items-center rounded-full bg-[#7356ed] px-5 text-xs font-bold text-white hover:bg-[#5d43df]"
                    >
                      Dispatch this route
                    </Link>
                  </div>
                )}

                {activeStep === 1 && (
                  <div className="mt-5 space-y-3 border-t border-slate-100 pt-5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-500">Assigned courier</span>
                      <span className="font-bold text-[#0b2230]">Verified courier · Foot</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-500">GPS arrival check</span>
                      <span className="font-bold text-[#4c35c8] tabular-nums">18m from {pickup.name}</span>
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
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#eeeaff]"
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

      {/* Band 4a: Live Ghana Map + Quick Track */}
      <section id="campus-radar" className="mx-auto max-w-6xl border-t border-slate-100 px-5 py-20 sm:px-8 sm:py-28">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="space-y-6 lg:col-span-5">
            <div className="space-y-3">
              <h2 className="font-display text-2xl font-extrabold leading-tight tracking-[-0.025em] text-[#0b2230] sm:text-3xl">
                Live across Ghana
              </h2>
              <p className="max-w-[38ch] text-sm leading-relaxed text-slate-600 sm:text-base">
                Search any street, estate, or landmark across Accra, Takoradi, Kumasi, Cape Coast, Tema, and Tamale with live GPS tracking and fair tapered fares.
              </p>
            </div>

            <form
              onSubmit={handleQuickTrack}
              className="flex h-12 items-center rounded-xl border border-slate-200 bg-white pl-3.5 pr-1.5 focus-within:border-[#7356ed]"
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
                className="pressable shrink-0 rounded-lg bg-[#7356ed] px-4 py-2 text-xs font-bold text-white hover:bg-[#5d43df]"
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
              landmarks={GHANA_POPULAR_PLACES}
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
        <div className="flex flex-col gap-8 rounded-2xl bg-[#2b2046] px-7 py-10 text-white sm:px-12 sm:py-14 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl space-y-2.5">
            <h2 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-white sm:text-3xl">
              Deliver &amp; earn on your route
            </h2>
            <p className="text-sm leading-relaxed text-violet-100/90 sm:text-base">
              Verify your Ghana Card or National ID once, accept deliveries along your daily route, and keep 80% of every fee.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to={session ? '/runner' : '/signup?intent=courier'}
              className="pressable inline-flex min-h-11 items-center rounded-full bg-[#7356ed] px-6 text-sm font-bold text-white hover:bg-[#5d43df]"
            >
              Apply as courier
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
