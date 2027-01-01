import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { distanceMeters, type CampusLandmarkPreset, type Coordinates } from '@digiyac/shared';
import {
  loadGoogleMaps,
  subscribeGoogleMapsAuthFailure,
  type GoogleInfoWindowInstance,
  type GoogleMapInstance,
  type GoogleMapsNamespace,
  type GoogleMarkerInstance,
  type GooglePolylineInstance,
} from '../lib/googleMaps';

interface CampusMapProps {
  center: Coordinates;
  pickupPin?: Coordinates;
  dropoffPin?: Coordinates;
  courierPin?: Coordinates | null;
  courierHeading?: number | null;
  courierEtaLabel?: string | null;
  pickupLabel?: string;
  dropoffLabel?: string;
  landmarks?: CampusLandmarkPreset[];
  activeMode?: 'pickup' | 'dropoff';
  focusRequest?: { coords: Coordinates; seq: number } | null;
  onSelectPin?: (coords: Coordinates, target?: 'pickup' | 'dropoff') => void;
  heightClass?: string;
  layerToggleClassName?: string;
  recenterClassName?: string;
}

type MapMode = 'street' | 'satellite';

const GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() ?? '';
const MAPBOX_TOKEN = (import.meta.env.VITE_MAPBOX_TOKEN as string | undefined)?.trim() ?? '';
const OPENFREEMAP_STREET_URL = 'https://tiles.openfreemap.org/styles/liberty';

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function animateCoordinates(
  from: Coordinates,
  to: Coordinates,
  onStep: (pos: Coordinates) => void,
  durationMs = 850,
): () => void {
  const latDelta = to.lat - from.lat;
  const lngDelta = to.lng - from.lng;
  if (
    prefersReducedMotion() ||
    (Math.abs(latDelta) < 0.000002 && Math.abs(lngDelta) < 0.000002) ||
    Math.abs(latDelta) > 0.05 ||
    Math.abs(lngDelta) > 0.05
  ) {
    onStep(to);
    return () => {};
  }

  let frameId = 0;
  let cancelled = false;
  const start = performance.now();

  const tick = (now: number) => {
    if (cancelled) return;
    const t = Math.min(1, (now - start) / durationMs);
    const eased = 1 - Math.pow(1 - t, 3);
    onStep({
      lat: from.lat + latDelta * eased,
      lng: from.lng + lngDelta * eased,
    });
    if (t < 1) {
      frameId = window.requestAnimationFrame(tick);
    }
  };

  frameId = window.requestAnimationFrame(tick);
  return () => {
    cancelled = true;
    if (frameId) window.cancelAnimationFrame(frameId);
  };
}

function MapLayerToggle({
  mapMode,
  onChange,
  className,
}: {
  mapMode: MapMode;
  onChange: (mode: MapMode) => void;
  className: string;
}) {
  return (
    <div
      role="group"
      aria-label="Map layer mode"
      className={`absolute z-10 inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface)]/95 p-0.5 shadow-sm backdrop-blur-sm ${className}`}
    >
      <button
        type="button"
        onClick={() => onChange('street')}
        aria-pressed={mapMode === 'street'}
        className={`min-h-8 rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
          mapMode === 'street' ? 'bg-[#7356ed] text-white' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
        }`}
      >
        Map
      </button>
      <button
        type="button"
        onClick={() => onChange('satellite')}
        aria-pressed={mapMode === 'satellite'}
        className={`min-h-8 rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
          mapMode === 'satellite' ? 'bg-[#7356ed] text-white' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
        }`}
      >
        Satellite
      </button>
    </div>
  );
}

function MapRecenterButton({ onClick, className }: { onClick: () => void; className: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Recenter map on delivery route"
      className={`pressable absolute z-10 inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)]/95 px-3 py-1.5 text-xs font-bold text-[var(--ink)] shadow-sm backdrop-blur-sm hover:bg-[var(--surface-2)] ${className}`}
    >
      <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <circle cx="10" cy="10" r="3" stroke="currentColor" strokeWidth="1.8" />
        <path
          d="M10 2.5V5M10 15V17.5M2.5 10H5M15 10H17.5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
      <span>Recenter</span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Native Google Maps Implementation (Richest Ghana POIs & Walking Routes)    */
/* -------------------------------------------------------------------------- */

function GoogleCampusMap({
  center,
  pickupPin,
  dropoffPin,
  courierPin,
  courierHeading,
  courierEtaLabel,
  pickupLabel,
  dropoffLabel,
  landmarks,
  activeMode = 'dropoff',
  focusRequest,
  onSelectPin,
  heightClass = 'h-64',
  layerToggleClassName = 'bottom-3 left-3',
  recenterClassName = 'right-3 bottom-10',
  onFallback,
}: CampusMapProps & { onFallback: () => void }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gmapsRef = useRef<GoogleMapsNamespace | null>(null);
  const mapRef = useRef<GoogleMapInstance | null>(null);
  const mapClickListenerRef = useRef<{ remove: () => void } | null>(null);
  const pickupMarkerRef = useRef<GoogleMarkerInstance | null>(null);
  const pickupDragListenerRef = useRef<{ remove: () => void } | null>(null);
  const dropoffMarkerRef = useRef<GoogleMarkerInstance | null>(null);
  const dropoffDragListenerRef = useRef<{ remove: () => void } | null>(null);
  const courierMarkerRef = useRef<GoogleMarkerInstance | null>(null);
  const lastCourierPosRef = useRef<Coordinates | null>(null);
  const didFitCourierRef = useRef(false);
  const didInitialFitRef = useRef(false);
  const didReceiveFocusRef = useRef(false);
  const zoomCapTimerRef = useRef<number | null>(null);
  const courierActiveRef = useRef(Boolean(courierPin));
  courierActiveRef.current = Boolean(courierPin);
  const landmarkMarkersRef = useRef<GoogleMarkerInstance[]>([]);
  const landmarkListenersRef = useRef<Array<{ remove: () => void }>>([]);
  const routeCasingRef = useRef<GooglePolylineInstance | null>(null);
  const routeLineRef = useRef<GooglePolylineInstance | null>(null);
  const infoWindowRef = useRef<GoogleInfoWindowInstance | null>(null);

  const [mapMode, setMapMode] = useState<MapMode>('street');
  const [ready, setReady] = useState(false);

  const onSelectPinRef = useRef(onSelectPin);
  onSelectPinRef.current = onSelectPin;
  const onFallbackRef = useRef(onFallback);
  onFallbackRef.current = onFallback;

  useEffect(() => {
    let cancelled = false;
    const unsubscribeAuth = subscribeGoogleMapsAuthFailure(() => {
      if (!cancelled) onFallbackRef.current();
    });

    void loadGoogleMaps(GOOGLE_MAPS_API_KEY)
      .then((gmaps) => {
        if (cancelled || !containerRef.current) return;
        gmapsRef.current = gmaps;

        const map = new gmaps.Map(containerRef.current, {
          center: { lat: center.lat, lng: center.lng },
          zoom: 16,
          mapTypeId: 'roadmap',
          disableDefaultUI: true,
          zoomControl: true,
          gestureHandling: 'greedy',
          clickableIcons: true,
        });

        infoWindowRef.current = new gmaps.InfoWindow();
        routeCasingRef.current = new gmaps.Polyline({
          path: [],
          map,
          strokeColor: '#ffffff',
          strokeOpacity: 0.95,
          strokeWeight: 8,
          zIndex: 1,
        });
        routeLineRef.current = new gmaps.Polyline({
          path: [],
          map,
          strokeColor: '#7356ed',
          strokeOpacity: 1,
          strokeWeight: 4.5,
          zIndex: 2,
        });

        mapClickListenerRef.current = map.addListener('click', (event) => {
          if (!event.latLng) return;
          onSelectPinRef.current?.({
            lat: event.latLng.lat(),
            lng: event.latLng.lng(),
          });
        });

        mapRef.current = map;
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) onFallbackRef.current();
      });

    return () => {
      cancelled = true;
      unsubscribeAuth();
      mapClickListenerRef.current?.remove();
      mapClickListenerRef.current = null;
      pickupDragListenerRef.current?.remove();
      pickupDragListenerRef.current = null;
      dropoffDragListenerRef.current?.remove();
      dropoffDragListenerRef.current = null;
      pickupMarkerRef.current?.setMap(null);
      pickupMarkerRef.current = null;
      dropoffMarkerRef.current?.setMap(null);
      dropoffMarkerRef.current = null;
      courierMarkerRef.current?.setMap(null);
      courierMarkerRef.current = null;
      lastCourierPosRef.current = null;
      didFitCourierRef.current = false;
      didInitialFitRef.current = false;
      didReceiveFocusRef.current = false;
      if (zoomCapTimerRef.current !== null) {
        window.clearTimeout(zoomCapTimerRef.current);
        zoomCapTimerRef.current = null;
      }
      landmarkListenersRef.current.forEach((l) => l.remove());
      landmarkListenersRef.current = [];
      landmarkMarkersRef.current.forEach((m) => m.setMap(null));
      landmarkMarkersRef.current = [];
      routeCasingRef.current?.setMap(null);
      routeLineRef.current?.setMap(null);
      infoWindowRef.current?.close();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setMapTypeId(mapMode === 'satellite' ? 'hybrid' : 'roadmap');
  }, [mapMode, ready]);

  useEffect(() => {
    const gmaps = gmapsRef.current;
    const map = mapRef.current;
    if (!ready || !gmaps || !map) return;

    landmarkListenersRef.current.forEach((l) => l.remove());
    landmarkListenersRef.current = [];
    landmarkMarkersRef.current.forEach((m) => m.setMap(null));
    landmarkMarkersRef.current = (landmarks ?? []).map((lm) => {
      const marker = new gmaps.Marker({
        position: { lat: lm.coords.lat, lng: lm.coords.lng },
        map,
        title: `${lm.name} (${lm.zone})`,
        icon: {
          path: gmaps.SymbolPath.CIRCLE,
          scale: 6,
          fillColor: '#ffffff',
          fillOpacity: 1,
          strokeColor: '#7356ed',
          strokeWeight: 2.5,
        },
        zIndex: 3,
      });
      const clickHandle = marker.addListener('click', () => {
        const content = document.createElement('div');
        content.style.fontFamily = 'Manrope, sans-serif';
        content.style.fontSize = '12px';
        content.style.color = '#0b2230';
        content.style.padding = '2px 4px';

        const title = document.createElement('strong');
        title.textContent = lm.name;
        content.appendChild(title);

        content.appendChild(document.createElement('br'));

        const zone = document.createElement('span');
        zone.style.color = '#475569';
        zone.textContent = lm.zone;
        content.appendChild(zone);

        infoWindowRef.current?.setContent(content);
        infoWindowRef.current?.open({ map, anchor: marker });
      });
      landmarkListenersRef.current.push(clickHandle);
      return marker;
    });
  }, [landmarks, ready]);

  // Persistent pickup/dropoff markers + route polyline (never rebuilt on label changes).
  useEffect(() => {
    const gmaps = gmapsRef.current;
    const map = mapRef.current;
    if (!ready || !gmaps || !map) return;

    const isDraggable = Boolean(onSelectPinRef.current);

    if (pickupPin) {
      if (!pickupMarkerRef.current) {
        const marker = new gmaps.Marker({
          position: { lat: pickupPin.lat, lng: pickupPin.lng },
          map,
          draggable: isDraggable,
          title: pickupLabel ? `Pickup: ${pickupLabel}` : 'Pickup (A)',
          label: { text: 'A', color: '#ffffff', fontWeight: '800', fontSize: '12px' },
          icon: {
            path: gmaps.SymbolPath.CIRCLE,
            scale: 13,
            fillColor: '#7356ed',
            fillOpacity: 1,
            strokeColor: '#4c35c8',
            strokeWeight: 2.2,
          },
          zIndex: 10,
        });
        if (isDraggable) {
          pickupDragListenerRef.current = marker.addListener('dragend', (event) => {
            if (!event?.latLng) return;
            onSelectPinRef.current?.({ lat: event.latLng.lat(), lng: event.latLng.lng() }, 'pickup');
          });
        }
        pickupMarkerRef.current = marker;
      } else {
        pickupMarkerRef.current.setPosition({ lat: pickupPin.lat, lng: pickupPin.lng });
      }
    } else if (pickupMarkerRef.current) {
      pickupDragListenerRef.current?.remove();
      pickupDragListenerRef.current = null;
      pickupMarkerRef.current.setMap(null);
      pickupMarkerRef.current = null;
    }

    if (dropoffPin) {
      if (!dropoffMarkerRef.current) {
        const marker = new gmaps.Marker({
          position: { lat: dropoffPin.lat, lng: dropoffPin.lng },
          map,
          draggable: isDraggable,
          title: dropoffLabel ? `Drop-off: ${dropoffLabel}` : 'Drop-off (B)',
          label: { text: 'B', color: '#ffffff', fontWeight: '800', fontSize: '12px' },
          icon: {
            path: gmaps.SymbolPath.CIRCLE,
            scale: 13,
            fillColor: '#2b2046',
            fillOpacity: 1,
            strokeColor: '#ffffff',
            strokeWeight: 2.2,
          },
          zIndex: 11,
        });
        if (isDraggable) {
          dropoffDragListenerRef.current = marker.addListener('dragend', (event) => {
            if (!event?.latLng) return;
            onSelectPinRef.current?.({ lat: event.latLng.lat(), lng: event.latLng.lng() }, 'dropoff');
          });
        }
        dropoffMarkerRef.current = marker;
      } else {
        dropoffMarkerRef.current.setPosition({ lat: dropoffPin.lat, lng: dropoffPin.lng });
      }
    } else if (dropoffMarkerRef.current) {
      dropoffDragListenerRef.current?.remove();
      dropoffDragListenerRef.current = null;
      dropoffMarkerRef.current.setMap(null);
      dropoffMarkerRef.current = null;
    }

    if (!pickupPin || !dropoffPin) {
      routeCasingRef.current?.setPath([]);
      routeLineRef.current?.setPath([]);
      return;
    }

    const fallbackPath = [
      { lat: pickupPin.lat, lng: pickupPin.lng },
      { lat: dropoffPin.lat, lng: dropoffPin.lng },
    ];
    routeCasingRef.current?.setPath(fallbackPath);
    routeLineRef.current?.setPath(fallbackPath);

    const shouldAutoFit =
      (!onSelectPinRef.current && !courierActiveRef.current) ||
      (!didInitialFitRef.current && !didReceiveFocusRef.current);

    const fitPath = (path: { lat: number; lng: number }[]) => {
      if (path.length < 2) return;
      const bounds = new gmaps.LatLngBounds();
      for (const pt of path) bounds.extend(pt);
      map.fitBounds(bounds, { top: 72, right: 80, bottom: 60, left: 72 });
      if (zoomCapTimerRef.current !== null) {
        window.clearTimeout(zoomCapTimerRef.current);
      }
      zoomCapTimerRef.current = window.setTimeout(() => {
        zoomCapTimerRef.current = null;
        const z = map.getZoom();
        if (z && z > 17) map.setZoom(17);
      }, 120);
    };

    if (shouldAutoFit) {
      didInitialFitRef.current = true;
      fitPath(fallbackPath);
    }

    const straightMeters = distanceMeters(pickupPin, dropoffPin);
    if (straightMeters < 10 || straightMeters > 400_000) {
      return;
    }

    let cancelled = false;
    const directions = new gmaps.DirectionsService();
    directions.route(
      {
        origin: { lat: pickupPin.lat, lng: pickupPin.lng },
        destination: { lat: dropoffPin.lat, lng: dropoffPin.lng },
        travelMode: straightMeters > 5_000 ? 'DRIVING' : 'WALKING',
      },
      (result, status) => {
        if (cancelled || status !== 'OK') return;
        const overview = result?.routes?.[0]?.overview_path;
        if (!overview || overview.length < 2) return;
        const roadPath = overview.map((pt) => ({ lat: pt.lat(), lng: pt.lng() }));
        routeCasingRef.current?.setPath(roadPath);
        routeLineRef.current?.setPath(roadPath);
        if (!onSelectPinRef.current && !courierActiveRef.current) {
          fitPath(roadPath);
        }
      },
    );

    return () => {
      cancelled = true;
      if (zoomCapTimerRef.current !== null) {
        window.clearTimeout(zoomCapTimerRef.current);
        zoomCapTimerRef.current = null;
      }
    };
  }, [pickupPin?.lat, pickupPin?.lng, dropoffPin?.lat, dropoffPin?.lng, ready]);

  // Update marker titles in place without destroying markers or re-fetching directions.
  useEffect(() => {
    if (!ready) return;
    pickupMarkerRef.current?.setTitle?.(pickupLabel ? `Pickup: ${pickupLabel}` : 'Pickup (A)');
    dropoffMarkerRef.current?.setTitle?.(dropoffLabel ? `Drop-off: ${dropoffLabel}` : 'Drop-off (B)');
  }, [pickupLabel, dropoffLabel, ready]);

  useEffect(() => {
    const gmaps = gmapsRef.current;
    const map = mapRef.current;
    if (!ready || !gmaps || !map) return;

    if (!courierPin) {
      courierMarkerRef.current?.setMap(null);
      courierMarkerRef.current = null;
      lastCourierPosRef.current = null;
      didFitCourierRef.current = false;
      return;
    }

    const hasHeading = typeof courierHeading === 'number' && Number.isFinite(courierHeading);
    const markerIcon = {
      path: hasHeading ? gmaps.SymbolPath.FORWARD_CLOSED_ARROW : gmaps.SymbolPath.CIRCLE,
      scale: hasHeading ? 6.5 : 10,
      fillColor: '#7356ed',
      fillOpacity: 1,
      strokeColor: '#ffffff',
      strokeWeight: 2.5,
      ...(hasHeading ? { rotation: courierHeading } : {}),
    };
    const title = courierEtaLabel ? `Courier · ${courierEtaLabel}` : 'Live courier location';

    if (!courierMarkerRef.current) {
      courierMarkerRef.current = new gmaps.Marker({
        position: { lat: courierPin.lat, lng: courierPin.lng },
        map,
        title,
        icon: markerIcon,
        zIndex: 20,
      });
      lastCourierPosRef.current = courierPin;

      if (!onSelectPinRef.current && !didFitCourierRef.current) {
        didFitCourierRef.current = true;
        const bounds = new gmaps.LatLngBounds();
        if (pickupPin) bounds.extend(pickupPin);
        if (dropoffPin) bounds.extend(dropoffPin);
        bounds.extend(courierPin);
        map.fitBounds(bounds, { top: 72, right: 80, bottom: 64, left: 72 });
      }
      return;
    }

    courierMarkerRef.current.setIcon?.(markerIcon);
    courierMarkerRef.current.setTitle?.(title);

    const startPos = lastCourierPosRef.current ?? courierPin;
    const stopAnim = animateCoordinates(startPos, courierPin, (step) => {
      courierMarkerRef.current?.setPosition(step);
      lastCourierPosRef.current = step;
    });

    return () => {
      stopAnim();
    };
  }, [courierPin?.lat, courierPin?.lng, courierHeading, courierEtaLabel, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const focus = activeMode === 'pickup' ? pickupPin : dropoffPin;
    if (focus) {
      if (prefersReducedMotion()) {
        map.setCenter({ lat: focus.lat, lng: focus.lng });
      } else {
        map.panTo({ lat: focus.lat, lng: focus.lng });
      }
    }
  }, [activeMode, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !focusRequest) return;
    didReceiveFocusRef.current = true;
    if (prefersReducedMotion()) {
      map.setCenter({ lat: focusRequest.coords.lat, lng: focusRequest.coords.lng });
    } else {
      map.panTo({ lat: focusRequest.coords.lat, lng: focusRequest.coords.lng });
    }
    const currentZoom = map.getZoom();
    if (!currentZoom || currentZoom < 14) {
      map.setZoom(15);
    }
  }, [focusRequest?.seq, ready]);

  function handleRecenter() {
    const gmaps = gmapsRef.current;
    const map = mapRef.current;
    if (!gmaps || !map) return;
    const pts = [pickupPin, dropoffPin, courierPin].filter((p): p is Coordinates => Boolean(p));
    if (pts.length === 0) return;
    if (pts.length === 1) {
      if (prefersReducedMotion()) {
        map.setCenter(pts[0]);
      } else {
        map.panTo(pts[0]);
      }
      return;
    }
    const bounds = new gmaps.LatLngBounds();
    for (const pt of pts) bounds.extend(pt);
    map.fitBounds(bounds, { top: 72, right: 80, bottom: 64, left: 72 });
    if (zoomCapTimerRef.current !== null) {
      window.clearTimeout(zoomCapTimerRef.current);
    }
    zoomCapTimerRef.current = window.setTimeout(() => {
      zoomCapTimerRef.current = null;
      const z = map.getZoom();
      if (z && z > 17) map.setZoom(17);
    }, 120);
  }

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] ${heightClass}`}
    >
      <div ref={containerRef} aria-label="Interactive delivery map" className="h-full w-full" />
      <MapLayerToggle mapMode={mapMode} onChange={setMapMode} className={layerToggleClassName} />
      {(pickupPin || dropoffPin || courierPin) && (
        <MapRecenterButton onClick={handleRecenter} className={recenterClassName} />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* MapLibre Fallback (Mapbox Streets/Satellite or OpenFreeMap + Esri)         */
/* -------------------------------------------------------------------------- */

function buildMapboxStyle(styleId: 'streets-v12' | 'satellite-streets-v12'): maplibregl.StyleSpecification {
  return {
    version: 8,
    sources: {
      mapbox: {
        type: 'raster',
        tiles: [
          `https://api.mapbox.com/styles/v1/mapbox/${styleId}/tiles/512/{z}/{x}/{y}@2x?access_token=${encodeURIComponent(MAPBOX_TOKEN)}`,
        ],
        tileSize: 512,
        maxzoom: 22,
        attribution: '© Mapbox © OpenStreetMap',
      },
    },
    layers: [
      {
        id: 'map-bg',
        type: 'background',
        paint: { 'background-color': styleId === 'satellite-streets-v12' ? '#2b2046' : '#f8f7fc' },
      },
      {
        id: 'mapbox-tiles',
        type: 'raster',
        source: 'mapbox',
      },
    ],
  };
}

const ESRI_STREET_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    'esri-streets': {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© Esri, OpenStreetMap contributors',
    },
  },
  layers: [
    { id: 'map-bg', type: 'background', paint: { 'background-color': '#eaf3f8' } },
    { id: 'base-esri-streets', type: 'raster', source: 'esri-streets' },
  ],
};

const ESRI_SATELLITE_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    'esri-imagery': {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© Esri, Maxar',
    },
    'esri-labels': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 19,
    },
  },
  layers: [
    { id: 'map-bg', type: 'background', paint: { 'background-color': '#2b2046' } },
    { id: 'base-satellite', type: 'raster', source: 'esri-imagery' },
    { id: 'base-satellite-labels', type: 'raster', source: 'esri-labels' },
  ],
};

function getMapLibreStyle(mode: MapMode, useFallback: boolean): string | maplibregl.StyleSpecification {
  if (mode === 'satellite') {
    return MAPBOX_TOKEN && !useFallback ? buildMapboxStyle('satellite-streets-v12') : ESRI_SATELLITE_STYLE;
  }
  if (MAPBOX_TOKEN && !useFallback) {
    return buildMapboxStyle('streets-v12');
  }
  return useFallback ? ESRI_STREET_STYLE : OPENFREEMAP_STREET_URL;
}

function buildRouteGeoJson(coords: [number, number][]) {
  return {
    type: 'Feature' as const,
    properties: {},
    geometry: {
      type: 'LineString' as const,
      coordinates: coords,
    },
  };
}

function buildStraightCoords(pickup?: Coordinates, dropoff?: Coordinates): [number, number][] {
  if (!pickup || !dropoff) return [];
  return [
    [pickup.lng, pickup.lat],
    [dropoff.lng, dropoff.lat],
  ];
}

function buildLandmarksGeoJson(landmarks: CampusLandmarkPreset[] = []) {
  return {
    type: 'FeatureCollection' as const,
    features: landmarks.map((lm) => ({
      type: 'Feature' as const,
      properties: { id: lm.id, name: lm.name, zone: lm.zone },
      geometry: {
        type: 'Point' as const,
        coordinates: [lm.coords.lng, lm.coords.lat],
      },
    })),
  };
}

function syncRouteLine(map: maplibregl.Map, coords: [number, number][]) {
  const source = map.getSource('route-line') as maplibregl.GeoJSONSource | undefined;
  if (!source) return;
  source.setData(buildRouteGeoJson(coords));
}

async function fetchRouteGeometry(
  pickup: Coordinates,
  dropoff: Coordinates,
  signal: AbortSignal,
): Promise<[number, number][] | null> {
  const meters = distanceMeters(pickup, dropoff);
  if (meters < 10 || meters > 400_000) return null;

  const isLongRoute = meters > 5_000;
  try {
    const url = MAPBOX_TOKEN
      ? `https://api.mapbox.com/directions/v5/mapbox/${isLongRoute ? 'driving' : 'walking'}/${pickup.lng},${pickup.lat};${dropoff.lng},${dropoff.lat}?geometries=geojson&overview=full&access_token=${encodeURIComponent(MAPBOX_TOKEN)}`
      : `https://router.project-osrm.org/route/v1/${isLongRoute ? 'driving' : 'foot'}/${pickup.lng},${pickup.lat};${dropoff.lng},${dropoff.lat}?overview=full&geometries=geojson`;

    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      routes?: { geometry?: { coordinates?: [number, number][] } }[];
    };
    const coords = data.routes?.[0]?.geometry?.coordinates;
    if (Array.isArray(coords) && coords.length >= 2) {
      return coords;
    }
    return null;
  } catch {
    return null;
  }
}

function ensureOverlayLayers(
  map: maplibregl.Map,
  routeCoords: [number, number][],
  landmarks?: CampusLandmarkPreset[],
) {
  if (!map.getSource('campus-landmarks')) {
    map.addSource('campus-landmarks', {
      type: 'geojson',
      data: buildLandmarksGeoJson(landmarks),
    });
  }
  if (!map.getLayer('campus-landmarks-layer')) {
    map.addLayer({
      id: 'campus-landmarks-layer',
      type: 'circle',
      source: 'campus-landmarks',
      paint: {
        'circle-radius': 5.5,
        'circle-color': '#ffffff',
        'circle-stroke-color': '#7356ed',
        'circle-stroke-width': 2.2,
      },
    });
  }

  if (!map.getSource('route-line')) {
    map.addSource('route-line', {
      type: 'geojson',
      data: buildRouteGeoJson(routeCoords),
    });
  } else {
    syncRouteLine(map, routeCoords);
  }

  if (!map.getLayer('route-line-casing')) {
    map.addLayer({
      id: 'route-line-casing',
      type: 'line',
      source: 'route-line',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#ffffff', 'line-width': 7.5, 'line-opacity': 0.95 },
    });
  }

  if (!map.getLayer('route-line-layer')) {
    map.addLayer({
      id: 'route-line-layer',
      type: 'line',
      source: 'route-line',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#7356ed', 'line-width': 4.2 },
    });
  }
}

function fitRouteBounds(map: maplibregl.Map, coords: [number, number][], duration = 350) {
  if (coords.length < 2) return;
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  for (const [lng, lat] of coords) {
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }

  if (Math.abs(maxLat - minLat) <= 0.00005 && Math.abs(maxLng - minLng) <= 0.00005) return;

  map.fitBounds(new maplibregl.LngLatBounds([minLng, minLat], [maxLng, maxLat]), {
    padding: { top: 76, right: 96, bottom: 64, left: 72 },
    maxZoom: 17,
    duration: prefersReducedMotion() ? 0 : duration,
  });
}

interface PinElementParts {
  root: HTMLDivElement;
  labelSpan: HTMLSpanElement;
}

function updatePinLabel(parts: PinElementParts, letter: 'A' | 'B', label?: string) {
  const roleLabel = letter === 'A' ? 'Pickup pin A' : 'Drop-off pin B';
  parts.root.setAttribute('aria-label', label ? `${roleLabel}: ${label}` : roleLabel);
  if (label) {
    parts.labelSpan.textContent = label;
    parts.labelSpan.style.display = 'inline-block';
  } else {
    parts.labelSpan.textContent = '';
    parts.labelSpan.style.display = 'none';
  }
}

function createPinElement(
  letter: 'A' | 'B',
  bg: string,
  fg: string,
  borderColor: string,
  label?: string,
  draggable = false,
): PinElementParts {
  const el = document.createElement('div');
  el.setAttribute('role', 'img');
  el.style.position = 'relative';
  el.style.width = '28px';
  el.style.height = '28px';
  el.style.borderRadius = '9999px';
  el.style.backgroundColor = bg;
  el.style.color = fg;
  el.style.fontWeight = '800';
  el.style.fontSize = '12px';
  el.style.display = 'flex';
  el.style.alignItems = 'center';
  el.style.justifyContent = 'center';
  el.style.border = `2px solid ${borderColor}`;
  el.style.boxShadow = '0 2px 8px rgba(43, 32, 70, 0.32)';
  if (draggable) {
    el.style.cursor = 'grab';
    el.title = letter === 'A' ? 'Drag to move pickup pin' : 'Drag to move drop-off pin';
  }
  el.addEventListener('click', (event) => {
    event.stopPropagation();
  });

  const letterSpan = document.createElement('span');
  letterSpan.setAttribute('aria-hidden', 'true');
  letterSpan.textContent = letter;
  el.appendChild(letterSpan);

  const labelSpan = document.createElement('span');
  labelSpan.setAttribute('aria-hidden', 'true');
  labelSpan.style.position = 'absolute';
  labelSpan.style.left = '34px';
  labelSpan.style.top = '50%';
  labelSpan.style.transform = 'translateY(-50%)';
  labelSpan.style.maxWidth = '170px';
  labelSpan.style.overflow = 'hidden';
  labelSpan.style.textOverflow = 'ellipsis';
  labelSpan.style.whiteSpace = 'nowrap';
  labelSpan.style.pointerEvents = 'none';
  labelSpan.style.backgroundColor = 'rgba(255, 255, 255, 0.96)';
  labelSpan.style.color = '#0b2230';
  labelSpan.style.fontSize = '11px';
  labelSpan.style.fontWeight = '700';
  labelSpan.style.padding = '3px 9px';
  labelSpan.style.borderRadius = '8px';
  labelSpan.style.border = '1px solid rgba(226, 232, 240, 0.95)';
  labelSpan.style.boxShadow = '0 2px 6px rgba(43, 32, 70, 0.14)';
  el.appendChild(labelSpan);

  const parts: PinElementParts = { root: el, labelSpan };
  updatePinLabel(parts, letter, label);
  return parts;
}

interface CourierPinParts {
  root: HTMLDivElement;
  arrowWrap: HTMLDivElement;
  etaPill: HTMLSpanElement;
}

function createCourierPinElement(heading?: number | null, etaLabel?: string | null): CourierPinParts {
  const root = document.createElement('div');
  root.setAttribute('role', 'img');
  root.style.position = 'relative';
  root.style.width = '36px';
  root.style.height = '36px';
  root.style.display = 'flex';
  root.style.alignItems = 'center';
  root.style.justifyContent = 'center';
  root.setAttribute('aria-label', etaLabel ? `Live courier location, ${etaLabel}` : 'Live courier location');

  const halo = document.createElement('span');
  halo.className = 'courier-pin-halo';
  halo.style.position = 'absolute';
  halo.style.inset = '0';
  halo.style.borderRadius = '9999px';
  halo.style.backgroundColor = 'rgba(115, 86, 237, 0.38)';
  halo.style.pointerEvents = 'none';
  root.appendChild(halo);

  const core = document.createElement('div');
  core.style.position = 'relative';
  core.style.width = '34px';
  core.style.height = '34px';
  core.style.borderRadius = '9999px';
  core.style.backgroundColor = '#7356ed';
  core.style.border = '2.5px solid #ffffff';
  core.style.boxShadow = '0 6px 16px rgba(43, 32, 70, 0.38)';
  core.style.display = 'flex';
  core.style.alignItems = 'center';
  core.style.justifyContent = 'center';

  const arrowWrap = document.createElement('div');
  arrowWrap.style.display = 'flex';
  arrowWrap.style.alignItems = 'center';
  arrowWrap.style.justifyContent = 'center';
  arrowWrap.style.transition = prefersReducedMotion()
    ? 'none'
    : 'transform 260ms cubic-bezier(0.23, 1, 0.32, 1)';
  if (typeof heading === 'number' && Number.isFinite(heading)) {
    arrowWrap.style.transform = `rotate(${heading}deg)`;
  }

  const svgNs = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS(svgNs, 'path');
  path.setAttribute('d', 'M10 2.5L16.5 16.5L10 13.2L3.5 16.5L10 2.5Z');
  path.setAttribute('fill', '#ffffff');
  svg.appendChild(path);
  arrowWrap.appendChild(svg);
  core.appendChild(arrowWrap);
  root.appendChild(core);

  const etaPill = document.createElement('span');
  etaPill.style.position = 'absolute';
  etaPill.style.bottom = '42px';
  etaPill.style.left = '50%';
  etaPill.style.transform = 'translateX(-50%)';
  etaPill.style.whiteSpace = 'nowrap';
  etaPill.style.pointerEvents = 'none';
  etaPill.style.backgroundColor = '#11151f';
  etaPill.style.color = '#ffffff';
  etaPill.style.fontSize = '11px';
  etaPill.style.fontWeight = '700';
  etaPill.style.fontVariantNumeric = 'tabular-nums';
  etaPill.style.padding = '3px 9px';
  etaPill.style.borderRadius = '9999px';
  etaPill.style.border = '1px solid rgba(255, 255, 255, 0.16)';
  etaPill.style.boxShadow = '0 6px 16px rgba(9, 11, 16, 0.32)';
  if (etaLabel) {
    etaPill.textContent = etaLabel;
    etaPill.style.display = 'inline-block';
  } else {
    etaPill.style.display = 'none';
  }
  root.appendChild(etaPill);

  return { root, arrowWrap, etaPill };
}

function MapLibreCampusMap({
  center,
  pickupPin,
  dropoffPin,
  courierPin,
  courierHeading,
  courierEtaLabel,
  pickupLabel,
  dropoffLabel,
  landmarks,
  activeMode = 'dropoff',
  focusRequest,
  onSelectPin,
  heightClass = 'h-64',
  layerToggleClassName = 'bottom-3 left-3',
  recenterClassName = 'right-3 bottom-10',
}: CampusMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const pickupMarkerRef = useRef<maplibregl.Marker | null>(null);
  const pickupPinPartsRef = useRef<PinElementParts | null>(null);
  const dropoffMarkerRef = useRef<maplibregl.Marker | null>(null);
  const dropoffPinPartsRef = useRef<PinElementParts | null>(null);
  const courierMarkerRef = useRef<maplibregl.Marker | null>(null);
  const courierPartsRef = useRef<CourierPinParts | null>(null);
  const lastCourierPosRef = useRef<Coordinates | null>(null);
  const continuousHeadingRef = useRef<number | null>(null);
  const didFitCourierRef = useRef(false);
  const didReceiveFocusRef = useRef(false);
  const lastDragEndMsRef = useRef(0);
  const courierActiveRef = useRef(Boolean(courierPin));
  courierActiveRef.current = Boolean(courierPin);

  const [mapMode, setMapMode] = useState<MapMode>('street');
  const appliedModeRef = useRef<MapMode>('street');
  const didInitialFitRef = useRef(false);
  const didFallbackRef = useRef(false);

  const onSelectPinRef = useRef(onSelectPin);
  onSelectPinRef.current = onSelectPin;

  const routeCoordsRef = useRef<[number, number][]>(buildStraightCoords(pickupPin, dropoffPin));
  const landmarksRef = useRef(landmarks);
  landmarksRef.current = landmarks;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: getMapLibreStyle('street', false),
      center: [center.lng, center.lat],
      zoom: 16.2,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    const hoverPopup = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 12,
    });

    map.on('error', () => {
      if (!didInitialFitRef.current && !didFallbackRef.current) {
        didFallbackRef.current = true;
        map.setStyle(getMapLibreStyle(appliedModeRef.current, true));
      }
    });

    map.on('style.load', () => {
      ensureOverlayLayers(map, routeCoordsRef.current, landmarksRef.current);
      if (!didInitialFitRef.current) {
        didInitialFitRef.current = true;
        if (!didReceiveFocusRef.current) {
          fitRouteBounds(map, routeCoordsRef.current, 0);
        }
      }
      map.resize();
    });

    map.on('mouseenter', 'campus-landmarks-layer', (event) => {
      map.getCanvas().style.cursor = 'pointer';
      const feature = event.features?.[0];
      const name = feature?.properties?.name as string | undefined;
      const zone = feature?.properties?.zone as string | undefined;
      if (name && feature?.geometry.type === 'Point') {
        const [lng, lat] = feature.geometry.coordinates as [number, number];
        hoverPopup
          .setLngLat([lng, lat])
          .setText(zone ? `${name} (${zone})` : name)
          .addTo(map);
      }
    });

    map.on('mouseleave', 'campus-landmarks-layer', () => {
      map.getCanvas().style.cursor = '';
      hoverPopup.remove();
    });

    map.on('click', (event) => {
      if (Date.now() - lastDragEndMsRef.current < 180) return;
      onSelectPinRef.current?.({ lat: event.lngLat.lat, lng: event.lngLat.lng });
    });

    mapRef.current = map;

    const container = containerRef.current;
    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(container);

    return () => {
      hoverPopup.remove();
      pickupMarkerRef.current?.remove();
      pickupMarkerRef.current = null;
      pickupPinPartsRef.current = null;
      dropoffMarkerRef.current?.remove();
      dropoffMarkerRef.current = null;
      dropoffPinPartsRef.current = null;
      courierMarkerRef.current?.remove();
      courierMarkerRef.current = null;
      courierPartsRef.current = null;
      lastCourierPosRef.current = null;
      continuousHeadingRef.current = null;
      didFitCourierRef.current = false;
      didReceiveFocusRef.current = false;
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || appliedModeRef.current === mapMode) return;
    appliedModeRef.current = mapMode;
    map.setStyle(getMapLibreStyle(mapMode, didFallbackRef.current));
  }, [mapMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const source = map.getSource('campus-landmarks') as maplibregl.GeoJSONSource | undefined;
    if (source) {
      source.setData(buildLandmarksGeoJson(landmarks));
    }
  }, [landmarks]);

  // Persistent markers + route fetching keyed strictly on coordinates (never torn down on label updates).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const isDraggable = Boolean(onSelectPinRef.current);

    if (pickupPin) {
      if (!pickupMarkerRef.current) {
        const parts = createPinElement('A', '#7356ed', '#ffffff', '#4c35c8', pickupLabel, isDraggable);
        pickupPinPartsRef.current = parts;
        const marker = new maplibregl.Marker({
          element: parts.root,
          draggable: isDraggable,
        })
          .setLngLat([pickupPin.lng, pickupPin.lat])
          .addTo(map);
        if (isDraggable) {
          marker.on('dragend', () => {
            lastDragEndMsRef.current = Date.now();
            const pos = marker.getLngLat();
            onSelectPinRef.current?.({ lat: pos.lat, lng: pos.lng }, 'pickup');
          });
        }
        pickupMarkerRef.current = marker;
      } else {
        pickupMarkerRef.current.setLngLat([pickupPin.lng, pickupPin.lat]);
      }
    } else if (pickupMarkerRef.current) {
      pickupMarkerRef.current.remove();
      pickupMarkerRef.current = null;
      pickupPinPartsRef.current = null;
    }

    if (dropoffPin) {
      if (!dropoffMarkerRef.current) {
        const parts = createPinElement('B', '#2b2046', '#ffffff', '#7356ed', dropoffLabel, isDraggable);
        dropoffPinPartsRef.current = parts;
        const marker = new maplibregl.Marker({
          element: parts.root,
          draggable: isDraggable,
        })
          .setLngLat([dropoffPin.lng, dropoffPin.lat])
          .addTo(map);
        if (isDraggable) {
          marker.on('dragend', () => {
            lastDragEndMsRef.current = Date.now();
            const pos = marker.getLngLat();
            onSelectPinRef.current?.({ lat: pos.lat, lng: pos.lng }, 'dropoff');
          });
        }
        dropoffMarkerRef.current = marker;
      } else {
        dropoffMarkerRef.current.setLngLat([dropoffPin.lng, dropoffPin.lat]);
      }
    } else if (dropoffMarkerRef.current) {
      dropoffMarkerRef.current.remove();
      dropoffMarkerRef.current = null;
      dropoffPinPartsRef.current = null;
    }

    const straight = buildStraightCoords(pickupPin, dropoffPin);
    routeCoordsRef.current = straight;
    syncRouteLine(map, straight);

    if (!onSelectPinRef.current && !courierActiveRef.current) {
      fitRouteBounds(map, straight, 350);
    }

    if (!pickupPin || !dropoffPin) return;

    const controller = new AbortController();
    void fetchRouteGeometry(pickupPin, dropoffPin, controller.signal).then((roadCoords) => {
      if (controller.signal.aborted || !roadCoords) return;
      routeCoordsRef.current = roadCoords;
      syncRouteLine(map, roadCoords);
      if (!onSelectPinRef.current && !courierActiveRef.current) {
        fitRouteBounds(map, roadCoords, 350);
      }
    });

    return () => {
      controller.abort();
    };
  }, [pickupPin?.lat, pickupPin?.lng, dropoffPin?.lat, dropoffPin?.lng]);

  // Update pin labels in place without recreating markers or re-fetching route geometry.
  useEffect(() => {
    if (pickupPinPartsRef.current) {
      updatePinLabel(pickupPinPartsRef.current, 'A', pickupLabel);
    }
    if (dropoffPinPartsRef.current) {
      updatePinLabel(dropoffPinPartsRef.current, 'B', dropoffLabel);
    }
  }, [pickupLabel, dropoffLabel]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!courierPin) {
      courierMarkerRef.current?.remove();
      courierMarkerRef.current = null;
      courierPartsRef.current = null;
      lastCourierPosRef.current = null;
      continuousHeadingRef.current = null;
      didFitCourierRef.current = false;
      return;
    }

    if (!courierMarkerRef.current || !courierPartsRef.current) {
      const initialHeading =
        typeof courierHeading === 'number' && Number.isFinite(courierHeading) ? courierHeading : null;
      continuousHeadingRef.current = initialHeading;
      const parts = createCourierPinElement(initialHeading, courierEtaLabel);
      courierPartsRef.current = parts;
      courierMarkerRef.current = new maplibregl.Marker({ element: parts.root, anchor: 'center' })
        .setLngLat([courierPin.lng, courierPin.lat])
        .addTo(map);
      lastCourierPosRef.current = courierPin;

      if (!onSelectPinRef.current && !didFitCourierRef.current) {
        didFitCourierRef.current = true;
        const pts: [number, number][] = [
          ...routeCoordsRef.current,
          [courierPin.lng, courierPin.lat],
        ];
        if (pickupPin) pts.push([pickupPin.lng, pickupPin.lat]);
        if (dropoffPin) pts.push([dropoffPin.lng, dropoffPin.lat]);
        fitRouteBounds(map, pts, 350);
      }
      return;
    }

    const parts = courierPartsRef.current;
    parts.arrowWrap.style.transition = prefersReducedMotion()
      ? 'none'
      : 'transform 260ms cubic-bezier(0.23, 1, 0.32, 1)';
    if (typeof courierHeading === 'number' && Number.isFinite(courierHeading)) {
      const prev = continuousHeadingRef.current;
      let nextAngle = courierHeading;
      if (prev !== null) {
        const delta = ((((courierHeading - prev) % 360) + 540) % 360) - 180;
        nextAngle = prev + delta;
      }
      continuousHeadingRef.current = nextAngle;
      parts.arrowWrap.style.transform = `rotate(${nextAngle}deg)`;
    } else {
      continuousHeadingRef.current = null;
      parts.arrowWrap.style.transform = 'rotate(0deg)';
    }
    if (courierEtaLabel) {
      parts.etaPill.textContent = courierEtaLabel;
      parts.etaPill.style.display = 'inline-block';
      parts.root.setAttribute('aria-label', `Live courier location, ${courierEtaLabel}`);
    } else {
      parts.etaPill.style.display = 'none';
      parts.root.setAttribute('aria-label', 'Live courier location');
    }

    const startPos = lastCourierPosRef.current ?? courierPin;
    const stopAnim = animateCoordinates(startPos, courierPin, (step) => {
      courierMarkerRef.current?.setLngLat([step.lng, step.lat]);
      lastCourierPosRef.current = step;
    });

    return () => {
      stopAnim();
    };
  }, [courierPin?.lat, courierPin?.lng, courierHeading, courierEtaLabel]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const focus = activeMode === 'pickup' ? pickupPin : dropoffPin;
    if (focus) {
      map.easeTo({ center: [focus.lng, focus.lat], duration: prefersReducedMotion() ? 0 : 300 });
    }
  }, [activeMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusRequest) return;
    didReceiveFocusRef.current = true;
    map.easeTo({
      center: [focusRequest.coords.lng, focusRequest.coords.lat],
      zoom: Math.max(map.getZoom(), 15),
      duration: prefersReducedMotion() ? 0 : 450,
    });
  }, [focusRequest?.seq]);

  function handleRecenter() {
    const map = mapRef.current;
    if (!map) return;
    const pts: [number, number][] = [...routeCoordsRef.current];
    if (pickupPin) pts.push([pickupPin.lng, pickupPin.lat]);
    if (dropoffPin) pts.push([dropoffPin.lng, dropoffPin.lat]);
    if (courierPin) pts.push([courierPin.lng, courierPin.lat]);
    if (pts.length >= 2) {
      fitRouteBounds(map, pts, 350);
    } else if (pts.length === 1) {
      map.easeTo({ center: pts[0], zoom: 16.5, duration: prefersReducedMotion() ? 0 : 350 });
    }
  }

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] ${heightClass}`}
    >
      <div ref={containerRef} aria-label="Interactive delivery map" className="h-full w-full" />
      <MapLayerToggle mapMode={mapMode} onChange={setMapMode} className={layerToggleClassName} />
      {(pickupPin || dropoffPin || courierPin) && (
        <MapRecenterButton onClick={handleRecenter} className={recenterClassName} />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Public Export: Google Maps Primary + Automatic Mapbox/OpenFreeMap Fallback */
/* -------------------------------------------------------------------------- */

export function CampusMap(props: CampusMapProps) {
  const [googleFailed, setGoogleFailed] = useState(false);

  if (GOOGLE_MAPS_API_KEY && !googleFailed) {
    return <GoogleCampusMap {...props} onFallback={() => setGoogleFailed(true)} />;
  }

  return <MapLibreCampusMap {...props} />;
}
