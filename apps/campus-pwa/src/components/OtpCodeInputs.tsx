import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';

export type OtpDigitSlots = [string, string, string, string];

export const EMPTY_OTP_SLOTS: OtpDigitSlots = ['', '', '', ''];

export function isOtpSlotsComplete(slots: readonly string[]): boolean {
  return slots.length === 4 && slots.every((d) => /^[0-9]$/.test(d));
}

export function joinOtpSlots(slots: readonly string[]): string {
  return slots.join('');
}

interface OtpCodeInputsProps {
  slots: OtpDigitSlots;
  onChange: (nextSlots: OtpDigitSlots) => void;
  onComplete?: (fullCode: string) => void;
  disabled?: boolean;
  hasError?: boolean;
  errorId?: string;
  autoFocus?: boolean;
  focusSignal?: number;
  idPrefix?: string;
}

const SLOT_COUNT = 4;

export function OtpCodeInputs({
  slots,
  onChange,
  onComplete,
  disabled = false,
  hasError = false,
  errorId,
  autoFocus = true,
  focusSignal = 0,
  idPrefix = 'otp-digit',
}: OtpCodeInputsProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const hasMountedRef = useRef(false);

  // Focus slot 0 only on initial mount or when parent explicitly increments focusSignal
  // (e.g., new challenge or wrong-code reset), never on unrelated resend/channel error toggles.
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      if (autoFocus && !disabled) {
        inputRefs.current[0]?.focus();
      }
      return;
    }
    if (focusSignal > 0 && !disabled) {
      window.requestAnimationFrame(() => {
        inputRefs.current[0]?.focus();
      });
    }
  }, [autoFocus, focusSignal]); // eslint-disable-line react-hooks/exhaustive-deps

  function commitSlots(next: OtpDigitSlots, focusIndex: number) {
    onChange(next);
    const completed = isOtpSlotsComplete(next);
    if (completed && onComplete) {
      onComplete(joinOtpSlots(next));
      return;
    }
    const clampedIndex = Math.max(0, Math.min(SLOT_COUNT - 1, focusIndex));
    window.requestAnimationFrame(() => {
      inputRefs.current[clampedIndex]?.focus();
      inputRefs.current[clampedIndex]?.select();
    });
  }

  function handleSlotChange(index: number, raw: string) {
    if (disabled) return;
    const onlyDigits = raw.replace(/\D/g, '');
    const next: OtpDigitSlots = [slots[0], slots[1], slots[2], slots[3]];

    if (!onlyDigits) {
      next[index] = '';
      onChange(next);
      return;
    }

    // If a slot already holds a digit and the user types a new digit without selecting first,
    // raw contains 2 digits (old + new or new + old). Replace ONLY this slot instead of spilling
    // across adjacent slots and accidentally auto-submitting a corrupted code.
    const existing = slots[index];
    if (onlyDigits.length === 2 && existing) {
      const replacement =
        onlyDigits[0] === existing
          ? onlyDigits[1]
          : onlyDigits[1] === existing
            ? onlyDigits[0]
            : onlyDigits[onlyDigits.length - 1];
      next[index] = replacement;
      commitSlots(next, index < SLOT_COUNT - 1 ? index + 1 : index);
      return;
    }

    // Multi-digit insertion (SMS one-time-code autofill or paste via onChange).
    if (onlyDigits.length > 1) {
      const start = onlyDigits.length >= SLOT_COUNT ? 0 : index;
      for (let i = 0; i < onlyDigits.length && start + i < SLOT_COUNT; i++) {
        next[start + i] = onlyDigits[i];
      }
      const nextFocus = Math.min(SLOT_COUNT - 1, start + onlyDigits.length - 1);
      commitSlots(next, nextFocus);
      return;
    }

    next[index] = onlyDigits;
    commitSlots(next, index < SLOT_COUNT - 1 ? index + 1 : index);
  }

  function handleKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (disabled) return;
    if (e.key === 'Backspace') {
      e.preventDefault();
      const next: OtpDigitSlots = [slots[0], slots[1], slots[2], slots[3]];
      if (slots[index]) {
        next[index] = '';
        onChange(next);
      } else if (index > 0) {
        next[index - 1] = '';
        onChange(next);
        inputRefs.current[index - 1]?.focus();
      }
      return;
    }
    if (e.key === 'Delete') {
      e.preventDefault();
      if (slots[index]) {
        const next: OtpDigitSlots = [slots[0], slots[1], slots[2], slots[3]];
        next[index] = '';
        onChange(next);
      }
      return;
    }
    if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
      return;
    }
    if (e.key === 'ArrowRight' && index < SLOT_COUNT - 1) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
      return;
    }
    if (e.key === 'Home') {
      e.preventDefault();
      inputRefs.current[0]?.focus();
      return;
    }
    if (e.key === 'End') {
      e.preventDefault();
      inputRefs.current[SLOT_COUNT - 1]?.focus();
    }
  }

  function handlePaste(index: number, e: ClipboardEvent<HTMLInputElement>) {
    if (disabled) return;
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '');
    if (!pasted) return;
    e.preventDefault();
    const next: OtpDigitSlots = [slots[0], slots[1], slots[2], slots[3]];
    const start = pasted.length >= SLOT_COUNT ? 0 : index;
    for (let i = 0; i < pasted.length && start + i < SLOT_COUNT; i++) {
      next[start + i] = pasted[i];
    }
    const nextFocus = Math.min(SLOT_COUNT - 1, start + pasted.length - 1);
    commitSlots(next, nextFocus);
  }

  const describedBy = hasError && errorId ? errorId : undefined;

  return (
    <div
      role="group"
      aria-label="4-digit verification code"
      aria-describedby={describedBy}
      className={`otp-slots${hasError ? ' otp-slots--error' : ''}`}
    >
      {slots.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputRefs.current[index] = el;
          }}
          id={`${idPrefix}-${index}`}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          enterKeyHint={index === SLOT_COUNT - 1 ? 'done' : 'next'}
          aria-label={`Digit ${index + 1} of ${SLOT_COUNT}`}
          aria-invalid={hasError || undefined}
          aria-describedby={describedBy}
          disabled={disabled}
          value={digit}
          onChange={(e) => handleSlotChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={(e) => handlePaste(index, e)}
          onFocus={(e) => e.currentTarget.select()}
          className={`otp-slots__input${digit ? ' otp-slots__input--filled' : ''}`}
        />
      ))}
    </div>
  );
}
