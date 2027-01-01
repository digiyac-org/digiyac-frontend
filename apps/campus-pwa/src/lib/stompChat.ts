import {
  api,
  ApiError,
  encodeUuidParam,
  getStoredSession,
  subscribeSession,
  type OrderChatMessageResponse,
} from '@digiyac/shared';

export type ChatConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

interface SubscribeOrderChatOptions {
  onMessage: (message: OrderChatMessageResponse) => void;
  onStatusChange?: (status: ChatConnectionStatus) => void;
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
const VALID_ROLES = new Set(['REQUESTER', 'COURIER', 'ADMIN']);
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_FRAME_BUFFER_CHARS = 131_072;
const MAX_TRANSIENT_REFRESH_RETRIES = 3;

function buildWsUrl(): string | null {
  if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
    return null;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

function isValidChatMessagePayload(raw: unknown): raw is OrderChatMessageResponse {
  if (!raw || typeof raw !== 'object') return false;
  const candidate = raw as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    UUID_REGEX.test(candidate.id) &&
    typeof candidate.orderId === 'string' &&
    UUID_REGEX.test(candidate.orderId) &&
    typeof candidate.trackingCode === 'string' &&
    typeof candidate.senderId === 'string' &&
    UUID_REGEX.test(candidate.senderId) &&
    typeof candidate.senderName === 'string' &&
    typeof candidate.senderRole === 'string' &&
    VALID_ROLES.has(candidate.senderRole) &&
    typeof candidate.body === 'string' &&
    typeof candidate.createdAt === 'string' &&
    Number.isFinite(Date.parse(candidate.createdAt))
  );
}

/**
 * Subscribes to live order chat broadcasts on `/topic/orders/{orderId}/chat` over STOMP `/ws`.
 * Automatically refreshes expired 15-min JWTs (retrying transient refresh errors up to a bounded
 * limit while stopping immediately on 401/403/revocation), defers reconnects while the tab is
 * hidden, and triggers `onReconnected` so callers can resync any messages missed during drops.
 */
export function subscribeOrderChat(
  orderId: string,
  { onMessage, onStatusChange, onReconnected }: SubscribeOrderChatOptions,
): () => void {
  let canonicalId: string;
  try {
    canonicalId = decodeURIComponent(encodeUuidParam(orderId, 'orderId')).toLowerCase();
  } catch {
    onStatusChange?.('disconnected');
    return () => {};
  }

  const wsUrl = buildWsUrl();
  if (!wsUrl) {
    onStatusChange?.('disconnected');
    return () => {};
  }

  const destination = `/topic/orders/${canonicalId}/chat`;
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
  const subId = `sub-chat-${Math.random().toString(36).slice(2, 9)}`;

  const emitStatus = (status: ChatConnectionStatus) => {
    if (!closed) {
      onStatusChange?.(status);
    }
  };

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
    if (closed || authBlocked) {
      emitStatus('disconnected');
      return;
    }
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      emitStatus('reconnecting');
      return;
    }
    emitStatus('reconnecting');
    clearReconnect();
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, backoffMs);
    backoffMs = Math.min(30_000, backoffMs * 2);
  };

  const attemptRefreshAndReconnect = async (failedToken: string) => {
    if (closed || refreshInFlight || refreshAttemptedForToken === failedToken) {
      if (!refreshInFlight) {
        authBlocked = true;
        emitStatus('disconnected');
      }
      return;
    }
    refreshInFlight = true;
    emitStatus('reconnecting');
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
        emitStatus('disconnected');
      }
    } catch (err) {
      if (closed) return;
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        refreshAttemptedForToken = failedToken;
        authBlocked = true;
        emitStatus('disconnected');
      } else {
        // Transient network / 5xx refresh failure: allow bounded retry without permanently bricking chat.
        transientRefreshRetries += 1;
        if (transientRefreshRetries >= MAX_TRANSIENT_REFRESH_RETRIES) {
          refreshAttemptedForToken = failedToken;
          authBlocked = true;
          emitStatus('disconnected');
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
        emitStatus('connected');
        if (wasReconnect) {
          onReconnected?.();
        }
      }
      return;
    }

    if (command === 'MESSAGE' && body) {
      try {
        const parsed = JSON.parse(body) as unknown;
        if (isValidChatMessagePayload(parsed) && parsed.orderId.toLowerCase() === canonicalId) {
          onMessage(parsed);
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
        emitStatus('disconnected');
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
      emitStatus('reconnecting');
      return;
    }
    clearReconnect();
    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const token = getStoredSession()?.accessToken;
    if (!token) {
      emitStatus('disconnected');
      return;
    }

    emitStatus(hasConnectedOnce ? 'reconnecting' : 'connecting');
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
        if (buffer.length > MAX_FRAME_BUFFER_CHARS) {
          // Close and reconnect cleanly rather than slicing an oversized frame mid-stream.
          buffer = '';
          closeSocket(false);
          scheduleReconnect();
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
      emitStatus('disconnected');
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
