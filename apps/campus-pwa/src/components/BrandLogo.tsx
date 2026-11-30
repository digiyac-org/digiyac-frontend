interface BrandLogoProps {
  subtitle?: string;
}

export function BrandLogo({ subtitle }: BrandLogoProps) {
  return (
    <span className="inline-flex items-baseline gap-2.5">
      <span className="font-display inline-flex items-baseline text-xl font-extrabold tracking-[-0.04em] text-[var(--ink)] sm:text-2xl">
        DIGIYAC
        <span
          aria-hidden="true"
          className="ml-0.5 inline-block h-1.5 w-1.5 rounded-full bg-[var(--accent)]"
        />
      </span>
      {subtitle && (
        <span className="hidden text-xs font-medium text-[var(--ink-muted)] sm:inline">
          {subtitle}
        </span>
      )}
    </span>
  );
}
