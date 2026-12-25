import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, type DeliveryOrderResponse, type OrderStatus } from '@digiyac/shared';
import { OrderStatusBadge } from '../components/StatusBadge';
import { useSession } from '../hooks/useSession';

interface OrderChatPageProps {
  onRequireAuth: () => void;
}

type SenderRole = 'CUSTOMER' | 'RUNNER';

interface ChatMessage {
  id: string;
  senderId: string;
  senderRole: SenderRole;
  content: string;
  createdAt: string;
  read: boolean;
}

interface QuickChip {
  code: string;
  label: string;
}

const COURIER_CHIPS: QuickChip[] = [
  { code: 'ON_MY_WAY', label: "I'm on my way" },
  { code: 'ARRIVED', label: "I've arrived" },
  { code: 'PICKING_UP', label: 'Picking up your order' },
  { code: 'ORDER_PICKED_UP', label: 'Order picked up' },
  { code: 'DELIVERY_IN_PROGRESS', label: 'Delivery in progress' },
  { code: 'ALMOST_THERE', label: 'Almost there' },
  { code: 'ARRIVED_AT_LOCATION', label: "I've arrived at your location" },
  { code: 'ORDER_DELIVERED', label: 'Order delivered' },
];

const CUSTOMER_CHIPS: QuickChip[] = [
  { code: 'CUSTOMER_OKAY', label: 'Okay, thank you' },
  { code: 'CUSTOMER_WAITING', label: "I'm waiting" },
  { code: 'CUSTOMER_CALL_ME', label: 'Please call me' },
  { code: 'CUSTOMER_AT_ENTRANCE', label: "I'm at the entrance" },
  { code: 'CUSTOMER_WHERE_ARE_YOU', label: 'Where are you?' },
  { code: 'CUSTOMER_THANK_YOU', label: 'Thank you' },
];

const QUICK_EMOJIS = ['👋', '👍', '😊', '📦', '🏃', '📍', '⏰', '🙏', '📞', '✅'];

function getContextualCustomerChips(status?: OrderStatus, arrivedDropoffAt?: string | null): QuickChip[] {
  if (status === 'DELIVERED') {
    return CUSTOMER_CHIPS.filter((c) => c.code === 'CUSTOMER_THANK_YOU' || c.code === 'CUSTOMER_OKAY');
  }
  if (status === 'IN_TRANSIT' && arrivedDropoffAt) {
    return CUSTOMER_CHIPS.filter(
      (c) =>
        c.code === 'CUSTOMER_AT_ENTRANCE' ||
        c.code === 'CUSTOMER_WAITING' ||
        c.code === 'CUSTOMER_CALL_ME' ||
        c.code === 'CUSTOMER_THANK_YOU',
    );
  }
  if (status === 'IN_TRANSIT') {
    return CUSTOMER_CHIPS.filter(
      (c) =>
        c.code === 'CUSTOMER_WHERE_ARE_YOU' ||
        c.code === 'CUSTOMER_WAITING' ||
        c.code === 'CUSTOMER_CALL_ME' ||
        c.code === 'CUSTOMER_OKAY',
    );
  }
  return CUSTOMER_CHIPS.filter(
    (c) =>
      c.code === 'CUSTOMER_WHERE_ARE_YOU' ||
      c.code === 'CUSTOMER_CALL_ME' ||
      c.code === 'CUSTOMER_OKAY',
  );
}

function formatMessageTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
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

function storageKey(orderId: string): string {
  return `digiyac.orderChat.v1.${orderId}`;
}

function loadStoredMessages(orderId: string): ChatMessage[] {
  try {
    const raw = window.localStorage.getItem(storageKey(orderId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChatMessage[]) : [];
  } catch {
    return [];
  }
}

function saveStoredMessages(orderId: string, messages: ChatMessage[]): void {
  try {
    window.localStorage.setItem(storageKey(orderId), JSON.stringify(messages));
  } catch {
    // ignore storage quota errors
  }
}

export function OrderChatPage({ onRequireAuth }: OrderChatPageProps) {
  const { orderId = '' } = useParams();
  const navigate = useNavigate();
  const session = useSession();

  const [order, setOrder] = useState<DeliveryOrderResponse | null>(null);
  const [loadingOrder, setLoadingOrder] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sendingChip, setSendingChip] = useState<string | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const chipTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (chipTimerRef.current !== null) {
        window.clearTimeout(chipTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!emojiOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEmojiOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [emojiOpen]);

  useEffect(() => {
    if (!session || !orderId) {
      setOrder(null);
      setMessages([]);
      setLoadingOrder(false);
      return;
    }
    let cancelled = false;
    setOrder(null);
    setLoadingOrder(true);
    Promise.allSettled([api.deliveries.myOrders(), api.deliveries.runnerActive()])
      .then(([myRes, runnerRes]) => {
        if (cancelled) return;
        const myList = myRes.status === 'fulfilled' ? (myRes.value.data ?? []) : [];
        const runnerList = runnerRes.status === 'fulfilled' ? (runnerRes.value.data ?? []) : [];
        const matched = [...myList, ...runnerList].find((o) => o.id === orderId) ?? null;
        setOrder(matched);
        setMessages(matched ? loadStoredMessages(orderId) : []);
      })
      .finally(() => {
        if (!cancelled) setLoadingOrder(false);
      });
    return () => {
      cancelled = true;
    };
  }, [orderId, session?.user.id]);

  // Real-time cross-tab synchronization via BroadcastChannel + storage event
  useEffect(() => {
    if (!session || !order || !orderId) return;
    const key = storageKey(orderId);

    const onStorage = (e: StorageEvent) => {
      if (e.key === key) {
        setMessages(loadStoredMessages(orderId));
      }
    };
    window.addEventListener('storage', onStorage);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(`digiyac-order-chat-${orderId}`);
      channel.onmessage = () => {
        setMessages(loadStoredMessages(orderId));
      };
    }

    return () => {
      window.removeEventListener('storage', onStorage);
      channel?.close();
    };
  }, [orderId, session?.user.id, order?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const isCourierViewer = Boolean(
    session && order?.runnerId && order.runnerId === session.user.id,
  );

  const viewerRole: SenderRole = isCourierViewer ? 'RUNNER' : 'CUSTOMER';
  const isClosed =
    loadingOrder || !order || order.status === 'CANCELLED' || order.status === 'REFUNDED';

  const quickChips = useMemo(() => {
    if (isCourierViewer) return COURIER_CHIPS;
    return getContextualCustomerChips(order?.status, order?.arrivedDropoffAt);
  }, [isCourierViewer, order?.status, order?.arrivedDropoffAt]);

  function pushMessage(content: string) {
    if (!session || !order || !orderId || isClosed) return;
    const trimmed = content.trim();
    if (!trimmed) return;

    const nextMessage: ChatMessage = {
      id:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      senderId: session.user.id,
      senderRole: viewerRole,
      content: trimmed,
      createdAt: new Date().toISOString(),
      read: false,
    };

    setMessages((prev) => {
      const updated = [...prev, nextMessage];
      saveStoredMessages(orderId, updated);
      return updated;
    });

    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(`digiyac-order-chat-${orderId}`);
      try {
        channel.postMessage({ type: 'NEW_MESSAGE' });
      } finally {
        channel.close();
      }
    }
  }

  function handleSendText(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim() || isClosed) return;
    pushMessage(draft);
    setDraft('');
    setEmojiOpen(false);
    inputRef.current?.focus();
  }

  function handleChipClick(chip: QuickChip) {
    if (sendingChip || isClosed) return;
    setSendingChip(chip.code);
    pushMessage(chip.label);
    if (chipTimerRef.current !== null) {
      window.clearTimeout(chipTimerRef.current);
    }
    chipTimerRef.current = window.setTimeout(() => {
      setSendingChip(null);
      chipTimerRef.current = null;
    }, 250);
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

  if (!loadingOrder && !order) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center sm:p-8">
        <h1 className="font-display text-xl font-bold text-[var(--ink)]">Order chat unavailable</h1>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">
          This order could not be found or you do not have permission to view its chat.
        </p>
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

  const headerName = isCourierViewer
    ? order?.receiverName || 'Customer'
    : order?.runnerId
      ? 'Assigned Courier'
      : 'Your Courier';
  const headerRoleLabel = isCourierViewer ? 'Customer' : 'Your Courier';
  const headerOnline = Boolean(order?.runnerId || isCourierViewer);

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
              className={`absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--surface)] ${
                headerOnline ? 'bg-[var(--ok)]' : 'bg-[var(--ink-muted)]'
              }`}
            />
          </div>

          <div className="min-w-0">
            <div className="truncate text-[15px] font-bold leading-tight text-[var(--ink)]">
              {headerName}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
              <span>{headerRoleLabel}</span>
              <span aria-hidden="true">·</span>
              <span className={headerOnline ? 'font-medium text-[var(--ok)]' : 'text-[var(--ink-muted)]'}>
                {headerOnline ? 'Online' : 'Waiting'}
              </span>
            </div>
          </div>
        </div>

        {order && (
          <div className="flex shrink-0 flex-col items-end gap-1">
            <OrderStatusBadge status={order.status} />
          </div>
        )}
      </header>

      {/* Conversation */}
      <div
        role="log"
        aria-live="polite"
        aria-label="Order messages"
        className="flex-1 space-y-2.5 overflow-y-auto bg-[var(--bg)] px-4 py-4"
      >
        {loadingOrder && messages.length === 0 ? (
          <div className="space-y-3">
            <div className="ml-auto h-10 w-44 animate-pulse rounded-[10px] bg-[var(--brand-tint)]" />
            <div className="h-10 w-52 animate-pulse rounded-[10px] bg-[var(--surface-2)]" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            {order && (
              <div className="rounded-full bg-[var(--brand-tint)] px-3.5 py-1.5 text-xs font-semibold text-[var(--brand-ink)]">
                {order.pickupLabel} → {order.dropoffLabel}
              </div>
            )}
            <p className="mt-3 text-sm font-semibold text-[var(--ink)]">Start a conversation</p>
            <p className="mt-1 max-w-xs text-xs text-[var(--ink-muted)]">
              Tap a quick status chip below or write a message to coordinate this delivery.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.senderId === session.user.id;

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-[12px] px-3.5 py-2.5 text-[14px] leading-snug sm:max-w-[75%] ${
                    isMine
                      ? 'bg-[#7356ed] text-white'
                      : 'border border-[var(--border)] bg-[var(--surface-2)] text-[var(--ink)]'
                  }`}
                >
                  <div className="flex flex-wrap items-end gap-2.5">
                    <span className="break-words">{msg.content}</span>
                    <span
                      className={`ml-auto shrink-0 translate-y-0.5 text-[10px] tabular-nums ${
                        isMine ? 'text-white/95' : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {formatMessageTime(msg.createdAt)}
                      {isMine && (
                        <span className="ml-1" role="img" aria-label={msg.read ? 'Read' : 'Delivered'}>
                          {msg.read ? '✓✓' : '✓'}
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

      {/* Quick Status Chips */}
      {quickChips.length > 0 && !isClosed && (
        <div role="group" aria-label="Quick status chips" className="border-t border-[var(--border)] bg-[var(--surface)] px-4 pt-2.5 pb-2">
          <div className="chip-scroll flex items-center gap-2 overflow-x-auto pb-0.5">
            {quickChips.map((chip) => (
                <button
                  key={chip.code}
                  type="button"
                  disabled={sendingChip !== null}
                  onClick={() => handleChipClick(chip)}
                  className="pressable inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#7356ed]/30 bg-[var(--brand-tint)] px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-[var(--brand-ink)] transition-colors hover:border-[#7356ed] hover:bg-[#7356ed] hover:text-white active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {chip.label}
                </button>
            ))}
          </div>
        </div>
      )}

      {/* Composer */}
      <div className="relative bg-[var(--surface)] px-4 pt-1 pb-3.5">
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
                disabled={isClosed}
                aria-label={`Insert ${emoji}`}
                onClick={() => {
                  setDraft((prev) => `${prev}${emoji}`);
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
          <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5">
            <button
              type="button"
              disabled={isClosed}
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
              value={draft}
              disabled={isClosed}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={isClosed ? 'Chat is closed for this order' : 'Write a message...'}
              className="min-w-0 flex-1 bg-transparent py-1.5 text-base text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none disabled:opacity-60 md:text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={isClosed || !draft.trim()}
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
