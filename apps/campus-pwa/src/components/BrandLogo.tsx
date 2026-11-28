interface BrandLogoProps {
  subtitle?: string;
}

export function BrandLogo({ subtitle }: BrandLogoProps) {
  return (
    <span className="inline-flex items-baseline gap-2.5">
      <span className="font-display text-xl font-extrabold tracking-[-0.04em] text-[var(--ink)] sm:text-2xl">
        DIGIYAC
      </span>
      {subtitle && (
        <span className="hidden text-xs font-medium text-[var(--ink-muted)] sm:inline">
          {subtitle}
        </span>
      )}
    </span>
  );
}
