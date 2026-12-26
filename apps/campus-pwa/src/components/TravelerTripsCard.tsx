import { useEffect, useState, type FormEvent } from 'react';
import {
  api,
  DEFAULT_UNIVERSITY_ID,
  formatMinorCurrency,
  GHANA_CORRIDOR_CITIES,
  PARCEL_SIZE_BANDS,
  type ParcelSize,
  type TravelerTripResponse,
} from '@digiyac/shared';

interface TravelerTripsCardProps {
  universityId?: string | null;
}

function defaultDepartureLocal(): string {
  const dt = new Date(Date.now() + 3 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

export function TravelerTripsCard({ universityId }: TravelerTripsCardProps) {
  const [trips, setTrips] = useState<TravelerTripResponse[]>([]);
  const [originCity, setOriginCity] = useState<string>('Takoradi');
  const [destinationCity, setDestinationCity] = useState<string>('Accra');
  const [meetingPoint, setMeetingPoint] = useState('Takoradi VIP Station');
  const [dropoffPoint, setDropoffPoint] = useState('Accra Circle VIP Station');
  const [departureLocal, setDepartureLocal] = useState(defaultDepartureLocal);
  const [maxParcelSize, setMaxParcelSize] = useState<ParcelSize>('SMALL_BOX');
  const [totalSlots, setTotalSlots] = useState(2);
  const [askingGhs, setAskingGhs] = useState('40');
  const [transportNote, setTransportNote] = useState('VIP Bus');
  const [busy, setBusy] = useState(false);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const band = PARCEL_SIZE_BANDS[maxParcelSize];

  async function loadMyTrips() {
    try {
      const res = await api.corridor.myTrips();
      setTrips(res.data ?? []);
    } catch {
      // keep existing state on transient error
    }
  }

  useEffect(() => {
    void loadMyTrips();
  }, []);

  function handleSizeChange(next: ParcelSize) {
    setMaxParcelSize(next);
    setAskingGhs((PARCEL_SIZE_BANDS[next].suggestedMinor / 100).toFixed(0));
  }

  async function handlePostTrip(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const askingFeeMinor = Math.round(Number(askingGhs) * 100);
      await api.corridor.createTrip({
        universityId: universityId ?? DEFAULT_UNIVERSITY_ID,
        originCity,
        destinationCity,
        meetingPoint: meetingPoint.trim(),
        dropoffPoint: dropoffPoint.trim(),
        departureAt: new Date(departureLocal).toISOString(),
        maxParcelSize,
        totalSlots,
        askingFeeMinor,
        transportNote: transportNote.trim() || undefined,
      });
      setSuccess(`Trip posted: ${originCity} to ${destinationCity}`);
      await loadMyTrips();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to post traveler trip');
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel(tripId: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await api.corridor.cancelTrip(tripId);
      setConfirmCancelId(null);
      setSuccess('Traveler trip cancelled.');
      await loadMyTrips();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel trip');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
      <div>
        <h2 className="text-sm font-bold text-[var(--ink)]">Travel &amp; Earn (Inter-City Relay)</h2>
        <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
          Already heading to Accra, Kumasi, or Cape Coast? Carry up to 5 prepaid escrow parcels on your route.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-[var(--danger-tint)] px-3 py-2 text-xs font-medium text-[var(--danger)]">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl bg-[var(--ok-tint)] px-3 py-2 text-xs font-medium text-[var(--ok)]">
          {success}
        </div>
      )}

      <form onSubmit={handlePostTrip} className="space-y-3">
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="trip-origin" className="mb-1 block text-[11px] font-semibold text-[var(--ink)]">
              From city
            </label>
            <select
              id="trip-origin"
              value={originCity}
              onChange={(e) => setOriginCity(e.target.value)}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
            >
              {GHANA_CORRIDOR_CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="trip-dest" className="mb-1 block text-[11px] font-semibold text-[var(--ink)]">
              To city
            </label>
            <select
              id="trip-dest"
              value={destinationCity}
              onChange={(e) => setDestinationCity(e.target.value)}
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
            >
              {GHANA_CORRIDOR_CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <input
            required
            value={meetingPoint}
            onChange={(e) => setMeetingPoint(e.target.value)}
            placeholder="Pickup meeting point (e.g. VIP Station)"
            className="h-10 rounded-xl border border-[var(--border)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
          />
          <input
            required
            value={dropoffPoint}
            onChange={(e) => setDropoffPoint(e.target.value)}
            placeholder="Destination drop-off (e.g. Circle Station)"
            className="h-10 rounded-xl border border-[var(--border)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
          />
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label htmlFor="trip-depart" className="mb-1 block text-[11px] font-semibold text-[var(--ink)]">
              Departure date &amp; time
            </label>
            <input
              id="trip-depart"
              required
              type="datetime-local"
              value={departureLocal}
              onChange={(e) => setDepartureLocal(e.target.value)}
              className="h-10 w-full rounded-xl border border-[var(--border)] px-2.5 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
            />
          </div>
          <div>
            <label htmlFor="trip-note" className="mb-1 block text-[11px] font-semibold text-[var(--ink)]">
              Travel mode
            </label>
            <input
              id="trip-note"
              value={transportNote}
              onChange={(e) => setTransportNote(e.target.value)}
              placeholder="VIP Bus / Private Car / STC"
              className="h-10 w-full rounded-xl border border-[var(--border)] px-3 text-xs text-[var(--ink)] outline-none focus:border-[var(--brand)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(['ENVELOPE', 'SMALL_BOX', 'MEDIUM_BAG'] as const).map((size) => (
            <button
              key={size}
              type="button"
              onClick={() => handleSizeChange(size)}
              className={`pressable rounded-xl border px-2 py-2 text-left text-[11px] font-bold ${
                maxParcelSize === size
                  ? 'border-[#0284c7] bg-[#a9e6ff] text-[#0b2230]'
                  : 'border-[var(--border)] text-[var(--ink-muted)] hover:border-slate-300'
              }`}
            >
              <div>{PARCEL_SIZE_BANDS[size].label}</div>
              <div className="text-[10px] font-medium opacity-80">
                ~{formatMinorCurrency(PARCEL_SIZE_BANDS[size].suggestedMinor, 'GHS')}
              </div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="trip-fee" className="mb-1 block text-[11px] font-semibold text-[var(--ink)]">
              Fee per parcel (GH₵)
            </label>
            <input
              id="trip-fee"
              required
              type="number"
              step="0.5"
              min={band.minMinor / 100}
              max={band.maxMinor / 100}
              value={askingGhs}
              onChange={(e) => setAskingGhs(e.target.value)}
              className="h-10 w-full rounded-xl border border-[var(--border)] px-3 text-xs text-[var(--ink)] tabular-nums outline-none focus:border-[var(--brand)]"
            />
            <div className="mt-0.5 text-[10px] text-[var(--ink-muted)] tabular-nums">
              Band: {formatMinorCurrency(band.minMinor, 'GHS')} to {formatMinorCurrency(band.maxMinor, 'GHS')}
            </div>
          </div>
          <div>
            <label htmlFor="trip-slots" className="mb-1 block text-[11px] font-semibold text-[var(--ink)]">
              Parcel slots (1-5)
            </label>
            <input
              id="trip-slots"
              required
              type="number"
              min={1}
              max={5}
              value={totalSlots}
              onChange={(e) => setTotalSlots(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-[var(--border)] px-3 text-xs text-[var(--ink)] tabular-nums outline-none focus:border-[var(--brand)]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="pressable min-h-10 w-full rounded-full bg-[#a9e6ff] px-4 py-2 text-xs font-bold text-[#0b2230] hover:bg-[#8fdcff] disabled:opacity-50"
        >
          {busy ? 'Posting trip...' : 'Post upcoming trip'}
        </button>
      </form>

      {trips.length > 0 && (
        <div className="space-y-2 border-t border-[var(--border)] pt-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            Your Posted Trips ({trips.length})
          </div>
          {trips.map((trip) => (
            <div
              key={trip.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-xs"
            >
              <div className="min-w-0">
                <div className="font-bold text-[var(--ink)]">
                  {trip.originCity} to {trip.destinationCity} · {formatMinorCurrency(trip.askingFeeMinor, trip.currency)}
                </div>
                <div className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                  {new Date(trip.departureAt).toLocaleString()} · {trip.availableSlots}/{trip.totalSlots} slots left · {trip.status}
                </div>
              </div>
              {trip.status === 'OPEN' && (
                confirmCancelId === trip.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleCancel(trip.id)}
                      className="rounded-full bg-[var(--danger-tint)] px-2.5 py-1 text-[11px] font-bold text-[var(--danger)] hover:opacity-90 disabled:opacity-50"
                    >
                      Confirm cancel
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmCancelId(null)}
                      className="text-[11px] font-semibold text-[var(--ink-muted)] hover:underline disabled:opacity-50"
                    >
                      Keep trip
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmCancelId(trip.id)}
                    className="text-[11px] font-semibold text-[var(--danger)] hover:underline disabled:opacity-50"
                  >
                    Cancel trip
                  </button>
                )
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
