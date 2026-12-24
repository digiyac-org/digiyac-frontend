import { Link } from 'react-router-dom';
import { NoticeCallout, PolicyLayout, PolicySection } from '../components/PolicyLayout';

export function PrivacyPolicyPage() {
  return (
    <PolicyLayout
      title="Privacy Policy"
      seoTitle="Privacy Policy — Data Protection (Act 843)"
      description="How DIGIYAC collects, uses, protects, and deletes personal data in accordance with Ghana's Data Protection Act, 2012 (Act 843)."
      path="/privacy-policy"
      eyebrow="Legal & Privacy"
      summary="This Privacy Policy explains how DIGIYAC collects, uses, and protects your personal information in accordance with Ghana's Data Protection Act, 2012 (Act 843)."
    >
      <PolicySection title="1. Information We Collect">
        <p>
          We collect the details needed to run your deliveries and protect everyone on the platform:
          your full name, WhatsApp phone number, email address, and pickup or dropoff coordinates
          and landmarks. For courier applicants, we also collect National ID (Ghana Card)
          verification details, transport mode, and KYC review status.
        </p>
      </PolicySection>

      <PolicySection title="2. How We Use Your Information">
        <p>
          Your information is used strictly for parcel fulfillment, live route tracking, OTP handoff
          verification, payment reconciliation, safety checks, and support messages related to your
          orders.
        </p>
      </PolicySection>

      <PolicySection title="3. Legal Basis & No Data Resale">
        <p>
          DIGIYAC processes personal data lawfully, fairly, and minimally under Ghana&apos;s Data
          Protection Act (Act 843). We never sell, rent, or trade your personal data to third-party
          advertisers or data brokers. We share only what is necessary to complete an active order
          (such as contact details with your assigned courier) or when required by Ghanaian law.
        </p>
      </PolicySection>

      <PolicySection title="4. Security & Retention">
        <p>
          Access to account records and courier KYC documents is restricted to authorized operations
          personnel and protected with encrypted transport. Passwords are stored as cryptographic
          hashes. We retain records only as long as needed to support active deliveries, resolve
          disputes, meet legal obligations, and prevent fraud.
        </p>
      </PolicySection>

      <PolicySection title="5. Your Rights & Account Deletion">
        <p>
          Under Act 843, you may request access to, correction of, or deletion of your personal data
          at any time. Email{' '}
          <a href="mailto:privacy@digiyac.com" className="font-semibold text-[var(--brand-ink)] underline underline-offset-4">
            privacy@digiyac.com
          </a>{' '}
          from your registered email address or contact support with your registered WhatsApp phone
          number. Requests are processed after any active orders or open disputes are settled.
        </p>
      </PolicySection>

      <NoticeCallout title="Legal confirmation notice" tone="warn">
        Formal Data Protection Officer (DPO) contact details, Data Protection Commission
        registration reference, and exact statutory retention durations are pending final legal
        review.
      </NoticeCallout>
    </PolicyLayout>
  );
}

export function TermsPage() {
  return (
    <PolicyLayout
      title="Terms and Conditions"
      seoTitle="Terms and Conditions of Service"
      description="Terms governing peer-to-peer package delivery, escrow OTP handoffs, pay-on-delivery, prohibited items, and disputes on DIGIYAC."
      path="/terms"
      eyebrow="Legal"
      summary="These terms govern peer-to-peer package delivery arranged through DIGIYAC across Takoradi and other cities in Ghana."
    >
      <PolicySection title="1. Peer-to-Peer Delivery Service">
        <p>
          DIGIYAC connects senders and recipients with independent verified couriers for same-day
          local parcel delivery across Takoradi and Ghana. All delivery fees are quoted and settled
          in Ghana Cedis (GHS) before you confirm a booking.
        </p>
      </PolicySection>

      <PolicySection title="2. Escrow OTP Handoff & Pay-on-Delivery">
        <p>
          When paying through escrow, your delivery fee is held safely and released to the courier
          only after the recipient shares the one-time 4-digit handoff code (OTP) at dropoff. When
          choosing pay-on-delivery, the sender or recipient agrees to settle the quoted GHS fee
          directly at pickup or dropoff as selected in the order. Keep your OTP private until the
          package is physically received.
        </p>
      </PolicySection>

      <PolicySection title="3. Prohibited and Illegal Items">
        <p>
          You may not send illegal substances, weapons, explosives, flammable or hazardous
          materials, stolen property, counterfeit currency, live animals, or any item restricted
          under Ghanaian law. Couriers may inspect exterior packaging and refuse any parcel that
          appears unsafe, unsealed, or unlawful.
        </p>
      </PolicySection>

      <PolicySection title="4. Courier KYC & Conduct">
        <p>
          Couriers must complete identity verification (KYC), follow road-safety laws, treat every
          parcel with reasonable care, and maintain accurate status updates. Fraud, harassment,
          tampering, or repeated missed handoffs may lead to suspension or permanent removal.
        </p>
      </PolicySection>

      <PolicySection title="5. Cancellations & Dispute Resolution">
        <p>
          Orders cancelled before courier pickup are refunded in full when paid via escrow. If a
          parcel is delayed, damaged, or disputed during handoff, submit a report through our{' '}
          <Link to="/report-issue" className="font-semibold text-[var(--brand-ink)] underline underline-offset-4">
            Report an Issue
          </Link>{' '}
          page or support with your tracking code within 24 hours.
        </p>
      </PolicySection>

      <NoticeCallout title="Legal confirmation notice" tone="warn">
        Registered company entity name, limitation of liability caps, parcel insurance coverage
        (if offered), and governing court jurisdiction should be reviewed and confirmed by Ghanaian
        legal counsel prior to commercial launch.
      </NoticeCallout>
    </PolicyLayout>
  );
}

export function RefundPolicyPage() {
  return (
    <PolicyLayout
      title="Refund Policy"
      seoTitle="Refund & Cancellation Policy"
      description="Eligibility and process for delivery cancellations, escrow refunds, and dispute reviews on DIGIYAC."
      path="/refund-policy"
      eyebrow="Legal & Billing"
      summary="This policy outlines how order cancellations and refunds are handled for escrow-protected and pay-on-delivery orders."
    >
      <PolicySection title="1. Cancellations Before Pickup">
        <p>
          Escrow-funded orders cancelled before a courier picks up the package are eligible for a
          full refund of the held delivery fee back to the original funding source or account
          balance.
        </p>
      </PolicySection>

      <PolicySection title="2. Orders After Pickup or Completed Handoff">
        <p>
          Once a package has been picked up or confirmed with the recipient&apos;s 4-digit OTP,
          refunds are reviewed on a case-by-case basis following a dispute investigation of route
          logs, arrival timestamps, and communication records.
        </p>
      </PolicySection>

      <PolicySection title="3. Pay-on-Delivery Orders">
        <p>
          For pay-on-delivery orders, no prepaid escrow fee is collected by DIGIYAC. If an issue
          arises with a cash or direct payment made to a courier, submit a report with your tracking
          code so operations can review the order.
        </p>
      </PolicySection>

      <PolicySection title="4. How to Request a Refund or Review">
        <p>
          Email{' '}
          <a href="mailto:support@digiyac.com" className="font-semibold text-[var(--brand-ink)] underline underline-offset-4">
            support@digiyac.com
          </a>{' '}
          or visit{' '}
          <Link to="/report-issue" className="font-semibold text-[var(--brand-ink)] underline underline-offset-4">
            Report an Issue
          </Link>{' '}
          with your tracking code (`DGY-...`), date of order, and a brief description of what
          happened.
        </p>
      </PolicySection>

      <NoticeCallout title="Items pending business confirmation" tone="warn">
        Exact refund turnaround timeframes (e.g., business days to bank/MoMo), partial-refund rules
        for late deliveries, and any cancellation fee after courier dispatch must be confirmed before
        production launch.
      </NoticeCallout>
    </PolicyLayout>
  );
}

export function CookiePolicyPage() {
  return (
    <PolicyLayout
      title="Cookie Policy"
      seoTitle="Cookie & Local Storage Policy"
      description="How DIGIYAC uses browser local storage and essential technical cookies to keep your session and theme preferences working."
      path="/cookie-policy"
      eyebrow="Legal & Privacy"
      summary="DIGIYAC keeps browser storage minimal. This page explains what is stored in your browser when you use the platform."
    >
      <PolicySection title="1. Essential Storage We Use">
        <p>
          The current DIGIYAC web app uses browser `localStorage` strictly for essential platform
          functionality:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Authentication session:</strong> Storing your signed session token and basic
            user profile summary so you stay logged in across page refreshes.
          </li>
          <li>
            <strong>Theme preference:</strong> Remembering whether you selected light mode or dark
            mode so the interface renders comfortably on your next visit.
          </li>
        </ul>
      </PolicySection>

      <PolicySection title="2. Third-Party Map & Font Resources">
        <p>
          Map tiles (such as OpenFreeMap, Mapbox when configured, or Esri fallback) and Google Fonts
          are loaded from third-party infrastructure to display interactive maps and typography.
          Those providers may receive standard request metadata such as your IP address and user
          agent.
        </p>
      </PolicySection>

      <PolicySection title="3. Advertising & Tracking Cookies">
        <p>
          DIGIYAC does not currently run third-party advertising pixels or cross-site behavioral
          tracking cookies inside the application.
        </p>
      </PolicySection>

      <PolicySection title="4. Managing Your Browser Storage">
        <p>
          You can clear cookies and `localStorage` at any time from your browser settings. Note that
          clearing site storage will sign you out and reset your theme preference.
        </p>
      </PolicySection>
    </PolicyLayout>
  );
}
