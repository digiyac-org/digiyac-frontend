import {
  api,
  ApiError,
  encodeUuidParam,
  getStoredSession,
  subscribeSession,
  type OrderTrackingUpdateEvent,
} from '@digiyac/shared';

type TrackingCallback = (update: OrderTrackingUpdateEvent) => void;

const AUTH_EXPIRED_PATTERNS = ['401', 'expired', 'authentication'];
const AUTH_FORBIDDEN_PATTERNS = ['403', 'revoked', 'suspended', 'not permitted'];
const MAX_FRAME_BUFFER_BYTES = 131_072;

function buildWsUrl(): string | null {
  if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
    return null;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

function isValidCoordinatePair(lat: unknown, lng: unknown): boolean {
  if (lat === null || lat === undefined || lng === null || lng === undefined) {
    return (lat === null || lat === undefined) && (lng === null || lng === undefined);
  }
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}

function isValidTrackingPayload(raw: unknown): raw is OrderTrackingUpdateEvent {
  if (!raw || typeof raw !== 'object') return false;
  const candidate = raw as Record<string, unknown>;
  if (typeof candidate.orderId !== 'string' || typeof candidate.status !== 'string') {
    return false;
  }
  return isValidCoordinatePair(candidate.lat, candidate.lng);
}

function subscribeStompDestination(
  destination: string,
  onUpdate: TrackingCallback,
): () => void {
  const wsUrl = buildWsUrl();
  if (!wsUrl) return () => {};

  let closed = false;
  let authBlocked = false;
  let refreshAttemptedForToken: string | null = null;
  let lastConnectedToken: string | null = null;
  let socket: WebSocket | null = null;
  let reconnectTimer: number | null = null;
  let backoffMs = 2_000;
  let buffer = '';
  const subId = `sub-track-${Math.random().toString(36).slice(2, 9)}`;

  const clearReconnect = () => {
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const closeSocket = (sendDisconnect = false) => {
    if (!socket) return;
    const current = socket;
    socket = null;
    try {
      if (sendDisconnect && current.readyState === WebSocket.OPEN) {
        current.send('DISCONNECT\n\n\0');
      }
      current.close();
    } catch {
      // Ignore close errors
    }
  };

  const scheduleReconnect = () => {
    if (closed || authBlocked) return;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      return;
    }
    clearReconnect();
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, backoffMs);
    backoffMs = Math.min(30_000, backoffMs * 2);
  };

  const attemptRefreshAndReconnect = async (failedToken: string) => {
    if (closed || refreshAttemptedForToken === failedToken) {
      authBlocked = true;
      return;
    }
    refreshAttemptedForToken = failedToken;
    try {
      await api.auth.refresh();
      if (closed) return;
      const freshToken = getStoredSession()?.accessToken;
      if (freshToken && freshToken !== failedToken) {
        authBlocked = false;
        backoffMs = 2_000;
        connect();
      } else {
        authBlocked = true;
      }
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        authBlocked = true;
      } else {
        scheduleReconnect();
      }
    }
  };

  const handleFrame = (frame: string, activeToken: string) => {
    const trimmed = frame.replace(/^[\r\n]+/, '');
    if (!trimmed) return;

    const sepCrlf = trimmed.indexOf('\r\n\r\n');
    const sepLf = trimmed.indexOf('\n\n');
    let sepIdx = -1;
    let sepLen = 2;
    if (sepCrlf !== -1 && (sepLf === -1 || sepCrlf < sepLf)) {
      sepIdx = sepCrlf;
      sepLen = 4;
    } else if (sepLf !== -1) {
      sepIdx = sepLf;
      sepLen = 2;
    }

    const headerBlock = sepIdx === -1 ? trimmed : trimmed.slice(0, sepIdx);
    const body = sepIdx === -1 ? '' : trimmed.slice(sepIdx + sepLen);
    const command = headerBlock.split(/\r?\n/, 1)[0]?.trim();

    if (command === 'CONNECTED') {
      backoffMs = 2_000;
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(`SUBSCRIBE\nid:${subId}\ndestination:${destination}\n\n\0`);
      }
      return;
    }

    if (command === 'MESSAGE' && body) {
      try {
        const parsed = JSON.parse(body) as unknown;
        if (isValidTrackingPayload(parsed)) {
          onUpdate(parsed);
        }
      } catch {
        // Ignore malformed broker frame body
      }
      return;
    }

    if (command === 'ERROR') {
      const lower = `${headerBlock}\n${body}`.toLowerCase();
      closeSocket(false);
      if (AUTH_FORBIDDEN_PATTERNS.some((p) => lower.includes(p))) {
        authBlocked = true;
        return;
      }
      if (AUTH_EXPIRED_PATTERNS.some((p) => lower.includes(p))) {
        void attemptRefreshAndReconnect(activeToken);
        return;
      }
      scheduleReconnect();
    }
  };

  const connect = () => {
    if (closed || authBlocked) return;
    clearReconnect();
    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const token = getStoredSession()?.accessToken;
    if (!token) return;

    lastConnectedToken = token;
    buffer = '';
    try {
      const ws = new WebSocket(wsUrl);
      socket = ws;

      ws.onopen = () => {
        if (closed || socket !== ws) {
          ws.close();
          return;
        }
        ws.send(
          `CONNECT\naccept-version:1.2\nhost:digiyac\nAuthorization:Bearer ${token}\nheart-beat:0,15000\n\n\0`,
        );
      };

      ws.onmessage = (event) => {
        if (socket !== ws || typeof event.data !== 'string') return;
        buffer += event.data;
        let nulIdx = buffer.indexOf('\0');
        while (nulIdx !== -1) {
          const frame = buffer.slice(0, nulIdx);
          buffer = buffer.slice(nulIdx + 1);
          handleFrame(frame, token);
          nulIdx = buffer.indexOf('\0');
        }
        buffer = buffer.replace(/^[\r\n]+/, '');
        if (buffer.length > MAX_FRAME_BUFFER_BYTES) {
          buffer = '';
        }
      };

      ws.onclose = () => {
        if (socket === ws) {
          socket = null;
          scheduleReconnect();
        }
      };

      ws.onerror = () => {
        // onclose handles backoff reconnect cleanly
      };
    } catch {
      scheduleReconnect();
    }
  };

  const onVisibilityChange = () => {
    if (closed || authBlocked) return;
    if (document.visibilityState === 'visible') {
      clearReconnect();
      if (!socket || socket.readyState === WebSocket.CLOSED) {
        backoffMs = 2_000;
        connect();
      }
    }
  };

  const unsubscribeSession = subscribeSession(() => {
    if (closed) return;
    const latest = getStoredSession();
    if (!latest?.accessToken) {
      clearReconnect();
      closeSocket(false);
      return;
    }
    if (latest.accessToken !== lastConnectedToken) {
      authBlocked = false;
      refreshAttemptedForToken = null;
      backoffMs = 2_000;
      clearReconnect();
      closeSocket(false);
      connect();
    }
  });

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }
  connect();

  return () => {
    closed = true;
    clearReconnect();
    unsubscribeSession();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
    closeSocket(true);
  };
}

export function subscribeOrderTracking(
  orderId: string,
  onUpdate: TrackingCallback,
): () => void {
  let canonicalId: string;
  try {
    canonicalId = decodeURIComponent(encodeUuidParam(orderId, 'orderId')).toLowerCase();
  } catch {
    return () => {};
  }
  return subscribeStompDestination(`/topic/orders/${canonicalId}/tracking`, onUpdate);
}

export function subscribeUserTrackingQueue(onUpdate: TrackingCallback): () => void {
  return subscribeStompDestination('/user/queue/tracking', onUpdate);
}
