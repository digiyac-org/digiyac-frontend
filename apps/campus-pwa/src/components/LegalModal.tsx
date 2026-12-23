import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

export type LegalDoc = 'terms' | 'privacy' | null;

interface LegalModalProps {
  doc: LegalDoc;
  onClose: () => void;
}

interface LegalSection {
  heading: string;
  body: string;
}

interface LegalContent {
  title: string;
  updated: string;
  summary: string;
  sections: LegalSection[];
}

const LEGAL_CONTENT: Record<Exclude<LegalDoc, null>, LegalContent> = {
  terms: {
    title: 'DIGIYAC Terms of Service',
    updated: 'Updated December 2026',
    summary:
      'These terms govern peer-to-peer package delivery arranged through DIGIYAC across Takoradi and other cities in Ghana.',
    sections: [
      {
        heading: '1. Peer-to-peer delivery service',
        body: 'DIGIYAC connects senders and recipients with independent verified couriers for same-day local parcel delivery across Takoradi and Ghana. All delivery fees are quoted and settled in Ghana Cedis (GHS) before you confirm a booking.',
      },
      {
        heading: '2. Escrow OTP handoff and pay-on-delivery',
        body: 'When paying through escrow, your delivery fee is held safely and released to the courier only after the recipient shares the one-time handoff code (OTP) at dropoff. When choosing pay-on-delivery, the sender or recipient agrees to settle the quoted GHS fee directly at pickup or dropoff as selected in the order. Keep your OTP private until the package is physically received.',
      },
      {
        heading: '3. Prohibited and illegal items',
        body: 'You may not send illegal substances, weapons, explosives, flammable or hazardous materials, stolen property, counterfeit currency, live animals, or any item restricted under Ghanaian law. Couriers may inspect exterior packaging and refuse any parcel that appears unsafe, unsealed, or unlawful.',
      },
      {
        heading: '4. Verified courier KYC and trust-tier conduct',
        body: 'Couriers must complete identity verification (KYC), follow road-safety laws, treat every parcel with reasonable care, and maintain accurate status updates. Trust tiers reflect completed deliveries, punctuality, and ratings. Fraud, harassment, tampering, or repeated missed handoffs may lead to suspension or permanent removal.',
      },
      {
        heading: '5. Cancellations and dispute resolution',
        body: 'Orders cancelled before courier pickup are refunded in full when paid via escrow. If a parcel is delayed, damaged, or disputed during handoff, submit a report through your order page or DIGIYAC support with your tracking code within 24 hours. Our operations team reviews route logs, OTP timestamps, and communication records to issue a fair resolution.',
      },
    ],
  },
  privacy: {
    title: 'DIGIYAC Privacy Policy',
    updated: 'Updated December 2026',
    summary:
      'This policy explains how DIGIYAC collects, uses, and protects your personal information in accordance with Ghana\'s Data Protection Act, 2012 (Act 843).',
    sections: [
      {
        heading: '1. Information we collect',
        body: 'We collect the details needed to run your deliveries and protect everyone on the platform: your full name, WhatsApp phone number, email address, and pickup or dropoff coordinates and landmarks. For courier applicants, we also collect National ID (Ghana Card) verification details, transport mode, and KYC review status.',
      },
      {
        heading: '2. How we use your data',
        body: 'Your information is used strictly for parcel fulfillment, live route tracking, OTP handoff verification, payment reconciliation, safety checks, and support messages related to your orders. If you opt in to delivery tips and route updates, you can unsubscribe at any time without affecting your account.',
      },
      {
        heading: '3. Legal basis and no third-party data resale',
        body: 'DIGIYAC processes personal data lawfully, fairly, and minimally under Ghana\'s Data Protection Act (Act 843). We never sell, rent, or trade your personal data to third-party advertisers or data brokers. We share only what is necessary to complete an active order (such as sender or recipient contact details with your assigned courier) or when required by Ghanaian law.',
      },
      {
        heading: '4. Security and retention',
        body: 'Access to account records and courier KYC documents is restricted to authorized operations personnel and protected with encrypted transport. We keep order and verification records only as long as needed to support active deliveries, resolve disputes, meet tax or legal duties, and prevent fraud.',
      },
      {
        heading: '5. Your rights and account deletion',
        body: 'Under Act 843, you may request access to, correction of, or deletion of your personal data at any time. To request account deletion, email privacy@digiyac.com from your registered email address or send a message through DIGIYAC support with your registered WhatsApp phone number. We verify ownership and process eligible requests after any active orders or open disputes are settled.',
      },
    ],
  },
};

export function LegalModal({ doc, onClose }: LegalModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!doc) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 0);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [doc]);

  if (!doc) return null;

  const content = LEGAL_CONTENT[doc];
  const titleId = `legal-modal-title-${doc}`;

  return createPortal(
    <div
      className="legal-modal__backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={onClose}
    >
      <div className="legal-modal sheet-enter" onClick={(e) => e.stopPropagation()}>
        <div className="legal-modal__header">
          <div>
            <h2 id={titleId} className="legal-modal__title font-display">
              {content.title}
            </h2>
            <p className="legal-modal__meta">{content.updated}</p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label={`Close ${content.title}`}
            className="legal-modal__icon-close pressable"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M4 4L12 12M12 4L4 12"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <div className="legal-modal__body">
          <p className="legal-modal__summary">{content.summary}</p>
          <div className="legal-modal__sections">
            {content.sections.map((section) => (
              <section key={section.heading} className="legal-modal__section">
                <h3 className="legal-modal__section-title">{section.heading}</h3>
                <p className="legal-modal__section-text">{section.body}</p>
              </section>
            ))}
          </div>
        </div>

        <div className="legal-modal__footer">
          <button type="button" onClick={onClose} className="legal-modal__close-btn pressable">
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
