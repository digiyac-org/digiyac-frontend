import {
  api,
  ApiError,
  getStoredSession,
  subscribeSession,
  type DispatchOfferResponse,
} from '@digiyac/shared';

interface SubscribeCourierOffersOptions {
  onOffer: (offer: DispatchOfferResponse) => void;
  onReconnected?: () => void;
}

const AUTH_EXPIRED_PATTERNS = [
  '401',
  'expired',
  'authentication',
  'missing bearer',
  'invalid jwt',
  'malformed jwt',
  'unsupported jwt',
  'invalid websocket principal',
];
const AUTH_FORBIDDEN_PATTERNS = [
  '403',
  'revoked',
  'suspended',
  'not permitted',
  'user not found',
];
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_PAYMENT_MODES = new Set(['ESCROW', 'PAY_ON_DELIVERY']);
const MAX_FRAME_BUFFER_CHARS = 131_072;
const MAX_TRANSIENT_REFRESH_RETRIES = 3;

function buildWsUrl(): string | null {
  if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
    return null;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

function isValidOfferPayload(raw: unknown): raw is DispatchOfferResponse {
  if (!raw || typeof raw !== 'object') return false;
  const c = raw as Record<string, unknown>;
  return (
    typeof c.offerId === 'string' &&
    UUID_REGEX.test(c.offerId) &&
    typeof c.orderId === 'string' &&
    UUID_REGEX.test(c.orderId) &&
    typeof c.universityId === 'string' &&
    UUID_REGEX.test(c.universityId) &&
    typeof c.runnerId === 'string' &&
    UUID_REGEX.test(c.runnerId) &&
    typeof c.trackingCode === 'string' &&
    typeof c.pickupLabel === 'string' &&
    typeof c.dropoffLabel === 'string' &&
    typeof c.packageDescription === 'string' &&
    typeof c.pickupLat === 'number' &&
    Number.isFinite(c.pickupLat) &&
    Math.abs(c.pickupLat) <= 90 &&
    typeof c.pickupLng === 'number' &&
    Number.isFinite(c.pickupLng) &&
    Math.abs(c.pickupLng) <= 180 &&
    typeof c.paymentMode === 'string' &&
    VALID_PAYMENT_MODES.has(c.paymentMode) &&
    typeof c.deliveryFeeMinor === 'number' &&
    Number.isFinite(c.deliveryFeeMinor) &&
    c.deliveryFeeMinor >= 0 &&
    typeof c.distanceMeters === 'number' &&
    Number.isFinite(c.distanceMeters) &&
    c.distanceMeters >= 0 &&
    typeof c.expiresAt === 'string' &&
    Number.isFinite(Date.parse(c.expiresAt))
  );
}

/**
 * Subscribes to instant courier dispatch offers pushed to `/user/queue/offers` over STOMP `/ws`.
 * Pairs with periodic `/api/v1/dispatch/offers/my` polling as a resilient fallback.
 */
export function subscribeCourierOffers({
  onOffer,
  onReconnected,
}: SubscribeCourierOffersOptions): () => void {
  const wsUrl = buildWsUrl();
  if (!wsUrl) return () => {};

  const destination = '/user/queue/offers';
  let closed = false;
  let authBlocked = false;
  let hasConnectedOnce = false;
  let refreshInFlight = false;
  let refreshAttemptedForToken: string | null = null;
  let transientRefreshRetries = 0;
  let lastConnectedToken: string | null = null;
  let socket: WebSocket | null = null;
  let reconnectTimer: number | null = null;
  let backoffMs = 2_000;
  let buffer = '';
  const subId = `sub-offers-${Math.random().toString(36).slice(2, 9)}`;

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
    if (closed || refreshInFlight || refreshAttemptedForToken === failedToken) {
      if (!refreshInFlight) authBlocked = true;
      return;
    }
    refreshInFlight = true;
    try {
      await api.auth.refresh();
      if (closed) return;
      const freshToken = getStoredSession()?.accessToken;
      if (freshToken && freshToken !== failedToken) {
        refreshAttemptedForToken = null;
        transientRefreshRetries = 0;
        authBlocked = false;
        backoffMs = 2_000;
        connect();
      } else {
        refreshAttemptedForToken = failedToken;
        authBlocked = true;
      }
    } catch (err) {
      if (closed) return;
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        refreshAttemptedForToken = failedToken;
        authBlocked = true;
      } else {
        transientRefreshRetries += 1;
        if (transientRefreshRetries >= MAX_TRANSIENT_REFRESH_RETRIES) {
          refreshAttemptedForToken = failedToken;
          authBlocked = true;
        } else {
          refreshAttemptedForToken = null;
          scheduleReconnect();
        }
      }
    } finally {
      refreshInFlight = false;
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
      transientRefreshRetries = 0;
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(`SUBSCRIBE\nid:${subId}\ndestination:${destination}\n\n\0`);
        const wasReconnect = hasConnectedOnce;
        hasConnectedOnce = true;
        if (wasReconnect) {
          onReconnected?.();
        }
      }
      return;
    }

    if (command === 'MESSAGE' && body) {
      try {
        const parsed = JSON.parse(body) as unknown;
        if (isValidOfferPayload(parsed)) {
          onOffer(parsed);
        }
      } catch {
        // Ignore malformed broker payload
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
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      return;
    }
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
        if (closed || socket !== ws || typeof event.data !== 'string') return;
        // Enforce bounded frame buffer BEFORE concatenating or parsing to block oversized payloads.
        if (buffer.length + event.data.length > MAX_FRAME_BUFFER_CHARS) {
          buffer = '';
          closeSocket(false);
          scheduleReconnect();
          return;
        }
        buffer += event.data;
        let nulIdx = buffer.indexOf('\0');
        while (nulIdx !== -1 && !closed && socket === ws) {
          const frame = buffer.slice(0, nulIdx);
          buffer = buffer.slice(nulIdx + 1);
          handleFrame(frame, token);
          nulIdx = buffer.indexOf('\0');
        }
        if (closed || socket !== ws) return;
        buffer = buffer.replace(/^[\r\n]+/, '');
      };

      ws.onclose = () => {
        if (socket === ws) {
          socket = null;
          scheduleReconnect();
        }
      };

      ws.onerror = () => {
        // onclose handles reconnect cleanly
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
      transientRefreshRetries = 0;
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
