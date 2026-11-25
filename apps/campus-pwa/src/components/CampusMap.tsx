import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import type { Coordinates } from '@digiyac/shared';

interface CampusMapProps {
  center: Coordinates;
  pickupPin?: Coordinates;
  dropoffPin?: Coordinates;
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
      attribution: '© OpenStreetMap contributors',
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

export function CampusMap({
  center,
  pickupPin,
  dropoffPin,
  onSelectPin,
  heightClass = 'h-64',
}: CampusMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const pickupMarkerRef = useRef<maplibregl.Marker | null>(null);
  const dropoffMarkerRef = useRef<maplibregl.Marker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: OSM_STYLE,
      center: [center.lng, center.lat],
      zoom: 15.2,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    if (onSelectPin) {
      map.on('click', (event) => {
        onSelectPin({ lat: event.lngLat.lat, lng: event.lngLat.lng });
      });
    }

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    pickupMarkerRef.current?.remove();
    if (pickupPin) {
      pickupMarkerRef.current = new maplibregl.Marker({ color: '#0f172a' })
        .setLngLat([pickupPin.lng, pickupPin.lat])
        .addTo(map);
    }

    dropoffMarkerRef.current?.remove();
    if (dropoffPin) {
      dropoffMarkerRef.current = new maplibregl.Marker({ color: '#059669' })
        .setLngLat([dropoffPin.lng, dropoffPin.lat])
        .addTo(map);
    }
  }, [pickupPin, dropoffPin]);

  return (
    <div
      ref={containerRef}
      className={`w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 ${heightClass}`}
    />
  );
}
