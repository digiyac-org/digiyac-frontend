/* Minimal, zero-dependency Google Maps JS API loader with auth-failure detection */

export interface GoogleLatLngLiteral {
  lat: number;
  lng: number;
}

export interface GoogleMapsNamespace {
  Map: new (
    el: HTMLElement,
    opts: {
      center: GoogleLatLngLiteral;
      zoom: number;
      mapTypeId?: 'roadmap' | 'hybrid' | 'satellite' | 'terrain';
      disableDefaultUI?: boolean;
      zoomControl?: boolean;
      gestureHandling?: 'greedy' | 'cooperative' | 'auto';
      clickableIcons?: boolean;
    },
  ) => GoogleMapInstance;
  Marker: new (opts: {
    position: GoogleLatLngLiteral;
    map: GoogleMapInstance;
    title?: string;
    draggable?: boolean;
    label?: { text: string; color: string; fontWeight?: string; fontSize?: string };
    icon?: {
      path: number;
      scale: number;
      fillColor: string;
      fillOpacity: number;
      strokeColor: string;
      strokeWeight: number;
      rotation?: number;
    };
    zIndex?: number;
  }) => GoogleMarkerInstance;
  Polyline: new (opts: {
    path: GoogleLatLngLiteral[];
    map: GoogleMapInstance;
    strokeColor: string;
    strokeOpacity: number;
    strokeWeight: number;
    zIndex?: number;
  }) => GooglePolylineInstance;
  InfoWindow: new (opts?: { content?: string | Node }) => GoogleInfoWindowInstance;
  LatLngBounds: new () => GoogleLatLngBoundsInstance;
  DirectionsService: new () => {
    route: (
      request: {
        origin: GoogleLatLngLiteral;
        destination: GoogleLatLngLiteral;
        travelMode: 'WALKING' | 'DRIVING';
      },
      callback: (
        result: { routes?: { overview_path?: { lat: () => number; lng: () => number }[] }[] } | null,
        status: string,
      ) => void,
    ) => void;
  };
  SymbolPath: { CIRCLE: number; FORWARD_CLOSED_ARROW: number };
}

export interface GoogleMapInstance {
  setMapTypeId: (type: 'roadmap' | 'hybrid') => void;
  setCenter: (pos: GoogleLatLngLiteral) => void;
  panTo: (pos: GoogleLatLngLiteral) => void;
  fitBounds: (bounds: GoogleLatLngBoundsInstance, padding?: number | { top: number; right: number; bottom: number; left: number }) => void;
  getZoom: () => number | undefined;
  setZoom: (zoom: number) => void;
  addListener: (event: string, handler: (e: { latLng?: { lat: () => number; lng: () => number } }) => void) => { remove: () => void };
}

export interface GoogleMarkerInstance {
  setMap: (map: GoogleMapInstance | null) => void;
  setPosition: (pos: GoogleLatLngLiteral) => void;
  setTitle?: (title: string) => void;
  setIcon?: (icon: {
    path: number;
    scale: number;
    fillColor: string;
    fillOpacity: number;
    strokeColor: string;
    strokeWeight: number;
    rotation?: number;
  }) => void;
  addListener: (
    event: string,
    handler: (e?: { latLng?: { lat: () => number; lng: () => number } }) => void,
  ) => { remove: () => void };
}

export interface GooglePolylineInstance {
  setPath: (path: GoogleLatLngLiteral[]) => void;
  setMap: (map: GoogleMapInstance | null) => void;
}

export interface GoogleInfoWindowInstance {
  setContent: (content: string | Node) => void;
  open: (opts: { map: GoogleMapInstance; anchor: GoogleMarkerInstance }) => void;
  close: () => void;
}

export interface GoogleLatLngBoundsInstance {
  extend: (pos: GoogleLatLngLiteral) => void;
}

declare global {
  interface Window {
    google?: { maps?: GoogleMapsNamespace };
    gm_authFailure?: () => void;
  }
}

let loaderPromise: Promise<GoogleMapsNamespace> | null = null;
const authFailureListeners = new Set<() => void>();

export function subscribeGoogleMapsAuthFailure(listener: () => void): () => void {
  authFailureListeners.add(listener);
  return () => {
    authFailureListeners.delete(listener);
  };
}

export function loadGoogleMaps(apiKey: string): Promise<GoogleMapsNamespace> {
  if (window.google?.maps) {
    return Promise.resolve(window.google.maps);
  }
  if (loaderPromise) return loaderPromise;

  loaderPromise = new Promise<GoogleMapsNamespace>((resolve, reject) => {
    const prevAuthFailure = window.gm_authFailure;
    window.gm_authFailure = () => {
      prevAuthFailure?.();
      authFailureListeners.forEach((fn) => fn());
    };

    const existing = document.querySelector<HTMLScriptElement>('script[data-digiyac-gmaps="true"]');
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.google?.maps) {
          resolve(window.google.maps);
        } else {
          loaderPromise = null;
          reject(new Error('Google Maps failed to initialize'));
        }
      });
      existing.addEventListener('error', () => {
        loaderPromise = null;
        reject(new Error('Google Maps script failed to load'));
      });
      return;
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly`;
    script.async = true;
    script.defer = true;
    script.dataset.digiyacGmaps = 'true';
    script.onload = () => {
      if (window.google?.maps) {
        resolve(window.google.maps);
      } else {
        loaderPromise = null;
        reject(new Error('Google Maps namespace unavailable'));
      }
    };
    script.onerror = () => {
      loaderPromise = null;
      reject(new Error('Google Maps script blocked or offline'));
    };
    document.head.appendChild(script);
  });

  return loaderPromise;
}
