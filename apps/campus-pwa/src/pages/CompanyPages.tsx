import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { NoticeCallout, PolicyLayout, PolicySection } from '../components/PolicyLayout';

const COMPANY_RELATED = [
  { to: '/about', label: 'About Us' },
  { to: '/services', label: 'Our Services' },
  { to: '/contact', label: 'Contact Us' },
  { to: '/help', label: 'Help Center' },
  { to: '/faqs', label: 'FAQs' },
  { to: '/report-issue', label: 'Report an Issue' },
  { to: '/trust-center', label: 'Trust Center' },
];

export function AboutPage() {
  return (
    <PolicyLayout
      title="About Us"
      seoTitle="About DIGIYAC — Local Package Delivery in Ghana"
      description="Learn about DIGIYAC's mission to make local peer-to-peer package delivery fast, safe, and transparent in Takoradi, Ghana."
      path="/about"
      eyebrow="Company"
      relatedLinks={COMPANY_RELATED}
      summary="DIGIYAC is a peer-to-peer local package delivery platform connecting senders, recipients, and verified couriers in Takoradi, Ghana."
    >
      <PolicySection title="Our Mission">
        <p>
          Whether you are sending documents, keys, food, or everyday parcels across town, DIGIYAC
          makes local delivery straightforward, trackable, and accountable—without guessing where
          your courier is or whether your package arrived safely.
        </p>
      </PolicySection>

      <PolicySection title="Built for Trust & Transparency">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Transparent quotes in Ghana Cedis (GHS) before you confirm.</li>
          <li>4-digit OTP handoff protection for escrow orders.</li>
          <li>Geofenced pickup and dropoff tracking with live route visibility.</li>
          <li>Manual KYC vetting for courier applicants before approval.</li>
        </ul>
      </PolicySection>

      <PolicySection title="Join the Network">
        <p>
          Want to earn money delivering packages in your neighborhood or campus?{' '}
          <Link to="/runner" className="font-semibold text-[var(--brand-ink)] underline underline-offset-4">
            Apply to become a courier
          </Link>{' '}
          and complete your quick onboarding profile.
        </p>
      </PolicySection>
    </PolicyLayout>
  );
}

export function ServicesPage() {
  return (
    <PolicyLayout
      title="Our Services"
      seoTitle="Delivery Services — Same-Day Local Parcels"
      description="Explore DIGIYAC delivery services: peer-to-peer parcels, live tracking, escrow protection, and courier earning opportunities."
      path="/services"
      eyebrow="Platform"
      relatedLinks={COMPANY_RELATED}
      summary="Flexible, reliable delivery tools built for individuals, students, small businesses, and independent couriers in Ghana."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {[
          {
            title: 'Local Package Delivery',
            body: 'Send keys, notes, electronics accessories, food, and parcels across Takoradi with upfront GHS pricing.',
          },
          {
            title: 'Live Tracking & Shareable Links',
            body: 'Share a public tracking code (`DGY-...`) so recipients can follow delivery progress from pickup to handoff.',
          },
          {
            title: 'Escrow & Pay-on-Delivery',
            body: 'Choose escrow-protected OTP handoffs or direct pay-on-delivery settlement to fit every transaction.',
          },
          {
            title: 'Courier Dispatch Network',
            body: 'Approved couriers accept nearby delivery jobs on foot, bicycle, motorbike, or car and track earnings in real time.',
          },
        ].map((item) => (
          <div
            key={item.title}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
          >
            <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
              {item.title}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">{item.body}</p>
          </div>
        ))}
      </div>

      <PolicySection title="Ready to send a package?">
        <p>
          Start a booking in seconds—no complicated paperwork required.
        </p>
        <div className="pt-2">
          <Link
            to="/send"
            className="pressable inline-flex min-h-10 items-center rounded-full bg-[var(--brand)] px-5 text-xs font-bold text-white hover:bg-[var(--brand-hover)]"
          >
            Send a package
          </Link>
        </div>
      </PolicySection>
    </PolicyLayout>
  );
}

export function ContactPage() {
  return (
    <PolicyLayout
      title="Contact Us"
      seoTitle="Contact DIGIYAC Support"
      description="Reach DIGIYAC customer support, privacy inquiries, and operations in Takoradi, Ghana."
      path="/contact"
      eyebrow="Support"
      relatedLinks={COMPANY_RELATED}
      summary="Have a question about an active order, courier onboarding, or privacy request? Here is how to reach our team."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
            Customer Support
          </h2>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">
            For order updates, delivery issues, or general questions:
          </p>
          <a
            href="mailto:support@digiyac.com"
            className="mt-2 inline-block text-sm font-bold text-[var(--brand-ink)] hover:underline"
          >
            support@digiyac.com
          </a>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
            Privacy &amp; Data Requests
          </h2>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">
            For Act 843 access, correction, or account deletion requests:
          </p>
          <a
            href="mailto:privacy@digiyac.com"
            className="mt-2 inline-block text-sm font-bold text-[var(--brand-ink)] hover:underline"
          >
            privacy@digiyac.com
          </a>
        </div>
      </div>

      <PolicySection title="Operating Area">
        <p>
          Primary operating city: <strong>Takoradi, Western Region, Ghana</strong>.
        </p>
        <p>
          When writing about a specific delivery, please include your tracking code (`DGY-...`) so
          we can locate your order quickly.
        </p>
      </PolicySection>

      <NoticeCallout title="Details pending confirmation" tone="warn">
        Official customer-care phone/WhatsApp number, physical office street address, and guaranteed
        support response SLA should be confirmed before public launch.
      </NoticeCallout>
    </PolicyLayout>
  );
}

export function HelpCenterPage() {
  return (
    <PolicyLayout
      title="Help Center"
      seoTitle="Help Center — Guides & Support"
      description="Quick guides for sending packages, tracking deliveries, OTP handoffs, and becoming a DIGIYAC courier."
      path="/help"
      eyebrow="Customer Support"
      relatedLinks={COMPANY_RELATED}
      summary="Find quick answers and step-by-step guidance for sending, tracking, and delivering packages with DIGIYAC."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {[
          {
            title: 'Sending a Package',
            text: 'Pin pickup and dropoff landmarks, review your GHS quote, and confirm your booking.',
            to: '/send',
            cta: 'Go to Send',
          },
          {
            title: 'Tracking & OTP Handoff',
            text: 'Share your tracking link with the recipient and keep the 4-digit OTP private until handoff.',
            to: '/orders',
            cta: 'View Activity',
          },
          {
            title: 'Courier Onboarding',
            text: 'Submit your transport mode and ID verification documents for manual review.',
            to: '/runner',
            cta: 'Courier Hub',
          },
          {
            title: 'Safety & Trust',
            text: 'Read how we protect accounts, delivery fees, and personal data.',
            to: '/trust-center',
            cta: 'Open Trust Center',
          },
        ].map((card) => (
          <div
            key={card.title}
            className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
          >
            <div>
              <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
                {card.title}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">{card.text}</p>
            </div>
            <Link
              to={card.to}
              className="mt-4 inline-flex text-xs font-bold text-[var(--brand-ink)] hover:underline"
            >
              {card.cta} →
            </Link>
          </div>
        ))}
      </div>
    </PolicyLayout>
  );
}

const FAQ_ITEMS = [
  {
    q: 'How does the 4-digit delivery OTP work?',
    a: 'Every order gets a private 4-digit handoff code for the recipient. For escrow orders, the courier enters this code at dropoff to confirm delivery and release the held delivery fee.',
  },
  {
    q: 'Do I need an account to send a one-off package?',
    a: 'No. You can use the quick guest checkout option with your name and WhatsApp phone number, or create a full account to manage history and apply as a courier.',
  },
  {
    q: 'How are delivery fees paid?',
    a: 'Delivery fees are quoted in Ghana Cedis (GHS) and currently support escrow-protected handoff and pay-on-delivery modes. Online Paystack checkout is planned for production rollout.',
  },
  {
    q: 'How do I become a verified DIGIYAC courier?',
    a: 'Sign up as a courier, then visit the Courier Hub to submit your transport mode and identity verification details for manual review by operations.',
  },
  {
    q: 'Can I cancel a delivery?',
    a: 'Yes. Orders cancelled before courier pickup are eligible for a full refund when funded through escrow. Contact support with your tracking code if you need help.',
  },
];

export function FaqsPage() {
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_ITEMS.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };

  return (
    <PolicyLayout
      title="Frequently Asked Questions"
      seoTitle="FAQs — Common Delivery & Courier Questions"
      description="Answers to common questions about DIGIYAC deliveries, OTP handoffs, payments, cancellations, and courier KYC."
      path="/faqs"
      eyebrow="Customer Support"
      relatedLinks={COMPANY_RELATED}
      schema={faqSchema}
      summary="Straightforward answers to the questions senders, recipients, and couriers ask most often."
    >
      <div className="space-y-4">
        {FAQ_ITEMS.map((item) => (
          <details
            key={item.q}
            className="group rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5 open:bg-[var(--surface)]"
          >
            <summary className="cursor-pointer list-none font-display text-sm font-extrabold text-[var(--ink)] sm:text-base">
              <div className="flex items-center justify-between gap-4">
                <span>{item.q}</span>
                <span className="text-[var(--brand-ink)] transition-transform group-open:rotate-45">
                  +
                </span>
              </div>
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-[var(--ink-muted)]">{item.a}</p>
          </details>
        ))}
      </div>
    </PolicyLayout>
  );
}

export function ReportIssuePage() {
  const [trackingCode, setTrackingCode] = useState('');
  const [topic, setTopic] = useState('Delivery delay or handoff issue');
  const [details, setDetails] = useState('');
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const subject = encodeURIComponent(`[DIGIYAC Issue] ${topic}${trackingCode ? ` (${trackingCode})` : ''}`);
    const body = encodeURIComponent(
      `Topic: ${topic}\nTracking code: ${trackingCode || 'N/A'}\n\nDetails:\n${details}`,
    );
    window.location.href = `mailto:support@digiyac.com?subject=${subject}&body=${body}`;
    setSubmitted(true);
  }

  return (
    <PolicyLayout
      title="Report an Issue"
      seoTitle="Report a Delivery or Safety Issue"
      description="Report a delayed parcel, payment dispute, suspicious activity, or security concern to the DIGIYAC operations team."
      path="/report-issue"
      eyebrow="Safety & Support"
      relatedLinks={COMPANY_RELATED}
      summary="Use this form to prepare an email report directly to DIGIYAC support with your tracking code and issue details."
    >
      <PolicySection title="Submit a Report">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="issue-topic" className="mb-1.5 block text-xs font-bold text-[var(--ink)]">
              Issue type
            </label>
            <select
              id="issue-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-[var(--ink)] outline-none focus:border-[var(--brand)]"
            >
              <option>Delivery delay or handoff issue</option>
              <option>Damaged or missing item</option>
              <option>Payment or refund question</option>
              <option>Suspicious activity or fraud concern</option>
              <option>Security or privacy vulnerability</option>
            </select>
          </div>

          <div>
            <label htmlFor="issue-code" className="mb-1.5 block text-xs font-bold text-[var(--ink)]">
              Tracking code (optional)
            </label>
            <input
              id="issue-code"
              value={trackingCode}
              onChange={(e) => setTrackingCode(e.target.value)}
              placeholder="e.g. DGY-123456"
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[var(--brand)]"
            />
          </div>

          <div>
            <label htmlFor="issue-details" className="mb-1.5 block text-xs font-bold text-[var(--ink)]">
              What happened?
            </label>
            <textarea
              id="issue-details"
              required
              rows={4}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Describe the issue clearly so our operations team can assist..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[var(--brand)]"
            />
          </div>

          <button
            type="submit"
            className="pressable inline-flex min-h-11 items-center rounded-full bg-[var(--brand)] px-6 text-sm font-bold text-white hover:bg-[var(--brand-hover)]"
          >
            Open email report
          </button>

          {submitted && (
            <p className="text-xs font-medium text-[var(--ok)]">
              Your email client has been prepared. If it didn&apos;t open automatically, email{' '}
              <a href="mailto:support@digiyac.com" className="underline">
                support@digiyac.com
              </a>
              .
            </p>
          )}
        </form>
      </PolicySection>
    </PolicyLayout>
  );
}
