import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  api,
  ApiError,
  encodeUuidParam,
  type DeliveryOrderResponse,
  type OrderChatMessageResponse,
  type OrderStatus,
} from '@digiyac/shared';
import { OrderStatusBadge } from '../components/StatusBadge';
import { useSession } from '../hooks/useSession';
import { subscribeOrderChat, type ChatConnectionStatus } from '../lib/stompChat';
import { subscribeOrderTracking } from '../lib/stompTracking';

interface OrderChatPageProps {
  onRequireAuth: () => void;
}

interface QuickChip {
  code: string;
  label: string;
}

const MAX_MESSAGE_CHARS = 1000;
const QUICK_EMOJIS = ['👋', '👍', '😊', '📦', '🏃', '📍', '⏰', '🙏', '📞', '✅'];

function getContextualCourierChips(status?: OrderStatus): QuickChip[] {
  if (status === 'ASSIGNED') {
    return [
      { code: 'ON_MY_WAY', label: "I'm on my way to pickup" },
      { code: 'ARRIVED_PICKUP', label: "I've arrived at pickup" },
      { code: 'PICKING_UP', label: 'Picking up your parcel' },
      { code: 'CALL_ME', label: 'Please call me when ready' },
    ];
  }
  if (status === 'ARRIVED_PICKUP') {
    return [
      { code: 'AT_PICKUP', label: "I'm at the pickup point" },
      { code: 'NEED_PICKUP_CODE', label: 'Please share the pickup code' },
      { code: 'ORDER_PICKED_UP', label: 'Order picked up, heading out' },
    ];
  }
  return [
    { code: 'DELIVERY_IN_PROGRESS', label: 'On my way to drop-off' },
    { code: 'ALMOST_THERE', label: 'Almost there (about 2 min)' },
    { code: 'ARRIVED_AT_LOCATION', label: "I've arrived at your location" },
    { code: 'NEED_DELIVERY_OTP', label: 'Please share the 4-digit delivery OTP' },
  ];
}

function getContextualCustomerChips(
  status?: OrderStatus,
  arrivedDropoffAt?: string | null,
): QuickChip[] {
  if (status === 'IN_TRANSIT' && arrivedDropoffAt) {
    return [
      { code: 'CUSTOMER_AT_ENTRANCE', label: "I'm at the entrance" },
      { code: 'CUSTOMER_COMING_OUT', label: 'Coming out now' },
      { code: 'CUSTOMER_CALL_ME', label: 'Please call me' },
      { code: 'CUSTOMER_THANK_YOU', label: 'Thank you' },
    ];
  }
  if (status === 'IN_TRANSIT') {
    return [
      { code: 'CUSTOMER_WHERE_ARE_YOU', label: 'Where are you now?' },
      { code: 'CUSTOMER_WAITING', label: "I'm waiting at the drop-off" },
      { code: 'CUSTOMER_CALL_ME', label: 'Please call me when close' },
      { code: 'CUSTOMER_OKAY', label: 'Okay, thank you' },
    ];
  }
  if (status === 'ASSIGNED' || status === 'ARRIVED_PICKUP') {
    return [
      { code: 'CUSTOMER_AT_PICKUP', label: "I'm at the pickup spot" },
      { code: 'CUSTOMER_COMING_OUT', label: 'Coming out now' },
      { code: 'CUSTOMER_CALL_ME', label: 'Please call me' },
      { code: 'CUSTOMER_OKAY', label: 'Okay, thank you' },
    ];
  }
  return [
    { code: 'CUSTOMER_READY', label: 'Parcel is ready for pickup' },
    { code: 'CUSTOMER_CALL_ME', label: 'Please call me when assigned' },
    { code: 'CUSTOMER_OKAY', label: 'Okay, thank you' },
  ];
}

function isStatusWritable(status: OrderStatus): boolean {
  return status !== 'DELIVERED' && status !== 'CANCELLED' && status !== 'REFUNDED';
}

function formatMessageTime(iso: string): string {
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return '';
  try {
    return new Date(parsed).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function mergeMessages(
  existing: OrderChatMessageResponse[],
  incoming: OrderChatMessageResponse[],
): OrderChatMessageResponse[] {
  if (incoming.length === 0) return existing;
  const byId = new Map<string, OrderChatMessageResponse>();
  for (const item of existing) {
    byId.set(item.id, item);
  }
  for (const item of incoming) {
    byId.set(item.id, item);
  }
  return Array.from(byId.values()).sort((a, b) => {
    const timeDiff = Date.parse(a.createdAt) - Date.parse(b.createdAt);
    if (Number.isFinite(timeDiff) && timeDiff !== 0) {
      return timeDiff;
    }
    return a.id.localeCompare(b.id);
  });
}

function roleBadgeLabel(role: OrderChatMessageResponse['senderRole']): string | null {
  if (role === 'ADMIN') return 'DIGIYAC Support';
  if (role === 'COURIER') return 'Courier';
  return null;
}

export function OrderChatPage({ onRequireAuth }: OrderChatPageProps) {
  const { orderId = '' } = useParams();
  const navigate = useNavigate();
  const session = useSession();
  const sessionUserId = session?.user.id ?? null;

  const [order, setOrder] = useState<DeliveryOrderResponse | null>(null);
  const [trackingCode, setTrackingCode] = useState<string | null>(null);
  const [orderStatus, setOrderStatus] = useState<OrderStatus | null>(null);
  const [canSend, setCanSend] = useState(false);
  const [arrivedAtDropoff, setArrivedAtDropoff] = useState(false);
  const [messages, setMessages] = useState<OrderChatMessageResponse[]>([]);
  const [loadingThread, setLoadingThread] = useState(true);
  const [loadError, setLoadError] = useState<{ kind: 'forbidden' | 'network'; message: string } | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<ChatConnectionStatus>('disconnected');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendingChip, setSendingChip] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);

  const mountedRef = useRef(true);
  const loadSeqRef = useRef(0);
  const sendEpochRef = useRef(0);
  const sendingRef = useRef(false);
  const activeOrderIdRef = useRef(orderId);
  const activeUserIdRef = useRef(sessionUserId);
  const shouldRestoreFocusRef = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const emojiContainerRef = useRef<HTMLDivElement | null>(null);

  activeOrderIdRef.current = orderId;
  activeUserIdRef.current = sessionUserId;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Restore focus to composer input strictly after disabled state flushes to false.
  useEffect(() => {
    if (!sending && shouldRestoreFocusRef.current) {
      shouldRestoreFocusRef.current = false;
      inputRef.current?.focus();
    }
  }, [sending]);

  useEffect(() => {
    if (!emojiOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEmojiOpen(false);
        inputRef.current?.focus();
      }
    };
    const onOutside = (e: MouseEvent | FocusEvent) => {
      if (
        emojiContainerRef.current &&
        e.target instanceof Node &&
        !emojiContainerRef.current.contains(e.target)
      ) {
        setEmojiOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('focusin', onOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('focusin', onOutside);
    };
  }, [emojiOpen]);

  const fetchThread = useCallback(
    async (silentResync = false) => {
      if (!sessionUserId || !orderId) return;
      const seq = ++loadSeqRef.current;

      // Validate UUID synchronously before network calls so malformed URLs render unavailable cleanly.
      try {
        encodeUuidParam(orderId, 'orderId');
      } catch {
        if (!silentResync) {
          setLoadError({
            kind: 'forbidden',
            message: 'This order could not be found or you do not have permission to view its chat.',
          });
          setLoadingThread(false);
        }
        return;
      }

      if (!silentResync) {
        setLoadingThread(true);
        setLoadError(null);
      }

      const [threadRes, orderRes] = await Promise.allSettled([
        api.orderChat.getThread(orderId),
        api.deliveries.getById(orderId),
      ]);

      if (!mountedRef.current || seq !== loadSeqRef.current) return;

      if (orderRes.status === 'fulfilled' && orderRes.value.data) {
        setOrder(orderRes.value.data);
        if (orderRes.value.data.arrivedDropoffAt) {
          setArrivedAtDropoff(true);
        }
      }

      if (threadRes.status === 'fulfilled' && threadRes.value.data) {
        const thread = threadRes.value.data;
        setTrackingCode(thread.trackingCode);
        setOrderStatus(thread.orderStatus);
        setCanSend(thread.canSend);
        setMessages((prev) => (silentResync ? mergeMessages(prev, thread.messages) : thread.messages));
        setLoadError(null);
      } else if (!silentResync) {
        const reason = threadRes.status === 'rejected' ? threadRes.reason : null;
        if (reason instanceof ApiError && (reason.status === 403 || reason.status === 404 || reason.status === 400)) {
          setLoadError({
            kind: 'forbidden',
            message:
              reason.message ||
              'This order could not be found or you do not have permission to view its chat.',
          });
        } else {
          setLoadError({
            kind: 'network',
            message:
              reason instanceof Error && reason.message
                ? reason.message
                : 'Could not load order chat right now. Check your connection and try again.',
          });
        }
      }

      if (!silentResync) {
        setLoadingThread(false);
      }
    },
    [orderId, sessionUserId],
  );

  // Full state reset on orderId or authenticated user switch to prevent cross-order leakage.
  useEffect(() => {
    loadSeqRef.current += 1;
    sendEpochRef.current += 1;
    sendingRef.current = false;
    shouldRestoreFocusRef.current = false;
    setOrder(null);
    setTrackingCode(null);
    setOrderStatus(null);
    setCanSend(false);
    setArrivedAtDropoff(false);
    setMessages([]);
    setLoadError(null);
    setDraft('');
    setSending(false);
    setSendingChip(null);
    setSendError(null);
    setEmojiOpen(false);
    setConnectionStatus('disconnected');

    if (!sessionUserId || !orderId) {
      setLoadingThread(false);
      return;
    }
    void fetchThread(false);
  }, [orderId, sessionUserId, fetchThread]);

  const isThreadReady = orderStatus !== null;

  // Live STOMP chat stream + reconnect resync (gated strictly until thread authorization succeeds;
  // depends on boolean isThreadReady so status transitions never tear down active WebSockets).
  useEffect(() => {
    if (!sessionUserId || !orderId || loadingThread || loadError !== null || !isThreadReady) {
      setConnectionStatus('disconnected');
      return;
    }
    const targetOrderId = orderId;
    const unsubChat = subscribeOrderChat(targetOrderId, {
      onMessage: (incoming) => {
        if (!mountedRef.current || activeOrderIdRef.current !== targetOrderId) return;
        setMessages((prev) => mergeMessages(prev, [incoming]));
      },
      onStatusChange: (status) => {
        if (mountedRef.current && activeOrderIdRef.current === targetOrderId) {
          setConnectionStatus(status);
        }
      },
      onReconnected: () => {
        if (mountedRef.current && activeOrderIdRef.current === targetOrderId) {
          void fetchThread(true);
        }
      },
    });

    const unsubTracking = subscribeOrderTracking(targetOrderId, (update) => {
      if (!mountedRef.current || activeOrderIdRef.current !== targetOrderId) return;
      setOrderStatus(update.status);
      setCanSend(isStatusWritable(update.status));
      if (update.leg === 'AT_DROPOFF') {
        setArrivedAtDropoff(true);
      }
      setOrder((prev) => (prev ? { ...prev, status: update.status } : prev));
    });

    return () => {
      unsubChat();
      unsubTracking();
    };
  }, [orderId, sessionUserId, loadingThread, loadError, isThreadReady, fetchThread]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, [messages.length]);

  const isAdminViewer = Boolean(
    session && (session.user.role === 'ADMIN' || session.user.role === 'SUPER_ADMIN'),
  );
  const hasSentAsRequester = Boolean(
    session && messages.some((m) => m.senderId === session.user.id && m.senderRole === 'REQUESTER'),
  );
  const isCourierViewer = Boolean(
    session &&
      (order
        ? order.runnerId === session.user.id
        : messages.some((m) => m.senderId === session.user.id && m.senderRole === 'COURIER') ||
          (!hasSentAsRequester && session.user.role === 'RUNNER')),
  );
  const effectiveStatus = orderStatus ?? order?.status ?? null;
  const isClosed =
    loadingThread || !canSend || (effectiveStatus !== null && !isStatusWritable(effectiveStatus));

  const quickChips = useMemo(() => {
    if (isAdminViewer) return [];
    if (isCourierViewer) return getContextualCourierChips(effectiveStatus ?? undefined);
    return getContextualCustomerChips(
      effectiveStatus ?? undefined,
      arrivedAtDropoff ? 'arrived' : order?.arrivedDropoffAt,
    );
  }, [isAdminViewer, isCourierViewer, effectiveStatus, arrivedAtDropoff, order?.arrivedDropoffAt]);

  async function sendChatBody(rawBody: string, restoreDraftOnError: boolean) {
    if (!sessionUserId || !orderId || isClosed || sendingRef.current) return;
    const trimmed = rawBody.trim();
    if (!trimmed) return;
    if (trimmed.length > MAX_MESSAGE_CHARS) {
      setSendError(`Messages must be ${MAX_MESSAGE_CHARS} characters or fewer.`);
      return;
    }

    const targetOrderId = orderId;
    const targetUserId = sessionUserId;
    const epoch = sendEpochRef.current;

    sendingRef.current = true;
    setSending(true);
    setSendError(null);
    if (restoreDraftOnError) {
      setDraft('');
      setEmojiOpen(false);
    }

    try {
      const res = await api.orderChat.sendMessage(targetOrderId, trimmed);
      if (
        !mountedRef.current ||
        sendEpochRef.current !== epoch ||
        activeOrderIdRef.current !== targetOrderId ||
        activeUserIdRef.current !== targetUserId
      ) {
        return;
      }
      if (res.data) {
        setMessages((prev) => mergeMessages(prev, [res.data!]));
      }
      if (restoreDraftOnError) {
        shouldRestoreFocusRef.current = true;
      }
    } catch (err) {
      if (
        !mountedRef.current ||
        sendEpochRef.current !== epoch ||
        activeOrderIdRef.current !== targetOrderId ||
        activeUserIdRef.current !== targetUserId
      ) {
        return;
      }
      if (restoreDraftOnError) {
        setDraft((current) => (current.trim().length === 0 ? rawBody : current));
        shouldRestoreFocusRef.current = true;
      }
      if (err instanceof ApiError) {
        if (err.status === 409) {
          setCanSend(false);
          setSendError('Chat is closed for completed or cancelled deliveries.');
        } else if (err.status === 429) {
          setSendError('Too many messages sent. Please wait a few seconds and try again.');
        } else {
          setSendError(err.message || 'Could not send message. Please try again.');
        }
      } else {
        setSendError('Network error while sending message. Please try again.');
      }
    } finally {
      if (
        mountedRef.current &&
        sendEpochRef.current === epoch &&
        activeOrderIdRef.current === targetOrderId &&
        activeUserIdRef.current === targetUserId
      ) {
        sendingRef.current = false;
        setSending(false);
      }
    }
  }

  function handleSendText(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim() || isClosed || sendingRef.current) return;
    void sendChatBody(draft, true);
  }

  function handleChipClick(chip: QuickChip) {
    if (sendingRef.current || sendingChip || isClosed) return;
    const epoch = sendEpochRef.current;
    setSendingChip(chip.code);
    void sendChatBody(chip.label, false).finally(() => {
      if (mountedRef.current && sendEpochRef.current === epoch) {
        setSendingChip(null);
      }
    });
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center sm:p-8">
        <h1 className="font-display text-xl font-bold text-[var(--ink)]">Sign in to open order chat</h1>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">
          Sign in to chat with your courier and send quick delivery updates.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="pressable mt-5 min-h-11 rounded-full bg-[#7356ed] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#5d43df]"
        >
          Sign in
        </button>
      </div>
    );
  }

  if (!loadingThread && loadError?.kind === 'forbidden') {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center sm:p-8">
        <h1 className="font-display text-xl font-bold text-[var(--ink)]">Order chat unavailable</h1>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">{loadError.message}</p>
        <button
          type="button"
          onClick={() => navigate('/orders')}
          className="pressable mt-5 min-h-11 rounded-full bg-[#7356ed] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#5d43df]"
        >
          Back to activity
        </button>
      </div>
    );
  }

  if (!loadingThread && loadError?.kind === 'network') {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center sm:p-8">
        <h1 className="font-display text-xl font-bold text-[var(--ink)]">Unable to connect to chat</h1>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">{loadError.message}</p>
        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => void fetchThread(false)}
            className="pressable min-h-11 rounded-full bg-[#7356ed] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#5d43df]"
          >
            Try again
          </button>
          <button
            type="button"
            onClick={() => navigate('/orders')}
            className="pressable min-h-11 rounded-full border border-[var(--border)] px-5 py-2.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--surface-2)]"
          >
            Back
          </button>
        </div>
      </div>
    );
  }

  const latestCounterpartyMessage = [...messages]
    .reverse()
    .find((m) => m.senderId !== session.user.id && m.senderRole !== 'ADMIN');

  const headerName = isAdminViewer
    ? trackingCode
      ? `Order ${trackingCode}`
      : 'Order Support Chat'
    : isCourierViewer
      ? latestCounterpartyMessage?.senderName || order?.receiverName || 'Customer'
      : latestCounterpartyMessage?.senderName || (order?.runnerId ? 'Assigned Courier' : 'Your Courier');

  const headerRoleLabel = isAdminViewer
    ? 'Support view'
    : isCourierViewer
      ? 'Customer'
      : 'Your Courier';

  const statusIndicator = isClosed
    ? { dot: 'bg-[var(--ink-muted)]', text: 'Closed', textClass: 'text-[var(--ink-muted)]' }
    : connectionStatus === 'connected'
      ? { dot: 'bg-[var(--ok)]', text: 'Live', textClass: 'font-medium text-[var(--ok)]' }
      : connectionStatus === 'reconnecting'
        ? { dot: 'bg-[var(--warn)]', text: 'Reconnecting', textClass: 'font-medium text-[var(--warn)]' }
        : { dot: 'bg-[var(--ink-muted)]', text: 'Connecting', textClass: 'text-[var(--ink-muted)]' };

  const activeTrackingCode = trackingCode ?? order?.trackingCode ?? null;
  const remainingChars = MAX_MESSAGE_CHARS - draft.length;

  return (
    <div className="mx-auto flex h-[calc(100dvh-7.5rem)] min-h-[500px] max-w-md flex-col overflow-hidden bg-[var(--surface)] sm:h-[calc(100dvh-9.5rem)] sm:max-w-lg sm:rounded-2xl sm:border sm:border-[var(--border)] sm:shadow-[0_14px_40px_-16px_rgba(11,34,48,0.14)]">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="pressable inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--ink)] hover:bg-[var(--surface-2)]"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M15.5 10H4.5M4.5 10L9.5 5M4.5 10L9.5 15"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          <div className="relative shrink-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand-tint)] text-xs font-extrabold text-[var(--brand-ink)]">
              {getInitials(headerName)}
            </div>
            <span
              aria-hidden="true"
              className={`absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--surface)] ${statusIndicator.dot}`}
            />
          </div>

          <div className="min-w-0">
            <div className="truncate text-[15px] font-bold leading-tight text-[var(--ink)]">
              {headerName}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
              <span>{headerRoleLabel}</span>
              <span aria-hidden="true">·</span>
              <span className={statusIndicator.textClass}>{statusIndicator.text}</span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1">
          {effectiveStatus && <OrderStatusBadge status={effectiveStatus} />}
          {activeTrackingCode && (
            <Link
              to={`/d/${encodeURIComponent(activeTrackingCode)}`}
              className="text-[11px] font-semibold text-[var(--brand-ink)] hover:underline"
            >
              Track {activeTrackingCode}
            </Link>
          )}
        </div>
      </header>

      {/* Conversation */}
      <div
        role="log"
        aria-live="polite"
        aria-label="Order messages"
        className="flex-1 space-y-2.5 overflow-y-auto bg-[var(--bg)] px-4 py-4"
      >
        {loadingThread && messages.length === 0 ? (
          <div className="space-y-3" aria-busy="true">
            <div className="ml-auto h-10 w-44 rounded-[10px] bg-[var(--brand-tint)] motion-safe:animate-pulse" />
            <div className="h-10 w-52 rounded-[10px] bg-[var(--surface-2)] motion-safe:animate-pulse" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            {order && (
              <div className="rounded-full bg-[var(--brand-tint)] px-3.5 py-1.5 text-xs font-semibold text-[var(--brand-ink)]">
                {order.pickupLabel} → {order.dropoffLabel}
              </div>
            )}
            <p className="mt-3 text-sm font-semibold text-[var(--ink)]">
              {isClosed ? 'No messages were exchanged on this order' : 'Start a conversation'}
            </p>
            {!isClosed && (
              <p className="mt-1 max-w-xs text-xs text-[var(--ink-muted)]">
                Tap a quick status chip below or write a message to coordinate this delivery.
              </p>
            )}
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.senderId === session.user.id;
            const isSupport = msg.senderRole === 'ADMIN';
            const badge = !isMine ? roleBadgeLabel(msg.senderRole) : null;

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                {!isMine && (
                  <div className="mb-1 flex items-center gap-1.5 px-1 text-[11px] font-semibold text-[var(--ink-muted)]">
                    <span>{msg.senderName}</span>
                    {badge && (
                      <span className="rounded-full bg-[var(--brand-tint)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--brand-ink)]">
                        {badge}
                      </span>
                    )}
                  </div>
                )}
                <div
                  className={`max-w-[82%] rounded-[12px] px-3.5 py-2.5 text-[14px] leading-snug sm:max-w-[75%] ${
                    isMine
                      ? 'bg-[#7356ed] text-white'
                      : isSupport
                        ? 'border border-[#7356ed]/35 bg-[var(--brand-tint)] text-[var(--ink)]'
                        : 'border border-[var(--border)] bg-[var(--surface-2)] text-[var(--ink)]'
                  }`}
                >
                  <div className="flex flex-wrap items-end gap-2.5">
                    <span className="whitespace-pre-wrap break-words">{msg.body}</span>
                    <span
                      className={`ml-auto shrink-0 translate-y-0.5 text-[10px] tabular-nums ${
                        isMine ? 'text-white' : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {formatMessageTime(msg.createdAt)}
                      {isMine && (
                        <span className="ml-1" role="img" aria-label="Sent">
                          ✓
                        </span>
                      )}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Inline Send Error Banner */}
      {sendError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 border-t border-[var(--danger)]/25 bg-[var(--danger)]/10 px-4 py-2 text-xs font-semibold text-[var(--danger)]"
        >
          <span>{sendError}</span>
          <button
            type="button"
            onClick={() => setSendError(null)}
            aria-label="Dismiss error"
            className="inline-flex min-h-8 shrink-0 items-center rounded px-2.5 hover:bg-[var(--danger)]/15"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Quick Status Chips */}
      {quickChips.length > 0 && !isClosed && (
        <div
          role="group"
          aria-label="Quick status chips"
          className="border-t border-[var(--border)] bg-[var(--surface)] px-4 pt-2.5 pb-2"
        >
          <div className="chip-scroll flex items-center gap-2 overflow-x-auto pb-0.5">
            {quickChips.map((chip) => (
              <button
                key={chip.code}
                type="button"
                disabled={sending || sendingChip !== null}
                onClick={() => handleChipClick(chip)}
                className="pressable inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#7356ed]/30 bg-[var(--brand-tint)] px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-[var(--brand-ink)] transition-colors hover:border-[#7356ed] hover:bg-[#7356ed] hover:text-white active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55"
              >
                {sendingChip === chip.code ? 'Sending...' : chip.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Composer */}
      <div ref={emojiContainerRef} className="relative bg-[var(--surface)] px-4 pt-1 pb-3.5">
        {emojiOpen && !isClosed && (
          <div
            id="chat-emoji-picker"
            role="group"
            aria-label="Quick emoji picker"
            className="absolute bottom-full left-4 mb-2 flex flex-wrap gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-lg"
          >
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                disabled={isClosed || sending}
                aria-label={`Insert ${emoji}`}
                onClick={() => {
                  setDraft((prev) =>
                    prev.length + emoji.length <= MAX_MESSAGE_CHARS ? `${prev}${emoji}` : prev,
                  );
                  setEmojiOpen(false);
                  inputRef.current?.focus();
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-base hover:bg-[var(--surface-2)]"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSendText} className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 focus-within:border-[#7356ed]">
            <button
              type="button"
              disabled={isClosed || sending}
              aria-expanded={emojiOpen}
              aria-controls="chat-emoji-picker"
              onClick={() => setEmojiOpen((o) => !o)}
              aria-label="Insert emoji"
              className="pressable inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)] hover:text-[var(--ink)] disabled:opacity-40"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
                <path
                  d="M8.5 14.5C9.3 16 10.6 16.75 12 16.75C13.4 16.75 14.7 16 15.5 14.5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <circle cx="9" cy="10" r="1" fill="currentColor" />
                <circle cx="15" cy="10" r="1" fill="currentColor" />
              </svg>
            </button>

            <input
              ref={inputRef}
              type="text"
              aria-label="Message"
              maxLength={MAX_MESSAGE_CHARS}
              value={draft}
              disabled={isClosed || sending}
              onChange={(e) => {
                setDraft(e.target.value);
                if (sendError) setSendError(null);
              }}
              placeholder={
                isClosed ? 'Chat is closed for this delivery' : 'Write a message...'
              }
              className="min-w-0 flex-1 bg-transparent py-1.5 text-base text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none disabled:opacity-60 md:text-sm"
            />

            {draft.length >= 850 && !isClosed && (
              <span
                aria-live="polite"
                className={`shrink-0 pr-1 text-[10px] font-semibold tabular-nums ${
                  remainingChars <= 40 ? 'text-[var(--danger)]' : 'text-[var(--ink-muted)]'
                }`}
              >
                {remainingChars}
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={isClosed || sending || !draft.trim()}
            aria-label="Send message"
            className="pressable inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#7356ed] text-white hover:bg-[#5d43df] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M21 3L14 21L10.5 13.5L3 10L21 3Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </form>
      </div>
    </div>
  );
}
