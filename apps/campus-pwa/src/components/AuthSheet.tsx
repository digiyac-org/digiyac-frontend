import { useEffect, useState } from 'react';
import { AuthForm, type AuthMode } from './AuthForm';
import { BrandLogo } from './BrandLogo';

interface AuthSheetProps {
  open: boolean;
  initialMode?: AuthMode;
  onClose: () => void;
  onAuthenticated?: () => void;
}

export function AuthSheet({ open, initialMode = 'login', onClose, onAuthenticated }: AuthSheetProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-[#2b2046]/45 backdrop-blur-[2px] sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-sheet-title"
      onClick={onClose}
    >
      <div
        className="sheet-enter max-h-[92dvh] w-full max-w-[420px] overflow-y-auto rounded-t-2xl bg-white px-6 pt-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-6 flex items-center justify-between">
          <BrandLogo />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication dialog"
            className="pressable inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-[#0b2230]"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M4 4L12 12M12 4L4 12"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <AuthForm
          mode={mode}
          headingId="auth-sheet-title"
          onModeChange={setMode}
          onNavigateAway={onClose}
          onSuccess={() => {
            onAuthenticated?.();
            onClose();
          }}
        />
      </div>
    </div>
  );
}
