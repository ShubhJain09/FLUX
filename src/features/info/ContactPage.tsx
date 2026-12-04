import { SITE, supportMailto, type SupportTopic } from '../../config/site';
import { InfoLayout } from './InfoLayout';
import styles from './ContactPage.module.css';

interface Category {
  topic: SupportTopic;
  title: string;
  description: string;
  subject: string;
  /** Prompts placed in the email body so reports arrive with what is needed. */
  body: string;
  /** Non-sensitive topics may also go to public GitHub Issues. */
  publicIssues?: boolean;
  sensitive?: boolean;
}

const CATEGORIES: Category[] = [
  { topic: 'general', title: 'General enquiries', subject: 'General enquiry',
    description: 'Questions about FLUX, the PS-08 project or how the method works.',
    body: 'Hello FLUX,\n\n' },
  { topic: 'technical', title: 'Technical support', subject: 'Technical support',
    description: 'Problems signing in, opening Studio, loading the map or saving a project.',
    body: 'What I was trying to do:\n\nWhat happened instead:\n\nBrowser and device:\n\n(Please do not include your password.)\n' },
  { topic: 'bug', title: 'Report a bug', subject: 'Bug report', publicIssues: true,
    description: 'Something behaves incorrectly. Steps to reproduce help the most.',
    body: 'Steps to reproduce:\n1.\n2.\n\nExpected:\n\nActual:\n\nBrowser and device:\n' },
  { topic: 'feature', title: 'Feature suggestions', subject: 'Feature suggestion', publicIssues: true,
    description: 'Ideas that would make FLUX more useful for learning or analysis.',
    body: 'The idea:\n\nWhy it would help:\n' },
  { topic: 'privacy', title: 'Privacy and account-data requests', subject: 'Privacy or account-data request', sensitive: true,
    description: 'Ask for a copy, correction or deletion of the information linked to your account.',
    body: 'Request (copy / correction / deletion):\n\nThe email address of the FLUX account:\n\n(Send this from that address if you can, so we can confirm it is yours.)\n' },
  { topic: 'security', title: 'Security vulnerability reporting', subject: 'Security report', sensitive: true,
    description: 'Report a vulnerability privately. Please do not disclose it publicly before it is fixed.',
    body: 'Summary of the issue:\n\nAffected page or component:\n\nSteps to reproduce (no real users’ data, please):\n\nImpact:\n' },
];

/** Contact & Support: an email-based mechanism (opens the visitor's mail app) plus public Issues for non-sensitive reports. */
export function ContactPage() {
  return (
    <InfoLayout
      title="Contact & Support"
      description="Contact FLUX for general questions, technical support, bug reports, feature suggestions, privacy requests and security reports."
      kicker="Contact & Support"
      heading="Let’s get in touch."
      intro={<p>FLUX is an independent educational project, maintained by its developer. Choose the topic that fits and your email app will open with a prepared message. Answers are given as time allows.</p>}
      wide
    >
      <p className={styles.address}>
        Support email <a href={`mailto:${SITE.supportEmail}`} data-testid="support-email">{SITE.supportEmail}</a>
      </p>

      <ul className={styles.categories} aria-label="Support topics">
        {CATEGORIES.map(category => {
          return (
            <li key={category.topic} className={styles.category} data-sensitive={category.sensitive || undefined}>
              <h2 className={styles.title}>{category.title}</h2>
              <p className={styles.description}>{category.description}</p>
              {category.sensitive && (
                <p className={styles.private}>Private channel only. Never post this in a public issue.</p>
              )}
              <div className={styles.actions}>
                <a className={styles.primary} href={supportMailto(category.topic, category.subject, category.body)}>
                  Email us<span className="visually-hidden"> about {category.title.toLowerCase()}</span> <span aria-hidden="true">→</span>
                </a>
                {category.publicIssues && (
                  <a className={styles.secondary} href={SITE.issuesUrl} target="_blank" rel="noreferrer">
                    GitHub Issues<span className="visually-hidden"> (opens in a new tab)</span>
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <section className={styles.warning} aria-labelledby="public-issues-title">
        <h2 id="public-issues-title" className={styles.warningTitle}>Before you post a public GitHub issue</h2>
        <p>
          Issues on <a href={SITE.issuesUrl}>github.com/ShubhJain09/FLUX/issues</a> are public. Use them only for
          non-sensitive bugs and suggestions. Never include passwords, sign-in links or tokens, your account email or
          other private account data, or details of a security vulnerability. Send those privately by email instead.
        </p>
      </section>

      <p className={styles.more}>
        Looking for an answer first? Try the <a href="/help">Help Center</a>. How we handle information is described in the
        {' '}<a href="/privacy">Privacy Policy</a>.
      </p>
    </InfoLayout>
  );
}
