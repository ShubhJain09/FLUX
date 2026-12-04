/**
 * Public site facts used by the Help, Contact, Privacy and Terms pages. One place to change them.
 * The support address is the owner-approved public mailbox; it is deliberately not the sign-in
 * account or the Git commit address.
 */
export const SITE = {
  name: 'FLUX',
  url: 'https://flux-6983d.web.app',
  repositoryUrl: 'https://github.com/ShubhJain09/FLUX',
  issuesUrl: 'https://github.com/ShubhJain09/FLUX/issues',
  /** Effective date of the current Privacy Policy and Terms. */
  policyEffectiveDate: '4 December 2026',
  supportEmail: 'workspaceshubhjain@gmail.com',
} as const;

export type SupportTopic = 'general' | 'technical' | 'bug' | 'feature' | 'privacy' | 'security';

/** A mailto: link to the support address with a prefilled subject (and optional body). */
export function supportMailto(topic: SupportTopic, subject: string, body?: string) {
  const query = `subject=${encodeURIComponent(`[FLUX ${topic}] ${subject}`)}${body ? `&body=${encodeURIComponent(body)}` : ''}`;
  return `mailto:${SITE.supportEmail}?${query}`;
}
