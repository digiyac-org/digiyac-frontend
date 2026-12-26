import { useEffect, useRef, useState, type ChangeEvent } from 'react';

export interface SelectedParcelPhoto {
  file: File;
  previewUrl: string;
}

interface ParcelPhotoPickerProps {
  id: string;
  value: SelectedParcelPhoto | null;
  onChange: (photo: SelectedParcelPhoto | null) => void;
  disabled?: boolean;
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_PARCEL_PHOTO_BYTES = 10 * 1024 * 1024;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ParcelPhotoPicker({
  id,
  value,
  onChange,
  disabled = false,
}: ParcelPhotoPickerProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (value?.previewUrl) {
        URL.revokeObjectURL(value.previewUrl);
      }
    };
  }, [value?.previewUrl]);

  function handleSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setError('Unsupported format. Please choose a JPG, PNG, or WebP image.');
      return;
    }

    if (file.size > MAX_PARCEL_PHOTO_BYTES) {
      setError(
        `Image is too large (${formatFileSize(file.size)}). Maximum allowed preview size is 10 MB.`,
      );
      return;
    }

    setError(null);
    if (value?.previewUrl) {
      URL.revokeObjectURL(value.previewUrl);
    }
    const previewUrl = URL.createObjectURL(file);
    onChange({ file, previewUrl });
  }

  function handleRemove() {
    setError(null);
    if (value?.previewUrl) {
      URL.revokeObjectURL(value.previewUrl);
    }
    onChange(null);
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div>
          <label htmlFor={id} className="font-bold text-[var(--ink)]">
            Parcel photo <span className="font-medium text-[var(--ink-muted)]">(optional)</span>
          </label>
          <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
            JPG, PNG, or WebP up to 10 MB. Preview only until backend photo upload is enabled.
          </p>
        </div>
      </div>

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        disabled={disabled}
        onChange={handleSelect}
        className="sr-only"
      />

      {value ? (
        <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
          <div className="relative aspect-[16/10] w-full bg-[var(--surface-2)]">
            <img
              src={value.previewUrl}
              alt="Selected parcel preview"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
            <div className="min-w-0">
              <div className="truncate font-semibold text-[var(--ink)]">{value.file.name}</div>
              <div className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                {formatFileSize(value.file.size)} · Local preview (not uploaded)
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                disabled={disabled}
                onClick={() => inputRef.current?.click()}
                className="pressable rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1 text-[11px] font-semibold text-[var(--ink)] hover:bg-[var(--surface-2)] disabled:opacity-50"
              >
                Replace
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={handleRemove}
                className="pressable rounded-full border border-[var(--danger)]/40 bg-[var(--danger-tint)] px-3 py-1 text-[11px] font-semibold text-[var(--danger)] hover:opacity-90 disabled:opacity-50"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className="pressable flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)] disabled:opacity-50"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4 text-[var(--brand-ink)]"
            aria-hidden="true"
          >
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
          <span>Select or take a parcel photo</span>
        </button>
      )}

      {error && (
        <p role="alert" className="text-[11px] font-semibold text-[var(--danger)]">
          {error}
        </p>
      )}
    </div>
  );
}
