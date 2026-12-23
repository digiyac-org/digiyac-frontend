import { useEffect, useRef, useState } from 'react';
import { CAMPUS_LANDMARKS, type Coordinates } from '@digiyac/shared';

export interface SelectedLocation {
  id?: string;
  name: string;
  coords: Coordinates;
}

interface SearchSuggestion {
  key: string;
  id?: string;
  name: string;
  subtitle: string;
  coords: Coordinates;
  isCampus?: boolean;
}

interface LocationSearchInputProps {
  label: string;
  eyebrow?: string;
  value: SelectedLocation;
  onChange: (next: SelectedLocation) => void;
  placeholder?: string;
  markerShape: 'circle' | 'square';
  variant?: 'well' | 'boxed';
  rightPaddingClass?: string;
}

const MAPBOX_TOKEN = (import.meta.env.VITE_MAPBOX_TOKEN as string | undefined)?.trim() ?? '';
const TTU_PROXIMITY = '-1.7561,4.9094';
const queryCache = new Map<string, SearchSuggestion[]>();

interface MapboxFeature {
  id?: string;
  properties?: {
    name?: string;
    full_address?: string;
    place_formatted?: string;
    coordinates?: { longitude?: number; latitude?: number };
  };
  geometry?: {
    coordinates?: [number, number];
  };
}

async function searchMapboxGhana(query: string, signal: AbortSignal): Promise<SearchSuggestion[]> {
  const normalized = query.trim().toLowerCase();
  if (normalized.length < 2) return [];
  const cached = queryCache.get(normalized);
  if (cached) return cached;

  if (!MAPBOX_TOKEN) return [];

  const url = `https://api.mapbox.com/search/geocode/v6/forward?q=${encodeURIComponent(
    query.trim(),
  )}&country=GH&proximity=${TTU_PROXIMITY}&limit=5&access_token=${encodeURIComponent(MAPBOX_TOKEN)}`;

  const res = await fetch(url, { signal });
  if (!res.ok) return [];
  const data = (await res.json()) as { features?: MapboxFeature[] };

  const suggestions: SearchSuggestion[] = [];
  for (const feature of data.features ?? []) {
    const name = feature.properties?.name;
    const lng = feature.properties?.coordinates?.longitude ?? feature.geometry?.coordinates?.[0];
    const lat = feature.properties?.coordinates?.latitude ?? feature.geometry?.coordinates?.[1];
    if (!name || typeof lat !== 'number' || typeof lng !== 'number') continue;
    suggestions.push({
      key: `mb-${feature.id ?? `${lat}-${lng}`}`,
      name,
      subtitle: feature.properties?.place_formatted || feature.properties?.full_address || 'Takoradi, Ghana',
      coords: { lat, lng },
    });
  }

  queryCache.set(normalized, suggestions);
  return suggestions;
}

async function reverseGeocodeGhana(coords: Coordinates): Promise<string> {
  if (!MAPBOX_TOKEN) return 'My live location';
  try {
    const url = `https://api.mapbox.com/search/geocode/v6/reverse?longitude=${coords.lng}&latitude=${coords.lat}&limit=1&access_token=${encodeURIComponent(MAPBOX_TOKEN)}`;
    const res = await fetch(url);
    if (!res.ok) return 'My live location';
    const data = (await res.json()) as { features?: MapboxFeature[] };
    const name = data.features?.[0]?.properties?.name;
    return name ? `${name} (GPS)` : 'My live location';
  } catch {
    return 'My live location';
  }
}

export function LocationSearchInput({
  label,
  eyebrow,
  value,
  onChange,
  placeholder = 'Search Takoradi address or landmark',
  markerShape,
  variant = 'boxed',
  rightPaddingClass = 'pr-9',
}: LocationSearchInputProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value.name);
  const [isEditing, setIsEditing] = useState(false);
  const [remoteResults, setRemoteResults] = useState<SearchSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  useEffect(() => {
    if (!isEditing) {
      setQuery(value.name);
    }
  }, [value.name, isEditing]);

  useEffect(() => {
    if (!open) return;
    function handleOutsideClick(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
        setIsEditing(false);
        setQuery(value.name);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open, value.name]);

  useEffect(() => {
    if (!open || !isEditing) {
      setRemoteResults([]);
      setSearching(false);
      return;
    }

    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setRemoteResults([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSearching(true);
      void searchMapboxGhana(trimmed, controller.signal)
        .then((items) => {
          if (!controller.signal.aborted) {
            setRemoteResults(items);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setRemoteResults([]);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setSearching(false);
          }
        });
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, open, isEditing]);

  const localMatches: SearchSuggestion[] = CAMPUS_LANDMARKS.filter((lm) => {
    if (!isEditing || !query.trim()) return true;
    const q = query.trim().toLowerCase();
    return lm.name.toLowerCase().includes(q) || lm.zone.toLowerCase().includes(q);
  }).map((lm) => ({
    key: `ttu-${lm.id}`,
    id: lm.id,
    name: lm.name,
    subtitle: `${lm.zone} · Takoradi`,
    coords: lm.coords,
    isCampus: true,
  }));

  function handleSelect(suggestion: SearchSuggestion) {
    onChange({ id: suggestion.id, name: suggestion.name, coords: suggestion.coords });
    setQuery(suggestion.name);
    setIsEditing(false);
    setOpen(false);
    setGpsError(null);
  }

  function handleUseLiveLocation() {
    if (!navigator.geolocation) {
      setGpsError('Live GPS is not supported on this browser.');
      return;
    }
    setLocating(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const coords: Coordinates = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        const resolvedName = await reverseGeocodeGhana(coords);
        onChange({ name: resolvedName, coords });
        setQuery(resolvedName);
        setIsEditing(false);
        setOpen(false);
        setLocating(false);
      },
      () => {
        setGpsError('Location permission denied. Search an address or pick a Takoradi landmark.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  const containerClasses =
    variant === 'well'
      ? `relative flex h-12 items-center gap-3 px-3 ${rightPaddingClass}`
      : `relative flex h-12 items-center gap-3 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 ${rightPaddingClass} text-[#0b2230] focus-within:border-[#7356ed] focus-within:bg-white`;

  return (
    <div ref={wrapperRef} className="relative">
      <div className={containerClasses}>
        <span
          aria-hidden="true"
          className={
            markerShape === 'circle'
              ? 'relative z-20 h-2.5 w-2.5 shrink-0 rounded-full border-[2.5px] border-[#0b2230] bg-white'
              : 'relative z-20 h-2.5 w-2.5 shrink-0 border-[2.5px] border-[#7356ed] bg-white'
          }
        />

        <div className="min-w-0 flex-1">
          {eyebrow && (
            <div className="text-[10px] font-bold tracking-wide text-slate-500 uppercase">{eyebrow}</div>
          )}
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-label={label}
            aria-expanded={open}
            aria-autocomplete="list"
            value={query}
            placeholder={placeholder}
            onFocus={() => {
              setOpen(true);
              setIsEditing(true);
              inputRef.current?.select();
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsEditing(true);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setOpen(false);
                setIsEditing(false);
                setQuery(value.name);
                inputRef.current?.blur();
              }
            }}
            className={`w-full bg-transparent text-sm text-[#0b2230] placeholder:text-slate-500 outline-none ${
              eyebrow ? 'font-bold' : 'font-semibold'
            }`}
          />
        </div>

        {open && query && (
          <button
            type="button"
            aria-label={`Clear ${label}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setQuery('');
              setIsEditing(true);
              inputRef.current?.focus();
            }}
            className="pressable inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200/70 hover:text-[#0b2230]"
          >
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>

      {open && (
        <div
          role="listbox"
          aria-label={`${label} suggestions`}
          className="absolute right-0 left-0 z-30 mt-1.5 max-h-72 overflow-y-auto rounded-xl bg-white p-1.5 shadow-[0_14px_34px_-12px_rgba(11,34,48,0.22)] ring-1 ring-slate-200/90"
        >
          {/* Live GPS Action */}
          <button
            type="button"
            disabled={locating}
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleUseLiveLocation}
            className="pressable flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-bold text-[#4c35c8] hover:bg-[#f4f1ff] disabled:opacity-60"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
              <circle cx="12" cy="12" r="3.5" fill="currentColor" />
              <path
                d="M12 2v3m0 14v3M2 12h3m14 0h3"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle cx="12" cy="12" r="7" stroke="currentColor" strokeWidth="1.75" />
            </svg>
            <span>{locating ? 'Getting live GPS location...' : 'Use my live location'}</span>
          </button>

          {gpsError && (
            <div role="alert" className="px-3 py-1.5 text-[11px] font-medium text-[var(--danger)]">
              {gpsError}
            </div>
          )}

          {/* Verified TTU Campus Landmarks */}
          {localMatches.length > 0 && (
            <div className="mt-1 border-t border-slate-100 pt-1">
              <div className="px-3 py-1 text-[10px] font-bold tracking-wide text-slate-500 uppercase">
                Popular Takoradi Landmarks
              </div>
              {localMatches.slice(0, isEditing && query.trim() ? 4 : 6).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="option"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelect(item)}
                  className="pressable flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[#0b2230]">{item.name}</div>
                    <div className="truncate text-[11px] text-slate-600">{item.subtitle}</div>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#eeeaff] px-2 py-0.5 text-[10px] font-bold text-[#0b2230]">
                    Pin
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Live Takoradi / Ghana Geocoding Results */}
          {(searching || remoteResults.length > 0) && (
            <div className="mt-1 border-t border-slate-100 pt-1">
              <div className="px-3 py-1 text-[10px] font-bold tracking-wide text-slate-500 uppercase">
                {searching ? 'Searching Takoradi & Ghana...' : 'Nearby Places'}
              </div>
              {remoteResults.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="option"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelect(item)}
                  className="pressable block w-full rounded-lg px-3 py-2 text-left hover:bg-slate-50"
                >
                  <div className="truncate text-xs font-bold text-[#0b2230]">{item.name}</div>
                  <div className="truncate text-[11px] text-slate-600">{item.subtitle}</div>
                </button>
              ))}
            </div>
          )}

          {isEditing && query.trim().length >= 2 && !searching && localMatches.length === 0 && remoteResults.length === 0 && (
            <div className="px-3 py-3 text-xs text-slate-600">
              No places found for &ldquo;{query.trim()}&rdquo;. Try a Takoradi street or area name.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
