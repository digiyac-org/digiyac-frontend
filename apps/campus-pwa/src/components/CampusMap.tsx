import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import type { Coordinates } from '@digiyac/shared';

interface CampusMapProps {
  center: Coordinates;
  pickupPin?: Coordinates;
  dropoffPin?: Coordinates;
  activeMode?: 'pickup' | 'dropoff';
  onSelectPin?: (coords: Coordinates) => void;
  heightClass?: string;
}

const OSM_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap',
    },
  },
  layers: [
    {
      id: 'osm-tiles',
      type: 'raster',
      source: 'osm',
    },
  ],
};

function createPinElement(letter: 'A' | 'B', bg: string, fg: string, borderColor: string): HTMLDivElement {
  const el = document.createElement('div');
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
  return el;
}

export function CampusMap({
  center,
  pickupPin,
  dropoffPin,
  activeMode = 'dropoff',
  onSelectPin,
  heightClass = 'h-64',
}: CampusMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const pickupMarkerRef = useRef<maplibregl.Marker | null>(null);
  const dropoffMarkerRef = useRef<maplibregl.Marker | null>(null);
  const onSelectPinRef = useRef(onSelectPin);
  onSelectPinRef.current = onSelectPin;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: OSM_STYLE,
      center: [center.lng, center.lat],
      zoom: 15.2,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    map.on('load', () => {
      map.addSource('route-line', {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: [] },
        },
      });
      map.addLayer({
        id: 'route-line-layer',
        type: 'line',
        source: 'route-line',
        paint: {
          'line-color': '#111111',
          'line-width': 3,
          'line-dasharray': [2, 2],
        },
      });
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
    if (!map) return;

    pickupMarkerRef.current?.remove();
    if (pickupPin) {
      pickupMarkerRef.current = new maplibregl.Marker({
        element: createPinElement('A', '#000000', '#ffffff', '#ffffff'),
      })
        .setLngLat([pickupPin.lng, pickupPin.lat])
        .addTo(map);
    }

    dropoffMarkerRef.current?.remove();
    if (dropoffPin) {
      dropoffMarkerRef.current = new maplibregl.Marker({
        element: createPinElement('B', '#ffffff', '#000000', '#000000'),
      })
        .setLngLat([dropoffPin.lng, dropoffPin.lat])
        .addTo(map);
    }

    const source = map.getSource('route-line') as maplibregl.GeoJSONSource | undefined;
    if (source && pickupPin && dropoffPin) {
      source.setData({
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: [
            [pickupPin.lng, pickupPin.lat],
            [dropoffPin.lng, dropoffPin.lat],
          ],
        },
      });
    }
  }, [pickupPin, dropoffPin]);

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
      ref={containerRef}
      aria-label="Interactive campus map"
      className={`w-full overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] ${heightClass}`}
    />
  );
}
