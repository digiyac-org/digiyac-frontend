interface BrandLogoProps {
  subtitle?: string;
}

export function BrandLogo({ subtitle }: BrandLogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="28" height="28" rx="8" fill="var(--brand)" />
        <path
          d="M8.5 18.5L13.25 8.5L19.5 18.5H15.75L13.25 13.75L10.75 18.5H8.5Z"
          fill="white"
        />
        <circle cx="19.5" cy="9.5" r="2.25" fill="var(--brand-tint)" />
      </svg>
      <span className="flex items-baseline gap-2">
        <span className="font-display text-xl font-extrabold tracking-tight text-[var(--ink)]">
          DIGIYAC
        </span>
        {subtitle && (
          <span className="hidden text-xs font-semibold text-[var(--ink-muted)] sm:inline">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
