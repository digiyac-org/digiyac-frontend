import { Link } from 'react-router-dom';

interface ProhibitedItemsAttestationProps {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string | null;
  context?: 'local' | 'corridor';
  disabled?: boolean;
}

const PROHIBITED_ITEMS_POLICY =
  'You may not send illegal substances, weapons, explosives, flammable or hazardous materials, stolen property, counterfeit currency, live animals, or any item restricted under Ghanaian law. Couriers may inspect exterior packaging and refuse any parcel that appears unsafe, unsealed, or unlawful.';

export function ProhibitedItemsAttestation({
  id,
  checked,
  onChange,
  error,
  context = 'local',
  disabled = false,
}: ProhibitedItemsAttestationProps) {
  const errorId = `${id}-error`;
  const policyId = `${id}-policy`;

  return (
    <div
      className={`rounded-xl border p-3.5 text-xs transition-colors ${
        error
          ? 'border-[var(--danger)]/50 bg-[var(--danger-tint)]/40'
          : 'border-[var(--border)] bg-[var(--bg)]'
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="font-bold text-[var(--ink)]">Prohibited items declaration</span>
        <Link
          to="/terms"
          className="text-[11px] font-semibold text-[var(--brand-ink)] underline underline-offset-2 hover:opacity-80"
        >
          Full policy
        </Link>
      </div>

      <p id={policyId} className="mb-2.5 text-[11px] leading-relaxed text-[var(--ink-muted)]">
        {PROHIBITED_ITEMS_POLICY}
      </p>

      <label
        htmlFor={id}
        className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-[11px] leading-snug ${
          checked
            ? 'border-[var(--brand)]/50 bg-[var(--brand-tint)]/45 text-[var(--ink)]'
            : 'border-[var(--border)] bg-[var(--surface)]/50 text-[var(--ink)]'
        } ${disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
      >
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${policyId} ${errorId}` : policyId}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-[#7356ed]"
        />
        <span>
          {context === 'corridor'
            ? 'I confirm this parcel contains no prohibited, illegal, cash, or hazardous items, and I will leave it unsealed for quick inspection at pickup.'
            : 'I confirm this parcel contains no prohibited or illegal items under Ghanaian law, and the courier may inspect exterior packaging at pickup.'}
        </span>
      </label>

      {error && (
        <p id={errorId} role="alert" className="mt-2 text-[11px] font-semibold text-[var(--danger)]">
          {error}
        </p>
      )}
    </div>
  );
}
