import { Link } from 'react-router-dom';
import { NoticeCallout, PolicyLayout, PolicySection } from '../components/PolicyLayout';

const TRUST_PILLARS = [
  {
    title: 'Escrow & Ledger Integrity',
    description:
      'Delivery fees held in escrow are tracked in a double-entry ledger using exact integer minor currency units (pesewas) and released only upon OTP-verified handoff.',
  },
  {
    title: '4-Digit OTP Handoff',
    description:
      'Recipients confirm delivery using a one-time 4-digit handoff code with brute-force protection before an escrow order is marked completed.',
  },
  {
    title: 'Geofenced Arrivals',
    description:
      'Pickup and dropoff arrivals are verified against campus and city coordinates using PostGIS spatial indexing and arrival radius checks.',
  },
  {
    title: 'Courier KYC Review',
    description:
      'Prospective couriers submit identification details and a selfie for manual operations review before receiving approval to accept deliveries.',
  },
];

export function TrustCenterPage() {
  return (
    <PolicyLayout
      title="Trust Center"
      seoTitle="Trust Center — Security, Data Protection & Safety"
      description="Learn how DIGIYAC protects deliveries, accounts, personal data, and escrow payments in Takoradi, Ghana."
      path="/trust-center"
      eyebrow="Trust & Safety"
      summary="DIGIYAC is built around transparency, verified handoffs, and responsible handling of customer data. Below is an honest summary of the safeguards currently implemented on the platform."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {TRUST_PILLARS.map((pillar) => (
          <div
            key={pillar.title}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
          >
            <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
              {pillar.title}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
              {pillar.description}
            </p>
          </div>
        ))}
      </div>

      <PolicySection id="security" title="Platform Security Practices">
        <p>
          DIGIYAC uses stateless JSON Web Token (JWT) authentication with role-based access control
          (`USER`, `RUNNER`, `ADMIN`, `SUPER_ADMIN`) to separate customer, courier, and operations
          permissions. Passwords are stored as cryptographic hashes rather than plain text.
        </p>
        <p>
          All state-changing delivery actions are validated on the server through an order state
          machine with optimistic concurrency control to prevent duplicate or conflicting updates.
        </p>
      </PolicySection>

      <PolicySection id="data-protection" title="Customer Data Protection">
        <p>
          Personal information—such as your name, WhatsApp phone number, email address, and pickup or
          dropoff coordinates—is collected strictly to fulfill deliveries, support route tracking, and
          resolve disputes.
        </p>
        <p>
          DIGIYAC does not sell, rent, or trade personal data to advertisers or data brokers. Our
          data-handling principles are aligned with Ghana&apos;s Data Protection Act, 2012 (Act 843).
          See our{' '}
          <Link to="/privacy-policy" className="font-semibold text-[var(--brand-ink)] underline underline-offset-4">
            Privacy Policy
          </Link>{' '}
          for full details.
        </p>
      </PolicySection>

      <PolicySection id="payment-security" title="Payment Security & Escrow">
        <p>
          Delivery fees are recorded in Ghana Cedis (GHS) as integer minor units (pesewas) inside a
          balanced double-entry ledger (`SUM(debits) == SUM(credits)`). This avoids floating-point
          rounding errors and preserves an auditable record of every credit, debit, and commission
          split.
        </p>
        <p>
          For full details on supported payment flows and third-party gateway status, visit our{' '}
          <Link to="/payment-policy" className="font-semibold text-[var(--brand-ink)] underline underline-offset-4">
            Payment Information page
          </Link>
          .
        </p>
      </PolicySection>

      <PolicySection id="fraud-prevention" title="Fraud Prevention & Account Protection">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Keep your account password confidential and sign out on shared devices.</li>
          <li>Never share your 4-digit delivery OTP before physically receiving your package.</li>
          <li>Courier applicants undergo manual KYC review before being allowed to accept orders.</li>
          <li>Repeated missed handoffs, tampering, or suspicious activity may result in suspension.</li>
        </ul>
      </PolicySection>

      <PolicySection id="dispute-resolution" title="Support & Dispute Resolution">
        <p>
          If a delivery is delayed, damaged, or disputed during handoff, contact support with your
          tracking code (`DGY-...`) so our operations team can inspect order timestamps, route logs,
          and status history.
        </p>
        <p>
          You can submit a concern anytime through our{' '}
          <Link to="/report-issue" className="font-semibold text-[var(--brand-ink)] underline underline-offset-4">
            Report an Issue
          </Link>{' '}
          page or email{' '}
          <a href="mailto:support@digiyac.com" className="font-semibold text-[var(--brand-ink)] underline underline-offset-4">
            support@digiyac.com
          </a>
          .
        </p>
      </PolicySection>

      <PolicySection id="business-identity" title="Business Identity & Contact Information">
        <p>
          DIGIYAC operates local peer-to-peer package delivery in Takoradi, Ghana.
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>General &amp; order support: support@digiyac.com</li>
          <li>Privacy &amp; data requests: privacy@digiyac.com</li>
          <li>Operating city: Takoradi, Western Region, Ghana</li>
        </ul>
        <NoticeCallout title="Items pending business confirmation" tone="warn">
          Registered legal entity name, Ghana Business Registration / TIN number, physical street
          address, and official customer-care phone line are pending final owner confirmation before
          public launch.
        </NoticeCallout>
      </PolicySection>
    </PolicyLayout>
  );
}
