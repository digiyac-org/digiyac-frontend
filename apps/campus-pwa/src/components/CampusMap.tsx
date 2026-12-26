import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import type { CampusLandmarkPreset, Coordinates } from '@digiyac/shared';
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
  pickupLabel?: string;
  dropoffLabel?: string;
  landmarks?: CampusLandmarkPreset[];
  activeMode?: 'pickup' | 'dropoff';
  onSelectPin?: (coords: Coordinates) => void;
  heightClass?: string;
  layerToggleClassName?: string;
}

type MapMode = 'street' | 'satellite';

const GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() ?? '';
const MAPBOX_TOKEN = (import.meta.env.VITE_MAPBOX_TOKEN as string | undefined)?.trim() ?? '';
const OPENFREEMAP_STREET_URL = 'https://tiles.openfreemap.org/styles/liberty';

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
      className={`absolute z-10 inline-flex items-center rounded-lg border border-slate-200/80 bg-white/95 p-0.5 backdrop-blur-sm ${className}`}
    >
      <button
        type="button"
        onClick={() => onChange('street')}
        aria-pressed={mapMode === 'street'}
        className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
          mapMode === 'street' ? 'bg-[#7356ed] text-[#0b2230]' : 'text-slate-600 hover:text-[#0b2230]'
        }`}
      >
        Map
      </button>
      <button
        type="button"
        onClick={() => onChange('satellite')}
        aria-pressed={mapMode === 'satellite'}
        className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
          mapMode === 'satellite' ? 'bg-[#7356ed] text-[#0b2230]' : 'text-slate-600 hover:text-[#0b2230]'
        }`}
      >
        Satellite
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Native Google Maps Implementation (Richest Ghana POIs & Walking Routes)    */
/* -------------------------------------------------------------------------- */

function GoogleCampusMap({
  center,
  pickupPin,
  dropoffPin,
  pickupLabel,
  dropoffLabel,
  landmarks,
  activeMode = 'dropoff',
  onSelectPin,
  heightClass = 'h-64',
  layerToggleClassName = 'bottom-3 left-3',
  onFallback,
}: CampusMapProps & { onFallback: () => void }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gmapsRef = useRef<GoogleMapsNamespace | null>(null);
  const mapRef = useRef<GoogleMapInstance | null>(null);
  const pickupMarkerRef = useRef<GoogleMarkerInstance | null>(null);
  const dropoffMarkerRef = useRef<GoogleMarkerInstance | null>(null);
  const landmarkMarkersRef = useRef<GoogleMarkerInstance[]>([]);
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

        map.addListener('click', (event) => {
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
      pickupMarkerRef.current?.setMap(null);
      dropoffMarkerRef.current?.setMap(null);
      landmarkMarkersRef.current.forEach((m) => m.setMap(null));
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
      marker.addListener('click', () => {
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
      return marker;
    });
  }, [landmarks, ready]);

  useEffect(() => {
    const gmaps = gmapsRef.current;
    const map = mapRef.current;
    if (!ready || !gmaps || !map) return;

    pickupMarkerRef.current?.setMap(null);
    if (pickupPin) {
      pickupMarkerRef.current = new gmaps.Marker({
        position: { lat: pickupPin.lat, lng: pickupPin.lng },
        map,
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
    }

    dropoffMarkerRef.current?.setMap(null);
    if (dropoffPin) {
      dropoffMarkerRef.current = new gmaps.Marker({
        position: { lat: dropoffPin.lat, lng: dropoffPin.lng },
        map,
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

    const fitPath = (path: { lat: number; lng: number }[]) => {
      if (onSelectPinRef.current || path.length < 2) return;
      const bounds = new gmaps.LatLngBounds();
      for (const pt of path) bounds.extend(pt);
      map.fitBounds(bounds, { top: 72, right: 80, bottom: 60, left: 72 });
      window.setTimeout(() => {
        const z = map.getZoom();
        if (z && z > 17) map.setZoom(17);
      }, 120);
    };

    fitPath(fallbackPath);

    let cancelled = false;
    const directions = new gmaps.DirectionsService();
    directions.route(
      {
        origin: { lat: pickupPin.lat, lng: pickupPin.lng },
        destination: { lat: dropoffPin.lat, lng: dropoffPin.lng },
        travelMode: 'WALKING',
      },
      (result, status) => {
        if (cancelled || status !== 'OK') return;
        const overview = result?.routes?.[0]?.overview_path;
        if (!overview || overview.length < 2) return;
        const roadPath = overview.map((pt) => ({ lat: pt.lat(), lng: pt.lng() }));
        routeCasingRef.current?.setPath(roadPath);
        routeLineRef.current?.setPath(roadPath);
        fitPath(roadPath);
      },
    );

    return () => {
      cancelled = true;
    };
  }, [pickupPin, dropoffPin, pickupLabel, dropoffLabel, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const focus = activeMode === 'pickup' ? pickupPin : dropoffPin;
    if (focus) {
      map.panTo({ lat: focus.lat, lng: focus.lng });
    }
  }, [activeMode, ready]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[#eaf3f8] ${heightClass}`}
    >
      <div ref={containerRef} aria-label="Interactive delivery map" className="h-full w-full" />
      <MapLayerToggle mapMode={mapMode} onChange={setMapMode} className={layerToggleClassName} />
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

async function fetchWalkingRoute(
  pickup: Coordinates,
  dropoff: Coordinates,
  signal: AbortSignal,
): Promise<[number, number][] | null> {
  const latDiff = Math.abs(pickup.lat - dropoff.lat);
  const lngDiff = Math.abs(pickup.lng - dropoff.lng);
  if (latDiff <= 0.00005 && lngDiff <= 0.00005) return null;

  try {
    const url = MAPBOX_TOKEN
      ? `https://api.mapbox.com/directions/v5/mapbox/walking/${pickup.lng},${pickup.lat};${dropoff.lng},${dropoff.lat}?geometries=geojson&overview=full&access_token=${encodeURIComponent(MAPBOX_TOKEN)}`
      : `https://router.project-osrm.org/route/v1/foot/${pickup.lng},${pickup.lat};${dropoff.lng},${dropoff.lat}?overview=full&geometries=geojson`;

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
  el.style.boxShadow = '0 2px 8px rgba(43, 32, 70, 0.32)';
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
    labelSpan.style.backgroundColor = 'rgba(255, 255, 255, 0.96)';
    labelSpan.style.color = '#0b2230';
    labelSpan.style.fontSize = '11px';
    labelSpan.style.fontWeight = '700';
    labelSpan.style.padding = '3px 9px';
    labelSpan.style.borderRadius = '8px';
    labelSpan.style.border = '1px solid rgba(226, 232, 240, 0.95)';
    labelSpan.style.boxShadow = '0 2px 6px rgba(43, 32, 70, 0.14)';
    el.appendChild(labelSpan);
  }

  return el;
}

function MapLibreCampusMap({
  center,
  pickupPin,
  dropoffPin,
  pickupLabel,
  dropoffLabel,
  landmarks,
  activeMode = 'dropoff',
  onSelectPin,
  heightClass = 'h-64',
  layerToggleClassName = 'bottom-3 left-3',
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
        fitRouteBounds(map, routeCoordsRef.current, 0);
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

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    pickupMarkerRef.current?.remove();
    if (pickupPin) {
      pickupMarkerRef.current = new maplibregl.Marker({
        element: createPinElement('A', '#7356ed', '#ffffff', '#4c35c8', pickupLabel),
      })
        .setLngLat([pickupPin.lng, pickupPin.lat])
        .addTo(map);
    }

    dropoffMarkerRef.current?.remove();
    if (dropoffPin) {
      dropoffMarkerRef.current = new maplibregl.Marker({
        element: createPinElement('B', '#2b2046', '#ffffff', '#7356ed', dropoffLabel),
      })
        .setLngLat([dropoffPin.lng, dropoffPin.lat])
        .addTo(map);
    }

    const straight = buildStraightCoords(pickupPin, dropoffPin);
    routeCoordsRef.current = straight;
    syncRouteLine(map, straight);

    if (!onSelectPinRef.current) {
      fitRouteBounds(map, straight, 350);
    }

    if (!pickupPin || !dropoffPin) return;

    const controller = new AbortController();
    void fetchWalkingRoute(pickupPin, dropoffPin, controller.signal).then((roadCoords) => {
      if (controller.signal.aborted || !roadCoords) return;
      routeCoordsRef.current = roadCoords;
      syncRouteLine(map, roadCoords);
      if (!onSelectPinRef.current) {
        fitRouteBounds(map, roadCoords, 350);
      }
    });

    return () => {
      controller.abort();
    };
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
      className={`relative w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[#eaf3f8] ${heightClass}`}
    >
      <div ref={containerRef} aria-label="Interactive delivery map" className="h-full w-full" />
      <MapLayerToggle mapMode={mapMode} onChange={setMapMode} className={layerToggleClassName} />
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
