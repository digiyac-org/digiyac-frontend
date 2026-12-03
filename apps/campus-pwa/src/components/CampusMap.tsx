import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import type { CampusLandmarkPreset, Coordinates } from '@digiyac/shared';

interface CampusMapProps {
  center: Coordinates;
  pickupPin?: Coordinates;
  dropoffPin?: Coordinates;
  pickupLabel?: string;
  dropoffLabel?: string;
  landmarks?: CampusLandmarkPreset[];
  activeMode?: 'pickup' | 'dropoff';
  onSelectPin?: (coords: Coordinates) => void;
  heightClass?: string;
}

type MapMode = 'street' | 'satellite';

const STREET_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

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
    {
      id: 'map-bg',
      type: 'background',
      paint: { 'background-color': '#eaf3f8' },
    },
    {
      id: 'base-esri-streets',
      type: 'raster',
      source: 'esri-streets',
    },
  ],
};

const SATELLITE_STYLE: maplibregl.StyleSpecification = {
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
    {
      id: 'map-bg',
      type: 'background',
      paint: { 'background-color': '#0b2230' },
    },
    {
      id: 'base-satellite',
      type: 'raster',
      source: 'esri-imagery',
    },
    {
      id: 'base-satellite-labels',
      type: 'raster',
      source: 'esri-labels',
    },
  ],
};

function buildRouteGeoJson(pickup?: Coordinates, dropoff?: Coordinates) {
  return {
    type: 'Feature' as const,
    properties: {},
    geometry: {
      type: 'LineString' as const,
      coordinates: pickup && dropoff ? [[pickup.lng, pickup.lat], [dropoff.lng, dropoff.lat]] : [],
    },
  };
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

function syncRouteLine(map: maplibregl.Map, pickup?: Coordinates, dropoff?: Coordinates) {
  const source = map.getSource('route-line') as maplibregl.GeoJSONSource | undefined;
  if (!source) return;
  source.setData(buildRouteGeoJson(pickup, dropoff));
}

function ensureOverlayLayers(
  map: maplibregl.Map,
  pickup?: Coordinates,
  dropoff?: Coordinates,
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
        'circle-radius': 5,
        'circle-color': '#ffffff',
        'circle-stroke-color': '#0284c7',
        'circle-stroke-width': 2,
      },
    });
  }

  if (!map.getSource('route-line')) {
    map.addSource('route-line', {
      type: 'geojson',
      data: buildRouteGeoJson(pickup, dropoff),
    });
  } else {
    syncRouteLine(map, pickup, dropoff);
  }

  if (!map.getLayer('route-line-casing')) {
    map.addLayer({
      id: 'route-line-casing',
      type: 'line',
      source: 'route-line',
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': '#ffffff',
        'line-width': 6,
        'line-opacity': 0.92,
      },
    });
  }

  if (!map.getLayer('route-line-layer')) {
    map.addLayer({
      id: 'route-line-layer',
      type: 'line',
      source: 'route-line',
      layout: {
        'line-cap': 'round',
      },
      paint: {
        'line-color': '#0284c7',
        'line-width': 3.5,
        'line-dasharray': [2, 1.5],
      },
    });
  }
}

function fitRouteBounds(map: maplibregl.Map, pickup?: Coordinates, dropoff?: Coordinates, duration = 350) {
  if (!pickup || !dropoff) return;
  const latDiff = Math.abs(pickup.lat - dropoff.lat);
  const lngDiff = Math.abs(pickup.lng - dropoff.lng);
  if (latDiff <= 0.00005 && lngDiff <= 0.00005) return;

  const bounds = new maplibregl.LngLatBounds(
    [Math.min(pickup.lng, dropoff.lng), Math.min(pickup.lat, dropoff.lat)],
    [Math.max(pickup.lng, dropoff.lng), Math.max(pickup.lat, dropoff.lat)],
  );
  map.fitBounds(bounds, {
    padding: { top: 72, right: 96, bottom: 56, left: 64 },
    maxZoom: 16.3,
    duration,
  });
}

function createPinElement(
  letter: 'A' | 'B',
  bg: string,
  fg: string,
  borderColor: string,
  label?: string,
): HTMLDivElement {
  const el = document.createElement('div');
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
  el.style.boxShadow = '0 2px 6px rgba(0, 0, 0, 0.35)';
  el.textContent = letter;

  if (label) {
    const labelSpan = document.createElement('span');
    labelSpan.textContent = label;
    labelSpan.style.position = 'absolute';
    labelSpan.style.left = '34px';
    labelSpan.style.top = '50%';
    labelSpan.style.transform = 'translateY(-50%)';
    labelSpan.style.whiteSpace = 'nowrap';
    labelSpan.style.pointerEvents = 'none';
    labelSpan.style.backgroundColor = 'rgba(255, 255, 255, 0.95)';
    labelSpan.style.color = '#0b2230';
    labelSpan.style.fontSize = '11px';
    labelSpan.style.fontWeight = '700';
    labelSpan.style.padding = '2px 8px';
    labelSpan.style.borderRadius = '6px';
    labelSpan.style.border = '1px solid rgba(226, 232, 240, 0.9)';
    labelSpan.style.boxShadow = '0 1px 4px rgba(11, 34, 48, 0.12)';
    el.appendChild(labelSpan);
  }

  return el;
}

export function CampusMap({
  center,
  pickupPin,
  dropoffPin,
  pickupLabel,
  dropoffLabel,
  landmarks,
  activeMode = 'dropoff',
  onSelectPin,
  heightClass = 'h-64',
}: CampusMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const pickupMarkerRef = useRef<maplibregl.Marker | null>(null);
  const dropoffMarkerRef = useRef<maplibregl.Marker | null>(null);

  const [mapMode, setMapMode] = useState<MapMode>('street');
  const appliedModeRef = useRef<MapMode>('street');
  const didInitialFitRef = useRef(false);
  const didFallbackRef = useRef(false);

  const onSelectPinRef = useRef(onSelectPin);
  onSelectPinRef.current = onSelectPin;

  const pickupPinRef = useRef(pickupPin);
  pickupPinRef.current = pickupPin;

  const dropoffPinRef = useRef(dropoffPin);
  dropoffPinRef.current = dropoffPin;

  const landmarksRef = useRef(landmarks);
  landmarksRef.current = landmarks;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: STREET_STYLE_URL,
      center: [center.lng, center.lat],
      zoom: 15.6,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    map.on('error', () => {
      if (!didInitialFitRef.current && !didFallbackRef.current && appliedModeRef.current === 'street') {
        didFallbackRef.current = true;
        map.setStyle(ESRI_STREET_STYLE);
      }
    });

    map.on('style.load', () => {
      ensureOverlayLayers(map, pickupPinRef.current, dropoffPinRef.current, landmarksRef.current);
      if (!didInitialFitRef.current) {
        didInitialFitRef.current = true;
        fitRouteBounds(map, pickupPinRef.current, dropoffPinRef.current, 0);
      }
      map.resize();
    });

    map.on('click', (event) => {
      onSelectPinRef.current?.({ lat: event.lngLat.lat, lng: event.lngLat.lng });
    });

    mapRef.current = map;

    const container = containerRef.current;
    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || appliedModeRef.current === mapMode) return;
    appliedModeRef.current = mapMode;
    map.setStyle(
      mapMode === 'satellite' ? SATELLITE_STYLE : didFallbackRef.current ? ESRI_STREET_STYLE : STREET_STYLE_URL,
    );
  }, [mapMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const source = map.getSource('campus-landmarks') as maplibregl.GeoJSONSource | undefined;
    if (source) {
      source.setData(buildLandmarksGeoJson(landmarks));
    }
  }, [landmarks]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    pickupMarkerRef.current?.remove();
    if (pickupPin) {
      pickupMarkerRef.current = new maplibregl.Marker({
        element: createPinElement('A', '#a9e6ff', '#0b2230', '#0b2230', pickupLabel),
      })
        .setLngLat([pickupPin.lng, pickupPin.lat])
        .addTo(map);
    }

    dropoffMarkerRef.current?.remove();
    if (dropoffPin) {
      dropoffMarkerRef.current = new maplibregl.Marker({
        element: createPinElement('B', '#0b2230', '#ffffff', '#ffffff', dropoffLabel),
      })
        .setLngLat([dropoffPin.lng, dropoffPin.lat])
        .addTo(map);
    }

    syncRouteLine(map, pickupPin, dropoffPin);

    if (!onSelectPinRef.current) {
      fitRouteBounds(map, pickupPin, dropoffPin, 350);
    }
  }, [pickupPin, dropoffPin, pickupLabel, dropoffLabel]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const focus = activeMode === 'pickup' ? pickupPin : dropoffPin;
    if (focus) {
      map.easeTo({ center: [focus.lng, focus.lat], duration: 300 });
    }
  }, [activeMode]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-[var(--border)] bg-[#eaf3f8] ${heightClass}`}
    >
      <div ref={containerRef} aria-label="Interactive campus map" className="h-full w-full" />
      <div
        role="group"
        aria-label="Map layer mode"
        className="absolute bottom-3 left-3 z-10 inline-flex items-center rounded-lg border border-slate-200/80 bg-white/95 p-0.5 backdrop-blur-sm"
      >
        <button
          type="button"
          onClick={() => setMapMode('street')}
          aria-pressed={mapMode === 'street'}
          className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
            mapMode === 'street' ? 'bg-[#a9e6ff] text-[#0b2230]' : 'text-slate-600 hover:text-[#0b2230]'
          }`}
        >
          Map
        </button>
        <button
          type="button"
          onClick={() => setMapMode('satellite')}
          aria-pressed={mapMode === 'satellite'}
          className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
            mapMode === 'satellite' ? 'bg-[#a9e6ff] text-[#0b2230]' : 'text-slate-600 hover:text-[#0b2230]'
          }`}
        >
          Satellite
        </button>
      </div>
    </div>
  );
}
