interface BrandLogoProps {
  subtitle?: string;
}

export function BrandLogo({ subtitle }: BrandLogoProps) {
  return (
    <span className="inline-flex items-center gap-2">
      <img
        src="/images/digiyac-logo.png"
        alt=""
        width={32}
        height={32}
        className="h-7 w-7 shrink-0 object-contain sm:h-8 sm:w-8"
      />
      <span className="inline-flex items-baseline gap-2.5">
        <span className="font-display inline-flex items-baseline text-xl font-extrabold tracking-[-0.04em] text-[#0b2230] sm:text-2xl">
          DIGIYAC
          <span
            aria-hidden="true"
            className="ml-0.5 inline-block h-1.5 w-1.5 rounded-full bg-[#a9e6ff]"
          />
        </span>
        {subtitle && (
          <span className="hidden text-xs font-medium text-slate-600 sm:inline">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
