import { useEffect, type ReactNode } from 'react';

export function StatCard({
  label,
  value,
  sublabel,
  tone = 'default',
  unavailable = false,
}: {
  label: string;
  value: string;
  sublabel?: string;
  tone?: 'default' | 'ok' | 'warn' | 'danger' | 'brand';
  unavailable?: boolean;
}) {
  const valueTone = unavailable
    ? 'text-[var(--ink-muted)]'
    : tone === 'ok'
      ? 'text-[var(--ok)]'
      : tone === 'warn'
        ? 'text-[var(--warn)]'
        : tone === 'danger'
          ? 'text-[var(--danger)]'
          : tone === 'brand'
            ? 'text-[var(--brand-ink)]'
            : 'text-[var(--ink)]';

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
      <div className="text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
        {label}
      </div>
      <div className={`mt-2 font-display text-2xl font-extrabold tabular-nums ${valueTone}`}>
        {value}
      </div>
      {sublabel && (
        <div className="mt-1 text-[11px] leading-snug text-[var(--ink-muted)]">{sublabel}</div>
      )}
    </div>
  );
}

export function StatusPill({
  label,
  tone = 'default',
}: {
  label: string;
  tone?: 'default' | 'ok' | 'warn' | 'danger' | 'brand';
}) {
  const classes =
    tone === 'ok'
      ? 'bg-[var(--ok-tint)] text-[var(--ok)] border-[var(--ok)]/25'
      : tone === 'warn'
        ? 'bg-[var(--warn-tint)] text-[var(--warn)] border-[var(--warn)]/25'
        : tone === 'danger'
          ? 'bg-[var(--danger-tint)] text-[var(--danger)] border-[var(--danger)]/25'
          : tone === 'brand'
            ? 'bg-[var(--brand-tint)] text-[var(--brand-ink)] border-[var(--brand)]/25'
            : 'bg-[var(--surface-2)] text-[var(--ink-muted)] border-[var(--border)]';

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide uppercase ${classes}`}
    >
      {label}
    </span>
  );
}

export function ApiGapBanner({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div
      role="status"
      className="rounded-2xl border border-[var(--warn)]/35 bg-[var(--warn-tint)] px-4 py-3.5 text-xs leading-relaxed text-[var(--ink)]"
    >
      <div className="font-extrabold text-[var(--warn)] uppercase tracking-wide text-[11px]">
        {title}
      </div>
      <div className="mt-1 text-[var(--ink-muted)]">{children}</div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-10 text-center">
      <div className="font-display text-sm font-extrabold text-[var(--ink)]">{title}</div>
      <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[var(--ink-muted)]">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'brand',
  busy = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'brand' | 'danger' | 'warn';
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onClose]);

  if (!open) return null;

  const confirmClass =
    tone === 'danger'
      ? 'bg-[var(--danger)] text-[#101b33] hover:opacity-90'
      : tone === 'warn'
        ? 'bg-[var(--warn)] text-[#101b33] hover:opacity-90'
        : 'bg-[#7c63f2] text-white hover:bg-[#6a4fe8]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={() => !busy && onClose()}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="confirm-dialog-title" className="font-display text-lg font-extrabold text-[var(--ink)]">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">{description}</p>
        <div className="mt-6 flex flex-wrap justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="pressable rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs font-bold text-[var(--ink)] hover:bg-[var(--surface-2)] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`pressable rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-50 ${confirmClass}`}
          >
            {busy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function DetailModal({
  open,
  title,
  subtitle,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 id="detail-modal-title" className="font-display truncate text-lg font-extrabold text-[var(--ink)]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 truncate text-xs text-[var(--ink-muted)]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="pressable inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] text-sm font-bold text-[var(--ink-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
          >
            ✕
          </button>
        </div>
        <div className="overflow-y-auto p-5 sm:p-6">{children}</div>
      </div>
    </div>
  );
}
