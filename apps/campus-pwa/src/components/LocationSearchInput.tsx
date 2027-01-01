import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  api,
  CAMPUS_LANDMARKS,
  GHANA_POPULAR_PLACES,
  type Coordinates,
} from '@digiyac/shared';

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
  coords: Coordinates | null;
  source: 'popular' | 'remote';
  provider?: string;
  needsDetails?: boolean;
}

interface LocationSearchInputProps {
  label: string;
  eyebrow?: string;
  value: SelectedLocation;
  onChange: (next: SelectedLocation) => void;
  biasCoords?: Coordinates;
  placeholder?: string;
  markerShape: 'circle' | 'square';
  variant?: 'well' | 'boxed';
  rightPaddingClass?: string;
}

const MAX_CLIENT_CACHE = 80;
const MAX_QUERY_CHARS = 120;
const queryCache = new Map<string, SearchSuggestion[]>();

function setClientCache(key: string, value: SearchSuggestion[]) {
  if (queryCache.size >= MAX_CLIENT_CACHE) {
    const oldestKey = queryCache.keys().next().value;
    if (oldestKey !== undefined) {
      queryCache.delete(oldestKey);
    }
  }
  queryCache.set(key, value);
}

function createSessionToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `dgy-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

async function searchPlacesBackend(
  query: string,
  biasCoords: Coordinates | undefined,
  sessionToken: string,
  signal: AbortSignal,
): Promise<SearchSuggestion[]> {
  const normalized = query.trim().toLowerCase().replace(/\s+/g, ' ');
  if (normalized.length < 2) return [];
  const biasKey = biasCoords
    ? `${biasCoords.lat.toFixed(2)},${biasCoords.lng.toFixed(2)}`
    : 'gh';
  const cacheKey = `${normalized}|${biasKey}`;
  const cached = queryCache.get(cacheKey);
  if (cached) return cached;

  const res = await api.geo.searchPlaces(query.trim(), {
    bias: biasCoords,
    limit: 6,
    sessionToken,
    signal,
  });

  const suggestions: SearchSuggestion[] = (res.data ?? []).map((item) => {
    const hasCoords =
      typeof item.lat === 'number' &&
      typeof item.lng === 'number' &&
      Number.isFinite(item.lat) &&
      Number.isFinite(item.lng);
    return {
      key: `geo-${item.id}`,
      id: item.id,
      name: item.name,
      subtitle: item.subtitle || 'Ghana',
      coords: hasCoords ? { lat: item.lat as number, lng: item.lng as number } : null,
      source: 'remote',
      provider: item.provider,
      needsDetails: Boolean(item.needsDetails || !hasCoords),
    };
  });

  // Never cache session-bound predictions (needsDetails) across rotated sessions.
  const hasSessionBoundItems = suggestions.some((item) => item.needsDetails);
  if (suggestions.length > 0 && !hasSessionBoundItems) {
    setClientCache(cacheKey, suggestions);
  }
  return suggestions;
}

async function reverseGeocodeBackend(coords: Coordinates, signal: AbortSignal): Promise<string> {
  try {
    const res = await api.geo.reverseGeocode(coords, signal);
    const name = res.data?.name?.trim();
    if (name && name.toLowerCase() !== 'pinned location') {
      return name;
    }
    return 'My live location';
  } catch {
    return 'My live location';
  }
}

export function LocationSearchInput({
  label,
  eyebrow,
  value,
  onChange,
  biasCoords,
  placeholder = 'Search any street, landmark, or area in Ghana',
  markerShape,
  variant = 'boxed',
  rightPaddingClass = 'pr-9',
}: LocationSearchInputProps) {
  const listboxId = useId();
  const groupHeadingId = useId();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef(true);
  const gpsSeqRef = useRef(0);
  const gpsAbortRef = useRef<AbortController | null>(null);
  const detailsSeqRef = useRef(0);
  const detailsAbortRef = useRef<AbortController | null>(null);
  const sessionTokenRef = useRef<string | null>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value.name);
  const [isEditing, setIsEditing] = useState(false);
  const [remoteResults, setRemoteResults] = useState<SearchSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [resolvingKey, setResolvingKey] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  function getOrCreateSessionToken(): string {
    if (!sessionTokenRef.current) {
      sessionTokenRef.current = createSessionToken();
    }
    return sessionTokenRef.current;
  }

  function cancelPendingGps() {
    gpsSeqRef.current += 1;
    gpsAbortRef.current?.abort();
    gpsAbortRef.current = null;
    if (mountedRef.current) {
      setLocating(false);
    }
  }

  function cancelPendingDetails() {
    const hadInflight = detailsAbortRef.current !== null;
    detailsSeqRef.current += 1;
    detailsAbortRef.current?.abort();
    detailsAbortRef.current = null;
    if (hadInflight) {
      sessionTokenRef.current = null;
    }
    if (mountedRef.current) {
      setResolvingKey(null);
    }
  }

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      gpsSeqRef.current += 1;
      gpsAbortRef.current?.abort();
      gpsAbortRef.current = null;
      detailsSeqRef.current += 1;
      detailsAbortRef.current?.abort();
      detailsAbortRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isEditing) {
      setQuery(value.name);
    }
  }, [value.name, isEditing]);

  useEffect(() => {
    if (!open) return;
    function closeIfOutside(target: EventTarget | null) {
      if (wrapperRef.current && target instanceof Node && !wrapperRef.current.contains(target)) {
        cancelPendingDetails();
        sessionTokenRef.current = null;
        setOpen(false);
        setIsEditing(false);
        setHighlightedIndex(-1);
        setQuery(value.name);
      }
    }
    function handleOutsideMouseDown(event: MouseEvent) {
      closeIfOutside(event.target);
    }
    function handleOutsideFocusIn(event: FocusEvent) {
      closeIfOutside(event.target);
    }
    document.addEventListener('mousedown', handleOutsideMouseDown);
    document.addEventListener('focusin', handleOutsideFocusIn);
    return () => {
      document.removeEventListener('mousedown', handleOutsideMouseDown);
      document.removeEventListener('focusin', handleOutsideFocusIn);
    };
  }, [open, value.name]);

  const biasLat = biasCoords?.lat;
  const biasLng = biasCoords?.lng;

  useEffect(() => {
    if (!open || !isEditing) {
      setRemoteResults([]);
      setSearching(false);
      setSearchError(null);
      return;
    }

    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setRemoteResults([]);
      setSearching(false);
      setSearchError(null);
      return;
    }

    // Clear stale results from prior query immediately and indicate active search during debounce.
    setRemoteResults([]);
    setSearching(true);
    setSearchError(null);

    const controller = new AbortController();
    const activeToken = getOrCreateSessionToken();
    const timer = window.setTimeout(() => {
      const bias =
        typeof biasLat === 'number' && typeof biasLng === 'number'
          ? { lat: biasLat, lng: biasLng }
          : undefined;
      void searchPlacesBackend(trimmed, bias, activeToken, controller.signal)
        .then((items) => {
          if (!controller.signal.aborted && mountedRef.current) {
            setRemoteResults(items);
          }
        })
        .catch((err) => {
          if (!controller.signal.aborted && mountedRef.current) {
            setRemoteResults([]);
            setSearchError(
              err instanceof Error && err.message
                ? err.message
                : 'Place search is temporarily unavailable. Tap the map to drop your pin directly.',
            );
          }
        })
        .finally(() => {
          if (!controller.signal.aborted && mountedRef.current) {
            setSearching(false);
          }
        });
    }, 240);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, open, isEditing, biasLat, biasLng]);

  const localMatches = useMemo<SearchSuggestion[]>(() => {
    const trimmed = query.trim().toLowerCase();
    if (!isEditing || !trimmed) {
      return GHANA_POPULAR_PLACES.slice(0, 6).map((place) => ({
        key: `pop-${place.id}`,
        id: place.id,
        name: place.name,
        subtitle: `${place.zone}, Ghana`,
        coords: place.coords,
        source: 'popular',
      }));
    }

    const combined = [...GHANA_POPULAR_PLACES, ...CAMPUS_LANDMARKS];
    const seen = new Set<string>();
    const matches: SearchSuggestion[] = [];
    for (const place of combined) {
      const hay = `${place.name} ${place.zone}`.toLowerCase();
      if (!hay.includes(trimmed)) continue;
      const dedupeKey = place.name.toLowerCase();
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      matches.push({
        key: `cur-${place.id}`,
        id: place.id,
        name: place.name,
        subtitle: `${place.zone}, Ghana`,
        coords: place.coords,
        source: 'popular',
      });
      if (matches.length >= 4) break;
    }
    return matches;
  }, [isEditing, query]);

  const filteredLocalMatches = useMemo(() => {
    if (remoteResults.length === 0) return localMatches;
    const remoteNames = new Set(remoteResults.map((r) => r.name.toLowerCase()));
    return localMatches.filter((item) => !remoteNames.has(item.name.toLowerCase()));
  }, [localMatches, remoteResults]);

  const isTypingQuery = isEditing && query.trim().length >= 2;
  const orderedSuggestions = useMemo<SearchSuggestion[]>(() => {
    return isTypingQuery
      ? [...remoteResults, ...filteredLocalMatches]
      : [...filteredLocalMatches, ...remoteResults];
  }, [isTypingQuery, remoteResults, filteredLocalMatches]);

  useEffect(() => {
    setHighlightedIndex(-1);
  }, [query, open]);

  const activeOptionId =
    open && highlightedIndex >= 0 && highlightedIndex < orderedSuggestions.length
      ? `${listboxId}-opt-${highlightedIndex}`
      : undefined;

  useEffect(() => {
    if (!activeOptionId) return;
    const el = document.getElementById(activeOptionId);
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeOptionId]);

  function handleSelect(suggestion: SearchSuggestion) {
    if (resolvingKey === suggestion.key) return;
    cancelPendingGps();
    cancelPendingDetails();
    setGpsError(null);

    if (!suggestion.needsDetails && suggestion.coords) {
      sessionTokenRef.current = null;
      onChange({ id: suggestion.id, name: suggestion.name, coords: suggestion.coords });
      setQuery(suggestion.name);
      setIsEditing(false);
      setOpen(false);
      setHighlightedIndex(-1);
      return;
    }

    if (!suggestion.id) {
      setSearchError('Could not resolve coordinates for this place. Tap the map to drop your pin.');
      return;
    }

    const controller = new AbortController();
    detailsAbortRef.current = controller;
    const seq = ++detailsSeqRef.current;
    const tokenForDetails = sessionTokenRef.current ?? undefined;
    setResolvingKey(suggestion.key);
    setSearchError(null);

    void api.geo
      .getPlaceDetails(suggestion.id, tokenForDetails, controller.signal)
      .then((res) => {
        if (!mountedRef.current || seq !== detailsSeqRef.current || controller.signal.aborted) return;
        const resolved = res.data;
        if (
          !resolved ||
          typeof resolved.lat !== 'number' ||
          typeof resolved.lng !== 'number' ||
          !Number.isFinite(resolved.lat) ||
          !Number.isFinite(resolved.lng)
        ) {
          setSearchError('Could not resolve exact coordinates. Try another suggestion or tap the map.');
          return;
        }
        sessionTokenRef.current = null;
        const finalName = resolved.name?.trim() || suggestion.name;
        onChange({
          id: resolved.id,
          name: finalName,
          coords: { lat: resolved.lat, lng: resolved.lng },
        });
        setQuery(finalName);
        setIsEditing(false);
        setOpen(false);
        setHighlightedIndex(-1);
      })
      .catch((err) => {
        if (!mountedRef.current || seq !== detailsSeqRef.current || controller.signal.aborted) return;
        sessionTokenRef.current = null;
        setSearchError(
          err instanceof Error && err.message
            ? err.message
            : 'Could not resolve coordinates for this place. Tap the map to drop your pin.',
        );
      })
      .finally(() => {
        if (mountedRef.current && seq === detailsSeqRef.current) {
          detailsAbortRef.current = null;
          setResolvingKey(null);
        }
      });
  }

  function handleUseLiveLocation() {
    if (!navigator.geolocation) {
      setGpsError('Live GPS is not supported on this browser.');
      return;
    }
    cancelPendingDetails();
    sessionTokenRef.current = null;
    gpsAbortRef.current?.abort();
    const controller = new AbortController();
    gpsAbortRef.current = controller;
    const seq = ++gpsSeqRef.current;

    setLocating(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        if (!mountedRef.current || seq !== gpsSeqRef.current || controller.signal.aborted) return;
        const coords: Coordinates = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        const resolvedName = await reverseGeocodeBackend(coords, controller.signal);
        if (!mountedRef.current || seq !== gpsSeqRef.current || controller.signal.aborted) return;
        onChange({ name: resolvedName, coords });
        setQuery(resolvedName);
        setIsEditing(false);
        setOpen(false);
        setHighlightedIndex(-1);
        setLocating(false);
      },
      () => {
        if (!mountedRef.current || seq !== gpsSeqRef.current || controller.signal.aborted) return;
        setGpsError('Location permission denied. Search any street, area, or landmark in Ghana.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  function handleInputKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        cancelPendingGps();
        cancelPendingDetails();
        sessionTokenRef.current = null;
        setOpen(false);
        setIsEditing(false);
        setHighlightedIndex(-1);
        setQuery(value.name);
      }
      return;
    }

    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setOpen(true);
        setIsEditing(true);
      }
      return;
    }

    if (e.key === 'ArrowDown' && orderedSuggestions.length > 0) {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % orderedSuggestions.length);
      return;
    }
    if (e.key === 'ArrowUp' && orderedSuggestions.length > 0) {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev <= 0 ? orderedSuggestions.length - 1 : prev - 1));
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < orderedSuggestions.length) {
        handleSelect(orderedSuggestions[highlightedIndex]);
      } else if (orderedSuggestions.length > 0 && isTypingQuery && !searching) {
        handleSelect(orderedSuggestions[0]);
      }
    }
  }

  const liveAnnouncement = !open
    ? ''
    : resolvingKey
      ? 'Resolving place coordinates.'
      : isTypingQuery && searching
        ? 'Searching places across Ghana.'
        : isTypingQuery && orderedSuggestions.length > 0
          ? `${orderedSuggestions.length} ${orderedSuggestions.length === 1 ? 'place' : 'places'} found.`
          : isTypingQuery && !searching && orderedSuggestions.length === 0
            ? searchError ?? `No places found for ${query.trim()}.`
            : '';

  const containerClasses =
    variant === 'well'
      ? `relative flex h-12 items-center gap-3 px-3 ${rightPaddingClass}`
      : `relative flex h-12 items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 ${rightPaddingClass} text-[var(--ink)] focus-within:border-[#7356ed] focus-within:bg-[var(--bg)]`;

  return (
    <div ref={wrapperRef} className="relative">
      <div className={containerClasses}>
        <span
          aria-hidden="true"
          className={
            markerShape === 'circle'
              ? 'relative z-20 h-2.5 w-2.5 shrink-0 rounded-full border-[2.5px] border-[var(--ink)] bg-[var(--bg)]'
              : 'relative z-20 h-2.5 w-2.5 shrink-0 border-[2.5px] border-[#7356ed] bg-[var(--bg)]'
          }
        />

        <div className="min-w-0 flex-1">
          {eyebrow && (
            <div className="text-[10px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
              {eyebrow}
            </div>
          )}
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-label={label}
            aria-expanded={open}
            aria-controls={open && orderedSuggestions.length > 0 ? listboxId : undefined}
            aria-activedescendant={activeOptionId}
            aria-autocomplete="list"
            maxLength={MAX_QUERY_CHARS}
            value={query}
            placeholder={placeholder}
            onFocus={() => {
              setOpen(true);
              setIsEditing(true);
              inputRef.current?.select();
            }}
            onChange={(e) => {
              cancelPendingGps();
              cancelPendingDetails();
              setQuery(e.target.value);
              setIsEditing(true);
              setOpen(true);
            }}
            onKeyDown={handleInputKeyDown}
            className={`w-full bg-transparent text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none ${
              eyebrow ? 'font-bold' : 'font-semibold'
            }`}
          />
        </div>

        {open && query && (
          <button
            type="button"
            tabIndex={-1}
            aria-label={`Clear ${label}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              cancelPendingGps();
              cancelPendingDetails();
              sessionTokenRef.current = null;
              setQuery('');
              setIsEditing(true);
              setHighlightedIndex(-1);
              inputRef.current?.focus();
            }}
            className="pressable inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
          >
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>

      <span role="status" aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </span>

      {open && (
        <div className="absolute right-0 left-0 z-30 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1.5 shadow-[0_14px_34px_-12px_rgba(11,34,48,0.28)]">
          {/* Live GPS Action (kept outside role="listbox" for WAI-ARIA 1.2 compliance) */}
          <button
            type="button"
            disabled={locating}
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleUseLiveLocation}
            className="pressable flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-bold text-[var(--brand-ink)] hover:bg-[#7356ed]/10 disabled:opacity-60"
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

          {searchError && orderedSuggestions.length > 0 && (
            <div role="alert" className="px-3 py-1.5 text-[11px] font-medium text-[var(--danger)]">
              {searchError}
            </div>
          )}

          {isTypingQuery && searching && (
            <div className="mt-1 border-t border-[var(--border)] px-3 py-2.5 text-xs font-medium text-[var(--ink-muted)]">
              Searching places across Ghana...
            </div>
          )}

          {orderedSuggestions.length > 0 && (
            <div className="mt-1 border-t border-[var(--border)] pt-1">
              <div
                id={groupHeadingId}
                className="px-3 py-1 text-[10px] font-bold tracking-wide text-[var(--ink-muted)] uppercase"
              >
                {isTypingQuery ? 'Places in Ghana' : 'Popular places across Ghana'}
              </div>
              <div id={listboxId} role="listbox" aria-labelledby={groupHeadingId}>
                {orderedSuggestions.map((item, idx) => {
                  const isActive = idx === highlightedIndex;
                  return (
                    <button
                      key={item.key}
                      id={`${listboxId}-opt-${idx}`}
                      type="button"
                      tabIndex={-1}
                      role="option"
                      aria-selected={isActive}
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => handleSelect(item)}
                      className={`pressable flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition-colors ${
                        isActive ? 'bg-[#7356ed]/12' : 'hover:bg-[var(--surface)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-[var(--ink)]">{item.name}</div>
                        <div className="truncate text-[11px] text-[var(--ink-muted)]">{item.subtitle}</div>
                      </div>
                      {resolvingKey === item.key ? (
                        <span className="shrink-0 rounded-full bg-[#7356ed]/12 px-2 py-0.5 text-[10px] font-bold text-[var(--brand-ink)]">
                          Pinpointing...
                        </span>
                      ) : item.provider === 'digiyac' ? (
                        <span className="shrink-0 rounded-full bg-[#7356ed]/12 px-2 py-0.5 text-[10px] font-bold text-[var(--brand-ink)]">
                          Verified
                        </span>
                      ) : item.source === 'popular' ? (
                        <span className="shrink-0 rounded-full bg-[#7356ed]/12 px-2 py-0.5 text-[10px] font-bold text-[var(--brand-ink)]">
                          Hub
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {isTypingQuery && !searching && orderedSuggestions.length === 0 && (
            <div className="mt-1 border-t border-[var(--border)] px-3 py-3 text-xs text-[var(--ink-muted)]">
              {searchError ??
                `No places found for "${query.trim()}". Try a street, neighborhood, or landmark in Ghana.`}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
