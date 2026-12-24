import { Link } from 'react-router-dom';
import { NoticeCallout, PolicyLayout, PolicySection } from '../components/PolicyLayout';

export function PaymentPolicyPage() {
  return (
    <PolicyLayout
      title="Payment Information"
      seoTitle="Payment Information & Paystack Disclosures"
      description="How delivery fees, escrow protection, pay-on-delivery, and planned Paystack payment processing work on DIGIYAC in Ghana."
      path="/payment-policy"
      eyebrow="Payments & Settlement"
      summary="DIGIYAC quotes and accounts for all delivery fees in Ghana Cedis (GHS). This page explains our currently implemented settlement modes and the planned role of Paystack as a third-party payment processor."
    >
      <NoticeCallout title="Integration status disclosure" tone="warn">
        The current DIGIYAC backend implements escrow and pay-on-delivery accounting using an
        internal double-entry ledger. Automated live Paystack and Flutterwave gateway adapters are
        planned for production rollout and are <strong>not yet active</strong> in this build.
        DIGIYAC does not claim direct certification, endorsement, or approval by Paystack.
      </NoticeCallout>

      <PolicySection id="settlement-modes" title="Supported Settlement Modes">
        <p>
          DIGIYAC supports two settlement modes in the delivery engine:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Escrow Protected (`ESCROW`):</strong> The quoted delivery fee is held in the
            platform&apos;s escrow liability account (`SYSTEM_ESCROW_LIABILITY`) until the recipient
            provides their 4-digit delivery OTP, at which point it is atomically split between the
            courier and platform commission.
          </li>
          <li>
            <strong>Pay on Delivery (`PAY_ON_DELIVERY`):</strong> The sender or recipient settles
            the quoted GHS fee directly at pickup or dropoff as agreed in the order. The platform
            commission is accounted for against the courier&apos;s in-app wallet ledger.
          </li>
        </ul>
      </PolicySection>

      <PolicySection id="paystack-role" title="Role of Paystack (Planned Payment Processor)">
        <p>
          When online checkout is enabled, Paystack will act strictly as an independent third-party
          payment processor handling electronic collection of delivery fees (such as cards or mobile
          money channels supported by Paystack for Ghana merchants).
        </p>
        <p>
          DIGIYAC does not store raw debit/credit card numbers, CVVs, or mobile money PINs on its
          servers. Payment confirmation will be verified server-side via signed webhooks before
          crediting any escrow balance.
        </p>
      </PolicySection>

      <PolicySection id="security" title="Transaction Accuracy & Security">
        <p>
          Every monetary value on DIGIYAC is stored as an integer in minor currency units (pesewas)
          and calculated using exact decimal rounding (`HALF_UP`) inside a balanced double-entry
          ledger (`SUM(debits) == SUM(credits)`).
        </p>
        <p>
          You will always see the quoted GHS fee before confirming a delivery order.
        </p>
      </PolicySection>

      <PolicySection id="refunds" title="Refunds, Cancellations & Disputes">
        <p>
          Escrow-funded orders cancelled before courier pickup are eligible for a full refund of the
          held delivery fee. If you experience a billing issue or failed transaction, please contact{' '}
          <a href="mailto:support@digiyac.com" className="font-semibold text-[var(--brand-ink)] underline underline-offset-4">
            support@digiyac.com
          </a>{' '}
          with your tracking code (`DGY-...`).
        </p>
        <p>
          Review full details in our{' '}
          <Link to="/refund-policy" className="font-semibold text-[var(--brand-ink)] underline underline-offset-4">
            Refund Policy
          </Link>{' '}
          and{' '}
          <Link to="/terms" className="font-semibold text-[var(--brand-ink)] underline underline-offset-4">
            Terms and Conditions
          </Link>
          .
        </p>
      </PolicySection>

      <NoticeCallout title="Items pending business confirmation" tone="warn">
        Exact Paystack live payment channels enabled for the merchant account, processing fee
        absorption policy, and standard bank/MoMo refund settlement timelines must be confirmed
        before live payments are turned on.
      </NoticeCallout>
    </PolicyLayout>
  );
}

export function IdentityVerificationPage() {
  return (
    <PolicyLayout
      title="Identity Verification Information"
      seoTitle="Identity Verification & Ghana NIA Notice"
      description="How DIGIYAC handles courier KYC and Ghana Card identity verification inquiries in accordance with Act 843."
      path="/identity-verification"
      eyebrow="KYC & Privacy"
      summary="DIGIYAC collects limited identification information from courier applicants to promote safe, accountable package delivery. This page explains our current process and Ghana NIA compliance posture."
    >
      <NoticeCallout title="Important NIA & government endorsement notice" tone="warn">
        DIGIYAC is an independent private platform. We do <strong>not</strong> claim official live
        integration with, authorization from, or endorsement by the Ghana National Identification
        Authority (NIA) or any government agency. Courier KYC submissions are currently reviewed
        manually by authorized DIGIYAC operations staff.
      </NoticeCallout>

      <PolicySection id="why-verify" title="Why Identity Verification Is Needed">
        <p>
          Because couriers physically handle customer packages and meet senders and recipients at
          homes, workplaces, and campuses, verifying courier identity helps reduce fraud, improve
          accountability, and protect everyone using DIGIYAC.
        </p>
        <p>
          Regular senders and recipients do not need to submit a National ID to send or track a
          package.
        </p>
      </PolicySection>

      <PolicySection id="what-we-collect" title="How Information Is Collected & Processed">
        <p>
          During courier onboarding (`Become a courier`), applicants may be asked to submit:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Full name, contact phone number, and email address.</li>
          <li>Identification reference details (such as a Ghana Card / National ID or approved ID).</li>
          <li>Supporting ID photo and selfie for manual matching by operations reviewers.</li>
          <li>Preferred transport mode (foot, bicycle, motorbike, car).</li>
        </ul>
        <p>
          Access to submitted KYC records is restricted to authorized operations personnel reviewing
          applications inside the DIGIYAC Admin console.
        </p>
      </PolicySection>

      <PolicySection id="consent-privacy" title="Consent, Privacy & Data Protection">
        <p>
          Identity information is collected only when you voluntarily apply to become a courier and
          agree to DIGIYAC&apos;s{' '}
          <Link to="/privacy-policy" className="font-semibold text-[var(--brand-ink)] underline underline-offset-4">
            Privacy Policy
          </Link>{' '}
          and{' '}
          <Link to="/terms" className="font-semibold text-[var(--brand-ink)] underline underline-offset-4">
            Terms and Conditions
          </Link>
          .
        </p>
        <p>
          We process personal data in alignment with Ghana&apos;s Data Protection Act, 2012 (Act 843)
          principles of lawfulness, purpose limitation, and data minimization. We do not sell or
          share your ID documents with advertisers or unrelated third parties.
        </p>
      </PolicySection>

      <PolicySection id="retention-rights" title="Retention & Your Rights">
        <p>
          KYC records are retained only as long as necessary to verify active courier accounts,
          resolve delivery disputes, prevent re-registration after bans, or comply with applicable
          Ghanaian legal requirements.
        </p>
        <p>
          Under Act 843, you may request access to, correction of, or deletion of your personal data
          (subject to legal retention obligations and settlement of any open orders) by emailing{' '}
          <a href="mailto:privacy@digiyac.com" className="font-semibold text-[var(--brand-ink)] underline underline-offset-4">
            privacy@digiyac.com
          </a>
          .
        </p>
      </PolicySection>

      <NoticeCallout title="Items pending legal confirmation" tone="warn">
        Exact KYC document retention periods (in months/years), automated third-party verification
        vendors (if any are added later), and formal Ghana Data Protection Commission registration
        details require confirmation by DIGIYAC legal/operations leads.
      </NoticeCallout>
    </PolicyLayout>
  );
}
