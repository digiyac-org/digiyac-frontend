import { Link } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';

const FOOTER_COLUMNS = [
  {
    heading: 'Company',
    links: [
      { to: '/about', label: 'About Us' },
      { to: '/services', label: 'Our Services' },
      { to: '/contact', label: 'Contact Us' },
      { to: '/runner', label: 'Become a Courier' },
    ],
  },
  {
    heading: 'Customer Support',
    links: [
      { to: '/help', label: 'Help Center' },
      { to: '/faqs', label: 'FAQs' },
      { to: '/contact', label: 'Customer Support' },
      { to: '/report-issue', label: 'Report an Issue' },
    ],
  },
  {
    heading: 'Legal & Policies',
    links: [
      { to: '/privacy-policy', label: 'Privacy Policy' },
      { to: '/terms', label: 'Terms and Conditions' },
      { to: '/refund-policy', label: 'Refund Policy' },
      { to: '/cookie-policy', label: 'Cookie Policy' },
    ],
  },
  {
    heading: 'Trust & Compliance',
    links: [
      { to: '/trust-center', label: 'Trust Center' },
      { to: '/trust-center#security', label: 'Security Information' },
      { to: '/payment-policy', label: 'Payment Information' },
      { to: '/identity-verification', label: 'Identity Verification' },
    ],
  },
];

const SOCIAL_LINKS = [
  {
    name: 'WhatsApp',
    href: 'https://wa.me/233200000001',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z" />
      </svg>
    ),
  },
  {
    name: 'Instagram',
    href: 'https://instagram.com/digiyac',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37Z" />
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
      </svg>
    ),
  },
  {
    name: 'X',
    href: 'https://x.com/digiyac',
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117Z" />
      </svg>
    ),
  },
  {
    name: 'LinkedIn',
    href: 'https://linkedin.com/company/digiyac',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6Z" />
        <rect width="4" height="12" x="2" y="9" />
        <circle cx="4" cy="4" r="2" />
      </svg>
    ),
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--border)] bg-[var(--surface)] pt-12 pb-24 text-[var(--ink)] md:pt-14 md:pb-8">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-8">
          {/* Brand column */}
          <div className="lg:col-span-4">
            <Link to="/" aria-label="DIGIYAC home" className="inline-flex">
              <BrandLogo />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-[var(--ink-muted)]">
              Fast, peer-to-peer local package delivery in Takoradi, Ghana with verified couriers,
              live route tracking, escrow-protected fees, and 4-digit OTP handoffs.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1 text-[11px] font-semibold text-[var(--ink-muted)]">
              <span className="h-2 w-2 rounded-full bg-[var(--ok)]" aria-hidden="true" />
              <span>Takoradi, Ghana · Currency: GHS (₵)</span>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2.5" aria-label="Social media links">
              {SOCIAL_LINKS.map((item) => (
                <a
                  key={item.name}
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`DIGIYAC on ${item.name}`}
                  title={item.name}
                  className="pressable inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] transition-colors hover:border-[var(--brand)] hover:bg-[var(--brand-tint)] hover:text-[var(--brand-ink)]"
                >
                  {item.icon}
                </a>
              ))}
            </div>
          </div>

          {/* 4 Navigation Columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:col-span-8">
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.heading}>
                <h2 className="text-xs font-extrabold tracking-wider text-[var(--ink)] uppercase">
                  {col.heading}
                </h2>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((link) => (
                    <li key={`${col.heading}-${link.label}`}>
                      <Link
                        to={link.to}
                        className="text-sm text-[var(--ink-muted)] transition-colors hover:text-[var(--brand-ink)]"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-10 flex flex-col gap-3 border-t border-[var(--border)] pt-6 text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} DIGIYAC. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <a href="mailto:support@digiyac.com" className="hover:text-[var(--ink)]">
              support@digiyac.com
            </a>
            <a href="mailto:privacy@digiyac.com" className="hover:text-[var(--ink)]">
              privacy@digiyac.com
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
