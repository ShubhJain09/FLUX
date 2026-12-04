import { SITE, supportMailto, type SupportTopic } from '../../config/site';

/** The public support address as a mailto link with a prefilled subject. */
export function SupportAddress({ topic, subject }: { topic: SupportTopic; subject: string }) {
  return <a href={supportMailto(topic, subject)} data-support-email>{SITE.supportEmail}</a>;
}
