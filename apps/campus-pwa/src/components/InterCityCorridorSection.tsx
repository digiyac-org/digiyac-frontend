import { useEffect, useState, type FormEvent } from 'react';
import {
  api,
  formatMinorCurrency,
  GHANA_CORRIDOR_CITIES,
  PARCEL_SIZE_BANDS,
  type OrderCreatedResponse,
  type ParcelSize,
  type TravelerTripResponse,
} from '@digiyac/shared';
import { ParcelPhotoPicker, type SelectedParcelPhoto } from './ParcelPhotoPicker';
import { ProhibitedItemsAttestation } from './ProhibitedItemsAttestation';

interface InterCityCorridorSectionProps {
  onBooked?: () => void;
}

export function InterCityCorridorSection({ onBooked }: InterCityCorridorSectionProps) {
  const [originCity, setOriginCity] = useState('Takoradi');
  const [destinationCity, setDestinationCity] = useState('Accra');
  const [trips, setTrips] = useState<TravelerTripResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState<TravelerTripResponse | null>(null);

  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [packageDescription, setPackageDescription] = useState('');
  const [parcelSize, setParcelSize] = useState<ParcelSize>('ENVELOPE');
  const [prohibitedItemsConfirmed, setProhibitedItemsConfirmed] = useState(false);
  const [attestationError, setAttestationError] = useState<string | null>(null);
  const [parcelPhoto, setParcelPhoto] = useState<SelectedParcelPhoto | null>(null);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<OrderCreatedResponse | null>(null);

  async function loadTrips(orig = originCity, dest = destinationCity) {
    setLoading(true);
    setError(null);
    try {
      const res = await api.corridor.listTrips(orig, dest);
      setTrips(res.data ?? []);
    } catch {
      setTrips([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTrips(originCity, destinationCity);
  }, [originCity, destinationCity]);

  async function handleBook(e: FormEvent) {
    e.preventDefault();
    if (!selectedTrip || booking) return;
    if (!prohibitedItemsConfirmed) {
      setAttestationError(
        'Please confirm the parcel contains no prohibited items before booking.',
      );
      return;
    }
    setBooking(true);
    setError(null);
    setAttestationError(null);
    try {
      const res = await api.corridor.bookTrip(selectedTrip.id, {
        receiverName: receiverName.trim(),
        receiverPhone: receiverPhone.trim(),
        packageDescription: packageDescription.trim(),
        parcelSize,
        prohibitedItemsConfirmed: true,
      });
      setReceipt(res.data);
      setSelectedTrip(null);
      setReceiverName('');
      setReceiverPhone('');
      setPackageDescription('');
      setProhibitedItemsConfirmed(false);
      setParcelPhoto(null);
      await loadTrips(originCity, destinationCity);
      onBooked?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to book corridor parcel');
    } finally {
      setBooking(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#0369a1]">Inter-City Crowd-Shipping</div>
          <h2 className="mt-0.5 font-display text-lg font-extrabold text-[#0b2230]">
            Send with a verified traveler heading your way
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Prepaid escrow protection and 4-digit OTP handoff for Takoradi, Accra, Kumasi, and Cape Coast routes.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Origin city"
            value={originCity}
            onChange={(e) => setOriginCity(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-[#0b2230]"
          >
            {GHANA_CORRIDOR_CITIES.map((city) => (
              <option key={city} value={city}>
                From {city}
              </option>
            ))}
          </select>
          <select
            aria-label="Destination city"
            value={destinationCity}
            onChange={(e) => setDestinationCity(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-[#0b2230]"
          >
            {GHANA_CORRIDOR_CITIES.map((city) => (
              <option key={city} value={city}>
                To {city}
              </option>
            ))}
          </select>
        </div>
      </div>

      {receipt && (
        <div className="space-y-1.5 rounded-xl border border-[#0284c7]/30 bg-[#a9e6ff]/20 p-4 text-xs text-[#0b2230]">
          <div className="font-bold">
            Corridor parcel booked ({receipt.order.trackingCode}) · Escrow Protected
          </div>
          <div className="tabular-nums">
            Pickup code: <strong>{receipt.pickupCode}</strong> · Delivery OTP: <strong>{receipt.deliveryOtp}</strong>
          </div>
          <div className="text-[11px] text-slate-700">
            Keep your parcel unsealed until the traveler inspects it and logs the pickup photo.
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl bg-[var(--danger-tint)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger)]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
      ) : trips.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-5 text-xs text-slate-600">
          No open traveler trips from <strong>{originCity}</strong> to <strong>{destinationCity}</strong> right now. Try another corridor or post your own trip in the Courier Hub.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {trips.map((trip) => (
            <div
              key={trip.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#0b2230]">
                    {trip.originCity} to {trip.destinationCity}
                  </span>
                  <span className="rounded-full bg-[#e6f7ff] px-2.5 py-0.5 text-[11px] font-bold text-[#0b2230] tabular-nums">
                    {formatMinorCurrency(trip.askingFeeMinor, trip.currency)}
                  </span>
                </div>
                <div className="text-[11px] text-slate-600">
                  {trip.meetingPoint} to {trip.dropoffPoint}
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  {trip.travelerName} · {trip.transportNote || 'Verified traveler'} · Departs{' '}
                  {new Date(trip.departureAt).toLocaleString()}
                </div>
                <div className="text-[11px] font-semibold text-[#0b2230] tabular-nums">
                  Max size: {PARCEL_SIZE_BANDS[trip.maxParcelSize].label} · {trip.availableSlots} slot(s) left
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedTrip(trip);
                  setParcelSize('ENVELOPE');
                  setError(null);
                }}
                className="pressable min-h-9 rounded-full bg-[#a9e6ff] px-4 py-2 text-xs font-bold text-[#0b2230] hover:bg-[#8fdcff]"
              >
                Book escrow slot
              </button>
            </div>
          ))}
        </div>
      )}

      {selectedTrip && (
        <form
          onSubmit={handleBook}
          className="space-y-3 rounded-xl border border-[#0284c7]/40 bg-slate-50 p-4 text-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="font-bold text-[#0b2230]">
              Book {selectedTrip.originCity} to {selectedTrip.destinationCity} ({formatMinorCurrency(selectedTrip.askingFeeMinor, selectedTrip.currency)} Escrow)
            </div>
            <button
              type="button"
              onClick={() => setSelectedTrip(null)}
              className="text-xs font-semibold text-slate-600 hover:text-[#0b2230]"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <input
              required
              value={receiverName}
              onChange={(e) => setReceiverName(e.target.value)}
              placeholder="Recipient full name"
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0b2230] outline-none focus:border-[#0284c7]"
            />
            <input
              required
              type="tel"
              value={receiverPhone}
              onChange={(e) => setReceiverPhone(e.target.value)}
              placeholder="Recipient WhatsApp (+233...)"
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0b2230] outline-none focus:border-[#0284c7]"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <select
              aria-label="Parcel size"
              value={parcelSize}
              onChange={(e) => setParcelSize(e.target.value as ParcelSize)}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0b2230] outline-none focus:border-[#0284c7]"
            >
              {(['ENVELOPE', 'SMALL_BOX', 'MEDIUM_BAG'] as const).map((size) => (
                <option key={size} value={size}>
                  {PARCEL_SIZE_BANDS[size].label}
                </option>
              ))}
            </select>
            <input
              required
              value={packageDescription}
              onChange={(e) => setPackageDescription(e.target.value)}
              placeholder="What are you sending? (e.g. Signed documents)"
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0b2230] outline-none focus:border-[#0284c7] sm:col-span-2"
            />
          </div>

          <ParcelPhotoPicker
            id="corridor-parcel-photo"
            value={parcelPhoto}
            onChange={setParcelPhoto}
            disabled={booking}
          />

          <ProhibitedItemsAttestation
            id="corridor-prohibited-items"
            context="corridor"
            checked={prohibitedItemsConfirmed}
            error={attestationError}
            disabled={booking}
            onChange={(next) => {
              setProhibitedItemsConfirmed(next);
              if (next) setAttestationError(null);
            }}
          />

          <button
            type="submit"
            disabled={booking}
            className="pressable min-h-10 w-full rounded-full bg-[#7356ed] px-5 py-2 text-xs font-bold text-white hover:bg-[#5d43df] disabled:opacity-50"
          >
            {booking ? 'Booking slot...' : 'Confirm inter-city escrow booking'}
          </button>
        </form>
      )}
    </section>
  );
}
