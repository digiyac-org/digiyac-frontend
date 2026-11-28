import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CAMPUS_LANDMARKS,
  distanceMeters,
  estimateDeliveryFeeMinor,
  formatMinorCurrency,
} from '@digiyac/shared';
import { CampusMap } from '../components/CampusMap';

export function HomePage() {
  const navigate = useNavigate();
  const [trackCode, setTrackCode] = useState('');
  const [pickupId, setPickupId] = useState(CAMPUS_LANDMARKS[1].id);
  const [dropoffId, setDropoffId] = useState(CAMPUS_LANDMARKS[2].id);

  const pickup = CAMPUS_LANDMARKS.find((l) => l.id === pickupId) ?? CAMPUS_LANDMARKS[1];
  const dropoff = CAMPUS_LANDMARKS.find((l) => l.id === dropoffId) ?? CAMPUS_LANDMARKS[2];
  const meters = Math.round(distanceMeters(pickup.coords, dropoff.coords));
  const walkMinutes = Math.max(2, Math.round(meters / 75));
  const feeMinor = estimateDeliveryFeeMinor(pickup.coords, dropoff.coords);

  function handleQuickTrack(e: FormEvent) {
    e.preventDefault();
    const cleaned = trackCode.trim().toUpperCase();
    if (!cleaned) return;
    navigate(`/d/${encodeURIComponent(cleaned)}`);
  }

  return (
    <div className="bg-[var(--bg)]">
      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-10 pb-10 sm:px-6 sm:pt-14 lg:px-8 lg:pt-18">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-semibold text-[var(--ink-muted)]">Campus Package Delivery</p>
          <h1 className="font-display mt-3 text-[clamp(2.35rem,5vw+0.75rem,4.35rem)] font-extrabold leading-[1.06] tracking-[-0.03em] text-[var(--ink)]">
            Send anything across campus in minutes
          </h1>
          <p className="mx-auto mt-5 max-w-[54ch] text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
            Keys, lecture notes, chargers, or warm meals delivered hall-to-faculty by verified students, protected by a 4-digit recipient OTP.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/send"
              className="pressable hover-brand inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[var(--brand)] px-7 py-3 text-sm font-bold text-white sm:w-auto"
            >
              Send a package
            </Link>

            <form
              onSubmit={handleQuickTrack}
              className="flex w-full items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-1 sm:w-auto"
            >
              <input
                value={trackCode}
                onChange={(e) => setTrackCode(e.target.value)}
                placeholder="Track code (DGY-XXXXXX)"
                aria-label="Tracking code"
                className="min-w-0 flex-1 bg-transparent px-4 py-2 text-sm text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)] sm:w-52"
              />
              <button
                type="submit"
                className="pressable hover-surface shrink-0 rounded-full bg-[var(--ink)] px-4 py-2 text-xs font-bold text-white"
              >
                Track
              </button>
            </form>
          </div>
        </div>

        <div className="relative mt-10 overflow-hidden rounded-2xl bg-[var(--surface-2)] sm:mt-14">
          <img
            src="/images/hero-campus-handoff.jpg"
            alt="Two university students smiling during a parcel handoff on a sunlit campus walkway"
            className="aspect-[16/10] w-full object-cover sm:aspect-[21/9]"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/55 to-transparent" />
          <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-white sm:bottom-6 sm:left-6 sm:right-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-black/55 px-3.5 py-1.5 backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-[var(--ok)]" />
              Average hall-to-faculty walk: 9 mins
            </span>
            <span className="rounded-full bg-black/55 px-3.5 py-1.5 backdrop-blur-sm">
              Escrow OTP active at UNILAG Akoka
            </span>
          </div>
        </div>
      </section>

      {/* Sticky contextual sub-navigation */}
      <div className="sticky top-[65px] z-20 hidden border-y border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-md md:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <span className="font-display text-sm font-bold text-[var(--ink)]">Campus Delivery</span>
          <div className="flex items-center gap-6 text-xs font-semibold text-[var(--ink-muted)]">
            <a href="#why-digiyac" className="hover:text-[var(--ink)]">
              Why DIGIYAC
            </a>
            <a href="#instant-quote" className="hover:text-[var(--ink)]">
              Instant Fare Quote
            </a>
            <a href="#how-it-works" className="hover:text-[var(--ink)]">
              OTP Escrow
            </a>
            <Link to="/runner" className="hover:text-[var(--ink)]">
              Become a Courier
            </Link>
            <Link
              to="/send"
              className="pressable hover-brand rounded-full bg-[var(--brand)] px-4 py-2 text-xs font-bold text-white"
            >
              Send now
            </Link>
          </div>
        </div>
      </div>

      {/* 3-Surface Editorial Showcase */}
      <section id="why-digiyac" className="bg-[var(--surface)] py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-[clamp(1.85rem,3.4vw+0.75rem,3rem)] font-extrabold leading-tight tracking-[-0.03em] text-[var(--ink)]">
              Why students send with DIGIYAC
            </h2>
            <p className="mx-auto mt-4 max-w-[54ch] text-base leading-relaxed text-[var(--ink-muted)]">
              Peer-to-peer package handoffs built around hostel gates, lecture halls, and campus corridors without delivery-app guesswork.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Panel 1: Deep Obsidian */}
            <article className="flex min-h-[420px] flex-col justify-between rounded-2xl bg-[var(--surface-dark)] p-8 text-white">
              <div>
                <h3 className="font-display text-2xl font-bold leading-snug tracking-[-0.02em]">
                  Hall-to-faculty in one tap
                </h3>
                <p className="mt-4 text-[15px] leading-[1.65] text-white/80">
                  Verified student couriers already walking or cycling your campus corridor pick up at your hostel porter lodge and hand off directly at the lecture hall.
                </p>
              </div>
              <div className="pt-8">
                <Link
                  to="/send"
                  className="pressable hover-brand inline-flex min-h-11 items-center rounded-full bg-[var(--brand)] px-6 py-2.5 text-sm font-bold text-white"
                >
                  Dispatch a courier
                </Link>
              </div>
            </article>

            {/* Panel 2: Crisp White + Split Bottom Photography */}
            <article className="flex min-h-[420px] flex-col justify-between overflow-hidden rounded-2xl bg-[var(--bg)] text-[var(--ink)]">
              <div className="p-8 pb-6">
                <h3 className="font-display text-2xl font-bold leading-snug tracking-[-0.02em]">
                  Your fee stays locked until handoff
                </h3>
                <p className="mt-4 text-[15px] leading-relaxed text-[var(--ink-muted)]">
                  Choose prepaid Escrow where the delivery fee releases only when your friend reads out their 4-digit OTP, or select Pay on Delivery at the gate.
                </p>
              </div>
              <img
                src="/images/card-escrow-parcel.jpg"
                alt="Student holding a phone and tied parcel with hostel keys on a campus bench"
                loading="lazy"
                className="h-52 w-full object-cover"
              />
            </article>

            {/* Panel 3: Full-Bleed Photographic Scrim */}
            <article className="relative flex min-h-[420px] flex-col justify-between overflow-hidden rounded-2xl p-8 text-white">
              <img
                src="/images/card-student-courier.jpg"
                alt="Student courier walking past university lecture halls checking route on smartphone"
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/55 to-black/35" />
              <div className="relative z-10">
                <h3 className="font-display text-2xl font-bold leading-snug tracking-[-0.02em]">
                  Turn campus walks into daily payouts
                </h3>
                <p className="mt-4 text-[15px] leading-[1.65] text-white/90">
                  Heading to the engineering complex or library anyway? Claim packages along your path and keep 80% of every delivery fee.
                </p>
              </div>
              <div className="relative z-10 pt-8">
                <Link
                  to="/runner"
                  className="pressable inline-flex min-h-11 items-center rounded-full bg-[var(--brand-tint)] px-6 py-2.5 text-sm font-bold text-[var(--ink)] hover:bg-white"
                >
                  Apply as a courier
                </Link>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Live Campus Route Estimator */}
      <section id="instant-quote" className="bg-[var(--bg)] py-16 sm:py-24">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
          <div className="space-y-6 lg:col-span-5">
            <div>
              <h2 className="font-display text-[clamp(1.75rem,3vw+0.75rem,2.65rem)] font-extrabold leading-tight tracking-[-0.03em] text-[var(--ink)]">
                Check any campus route before you send
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[var(--ink-muted)]">
                Transparent distance pricing between hostels, faculties, and campus gates with zero hidden fees.
              </p>
            </div>

            <div className="space-y-3 rounded-2xl bg-[var(--surface)] p-5">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--ink-muted)]">
                  Pickup point
                </label>
                <select
                  value={pickupId}
                  onChange={(e) => setPickupId(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                >
                  {CAMPUS_LANDMARKS.map((lm) => (
                    <option key={lm.id} value={lm.id}>
                      {lm.name} ({lm.zone})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--ink-muted)]">
                  Drop-off point
                </label>
                <select
                  value={dropoffId}
                  onChange={(e) => setDropoffId(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--ink)] outline-none focus:border-[var(--brand)]"
                >
                  {CAMPUS_LANDMARKS.map((lm) => (
                    <option key={lm.id} value={lm.id}>
                      {lm.name} ({lm.zone})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-baseline justify-between border-t border-[var(--border)] pt-4">
                <div>
                  <div className="text-xs font-medium text-[var(--ink-muted)]">Estimated delivery fee</div>
                  <div className="text-xs text-[var(--ink-muted)] tabular-nums">
                    {meters}m · ~{walkMinutes} min campus walk
                  </div>
                </div>
                <div className="font-display text-2xl font-extrabold text-[var(--ink)] tabular-nums">
                  {formatMinorCurrency(feeMinor, 'NGN')}
                </div>
              </div>
            </div>

            <Link
              to="/send"
              state={{ pickupId: pickup.id, dropoffId: dropoff.id }}
              className="pressable hover-brand inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[var(--brand)] px-7 py-3 text-sm font-bold text-white sm:w-auto"
            >
              Continue with this route
            </Link>
          </div>

          <div className="lg:col-span-7">
            <CampusMap
              center={pickup.coords}
              pickupPin={pickup.coords}
              dropoffPin={dropoff.coords}
              heightClass="h-80 sm:h-[420px]"
            />
          </div>
        </div>
      </section>

      {/* 3-Step OTP Protection Sequence */}
      <section id="how-it-works" className="bg-[var(--surface)] py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-[clamp(1.65rem,2.6vw+0.75rem,2.35rem)] font-extrabold tracking-[-0.03em] text-[var(--ink)]">
            Three steps from pickup to verified handoff
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-2xl bg-[var(--bg)] p-6">
              <div className="text-xs font-bold text-[var(--brand)] tabular-nums">01</div>
              <h3 className="font-display mt-2 text-lg font-bold text-[var(--ink)]">
                Pin pickup and hostel gate
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                Drop your pickup and recipient pins, enter your friend&apos;s phone number, and receive a shareable live tracking link immediately.
              </p>
            </div>
            <div className="rounded-2xl bg-[var(--bg)] p-6">
              <div className="text-xs font-bold text-[var(--brand)] tabular-nums">02</div>
              <h3 className="font-display mt-2 text-lg font-bold text-[var(--ink)]">
                Courier logs pickup code and photo
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                Your assigned student courier verifies their 50-meter arrival geofence, enters your 4-digit pickup code, and uploads handoff proof.
              </p>
            </div>
            <div className="rounded-2xl bg-[var(--bg)] p-6">
              <div className="text-xs font-bold text-[var(--brand)] tabular-nums">03</div>
              <h3 className="font-display mt-2 text-lg font-bold text-[var(--ink)]">
                Recipient confirms 4-digit OTP
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                Escrow funds stay locked until your friend shares their 4-digit delivery OTP at drop-off, releasing the courier payout atomically.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
