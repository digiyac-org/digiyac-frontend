import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Seo } from './Seo';

export interface RelatedLink {
  to: string;
  label: string;
}

interface PolicyLayoutProps {
  title: string;
  seoTitle?: string;
  description: string;
  path: string;
  eyebrow: string;
  updated?: string;
  summary: string;
  schema?: Record<string, unknown>;
  relatedLinks?: RelatedLink[];
  children: ReactNode;
}

const DEFAULT_RELATED: RelatedLink[] = [
  { to: '/trust-center', label: 'Trust Center' },
  { to: '/payment-policy', label: 'Payment Information' },
  { to: '/identity-verification', label: 'Identity Verification (NIA)' },
  { to: '/privacy-policy', label: 'Privacy Policy' },
  { to: '/terms', label: 'Terms & Conditions' },
  { to: '/refund-policy', label: 'Refund Policy' },
  { to: '/cookie-policy', label: 'Cookie Policy' },
];

export function PolicyLayout({
  title,
  seoTitle,
  description,
  path,
  eyebrow,
  updated = 'Updated December 2026',
  summary,
  schema,
  relatedLinks = DEFAULT_RELATED,
  children,
}: PolicyLayoutProps) {
  return (
    <>
      <Seo
        title={seoTitle ?? title}
        description={description}
        path={path}
        schema={schema}
      />

      <article className="dash-enter mx-auto w-full max-w-5xl space-y-8">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
          <Link to="/" className="hover:text-[var(--brand-ink)]">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-[var(--ink)]">{title}</span>
        </nav>

        <header className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
          <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--brand-tint)] px-3 py-1 text-[11px] font-extrabold tracking-wider text-[var(--brand-ink)] uppercase">
            {eyebrow}
          </span>
          <h1 className="font-display mt-4 text-3xl font-extrabold tracking-tight text-[var(--ink)] sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
            {summary}
          </p>
          <p className="mt-4 text-xs font-medium text-[var(--ink-muted)]">{updated}</p>
        </header>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">{children}</div>

          <aside className="space-y-5 lg:col-span-4">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 lg:sticky lg:top-24">
              <h2 className="text-xs font-extrabold tracking-wider text-[var(--ink)] uppercase">
                Related Pages
              </h2>
              <ul className="mt-3 space-y-1.5">
                {relatedLinks.map((item) => {
                  const isActive = item.to === path;
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        className={`block rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                          isActive
                            ? 'bg-[var(--brand-tint)] text-[var(--brand-ink)]'
                            : 'text-[var(--ink-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-5 border-t border-[var(--border)] pt-4">
                <h3 className="text-xs font-bold text-[var(--ink)]">Need help?</h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                  Questions about safety, payments, or your account?
                </p>
                <div className="mt-3 flex flex-col gap-2">
                  <Link
                    to="/contact"
                    className="pressable inline-flex min-h-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-bold text-[var(--ink)] hover:bg-[var(--surface-2)]"
                  >
                    Contact Support
                  </Link>
                  <Link
                    to="/report-issue"
                    className="pressable inline-flex min-h-9 items-center justify-center rounded-xl bg-[var(--brand)] px-3 text-xs font-bold text-white hover:bg-[var(--brand-hover)]"
                  >
                    Report an Issue
                  </Link>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </article>
    </>
  );
}

export function PolicySection({
  id,
  title,
  children,
}: {
  id?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5 sm:p-6"
    >
      <h2 className="font-display text-lg font-extrabold tracking-tight text-[var(--ink)] sm:text-xl">
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-[var(--ink-muted)]">
        {children}
      </div>
    </section>
  );
}

export function NoticeCallout({
  title,
  children,
  tone = 'info',
}: {
  title: string;
  children: ReactNode;
  tone?: 'info' | 'warn';
}) {
  const styles =
    tone === 'warn'
      ? 'border-[var(--warn)]/40 bg-[var(--warn-tint)] text-[var(--ink)]'
      : 'border-[var(--brand)]/35 bg-[var(--brand-tint)] text-[var(--ink)]';
  return (
    <div className={`rounded-2xl border p-4 sm:p-5 ${styles}`}>
      <h3 className="text-xs font-extrabold tracking-wide uppercase">{title}</h3>
      <div className="mt-1.5 text-xs leading-relaxed text-[var(--ink-muted)]">{children}</div>
    </div>
  );
}
