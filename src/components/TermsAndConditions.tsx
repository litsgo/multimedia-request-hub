import type { ReactNode } from 'react';
import { PRIVACY_CONTACT_EMAIL, TERMS_EFFECTIVE_DATE, TERMS_VERSION } from '@/lib/terms';

function Section({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h4 className="font-display text-sm font-bold text-primary">
        {number}. {title}
      </h4>
      <div className="space-y-1.5 text-[13px] leading-relaxed text-foreground">{children}</div>
    </section>
  );
}

function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

// Terms and Conditions and Privacy Notice for requester accounts, written to follow the
// Data Privacy Act of 2012 (Republic Act No. 10173), its IRR, and NPC issuances.
export function TermsAndConditions() {
  return (
    <article className="space-y-4">
      <header className="space-y-1">
        <h3 className="font-display text-base font-bold text-foreground">
          Terms and Conditions and Privacy Notice
        </h3>
        <p className="text-xs text-muted-foreground">
          Multimedia Request Hub · Effective {TERMS_EFFECTIVE_DATE} · Version {TERMS_VERSION}
        </p>
        <p className="text-[13px] leading-relaxed">
          Please read these terms carefully. By creating a requester account, you agree to them and give your consent to
          the collection and processing of your personal information as described below, in accordance with the{' '}
          <strong>Data Privacy Act of 2012 (Republic Act No. 10173)</strong>, its Implementing Rules and Regulations,
          and issuances of the National Privacy Commission (NPC).
        </p>
      </header>

      <Section number={1} title="About the Multimedia Request Hub">
        <p>
          The Multimedia Request Hub (the "Hub") is an internal system used by BUGEMCO to receive, track, and deliver
          multimedia requests such as tarpaulin designs, posters, video editing, social media content, and photo
          documentation. The Hub is operated by the multimedia team, which acts as the personal information controller
          for the data processed through it.
        </p>
      </Section>

      <Section number={2} title="Who may use the Hub">
        <p>
          Requester accounts are for authorized BUGEMCO employees and personnel making requests for official purposes.
          You must register with your own accurate information, keep your password confidential, and not share your
          account. You are responsible for all activity under your account.
        </p>
      </Section>

      <Section number={3} title="Personal information we collect">
        <List
          items={[
            <>
              <strong>Account details:</strong> full name, employee ID, branch or department, position, email address,
              and password (stored only in encrypted, hashed form).
            </>,
            <>
              <strong>Request details:</strong> task type, descriptions, notes, dimensions, target dates, photo or
              documentation dates, and files or images you upload.
            </>,
            <>
              <strong>Records of use:</strong> request status history, completion records, deletion records, sign-in
              records, and your consent to these terms (date and version).
            </>,
          ]}
        />
        <p>
          We do not intentionally collect sensitive personal information (such as health, religious, or government ID
          numbers). Please do not include it in your requests or uploads.
        </p>
      </Section>

      <Section number={4} title="Why we process your information">
        <List
          items={[
            'To create and manage your requester account and verify your identity.',
            'To receive, review, prioritize, produce, and deliver your multimedia requests.',
            'To send you service emails, such as account confirmation, temporary passwords, and completed outputs.',
            'To keep records for monitoring, reporting, accountability, and audit (for example, monthly reports and the log of deleted requests).',
            'To protect the security and proper operation of the Hub.',
          ]}
        />
        <p>
          We process your information based on your consent and on the legitimate interests of BUGEMCO in handling
          internal multimedia requests (Sections 12 and 13 of the Data Privacy Act). We will not use it for unrelated
          purposes, and we will not sell it.
        </p>
      </Section>

      <Section number={5} title="Who can access your information">
        <List
          items={[
            'The multimedia team and Hub administrators, who handle requests.',
            'Authorized personnel given view-only access to monitor requests.',
            <>
              Service providers that host and run the Hub on our behalf, such as Supabase (database, sign-in, and file
              storage), Vercel (website hosting), and Google Gmail (sending service emails). Their servers may be located
              outside the Philippines; we use them only for the purposes above and require appropriate safeguards.
            </>,
            'Government authorities, only when required by law or a lawful order.',
          ]}
        />
      </Section>

      <Section number={6} title="How we protect your information">
        <p>
          We apply organizational, physical, and technical security measures, including encrypted connections (HTTPS),
          hashed passwords, access controls that limit what each account can see and do, private links for completed
          outputs that expire after 30 days, and records of deletions. Only authorized personnel may access personal
          data, and they are bound to keep it confidential.
        </p>
        <p>
          If a personal data breach occurs that is likely to put you at risk, we will notify you and the National
          Privacy Commission as required by law and NPC rules.
        </p>
      </Section>

      <Section number={7} title="How long we keep your information">
        <p>
          We keep your account and request information while your account is active and for as long as needed for the
          purposes above, including reporting and audit requirements. Deletion records are kept for accountability.
          When information is no longer needed, we delete or anonymize it securely. You may ask us to delete your
          account at any time, subject to records we are required to keep.
        </p>
      </Section>

      <Section number={8} title="Your rights as a data subject">
        <p>Under the Data Privacy Act, you have the right to:</p>
        <List
          items={[
            <><strong>Be informed</strong> about how your personal data is processed.</>,
            <><strong>Access</strong> your personal data and obtain a copy.</>,
            <><strong>Object</strong> to processing, and <strong>withdraw your consent</strong> at any time.</>,
            <><strong>Correct</strong> inaccurate or incomplete data.</>,
            <><strong>Have your data erased or blocked</strong> when it is no longer needed or was unlawfully processed.</>,
            <><strong>Data portability</strong>: receive your data in a commonly used electronic format.</>,
            <><strong>Be indemnified</strong> for damages due to inaccurate, unlawfully obtained, or unauthorized use of your data.</>,
            <><strong>File a complaint</strong> with the National Privacy Commission (privacy.gov.ph).</>,
          ]}
        />
        <p>
          Withdrawing consent or asking for erasure may mean we can no longer process your requests through the Hub.
          Withdrawal does not affect processing done before it.
        </p>
      </Section>

      <Section number={9} title="Your responsibilities when making requests">
        <List
          items={[
            'Provide accurate and complete request details and realistic target dates.',
            'Upload only files you are authorized to use, and only for official purposes.',
            "Do not upload other people's personal information unless you have the right to share it, and do not upload offensive, unlawful, or confidential material that is not needed for the request.",
            'Use completed outputs only for the purposes they were requested for.',
          ]}
        />
        <p>
          Pending requests may be deleted by you; requests already in progress or completed are kept. The multimedia
          team may decline, reschedule, or cancel requests that are incomplete or outside its scope.
        </p>
      </Section>

      <Section number={10} title="Changes to these terms">
        <p>
          We may update these terms when our processes or the law change. The version and effective date above will be
          updated, and significant changes will be communicated to you. Continuing to use the Hub after an update means
          you accept the updated terms.
        </p>
      </Section>

      <Section number={11} title="Contact us">
        <p>
          For questions, requests to exercise your rights, or privacy concerns, contact the Multimedia Request Hub
          administrator at <strong>{PRIVACY_CONTACT_EMAIL}</strong>, who will coordinate with BUGEMCO's Data
          Protection Officer.
        </p>
      </Section>

      <p className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-[13px] font-medium">
        By checking the box below and creating an account, you confirm that you have read and understood these Terms and
        Conditions and Privacy Notice, and you freely give your consent to the processing of your personal information as
        described above.
      </p>
    </article>
  );
}
