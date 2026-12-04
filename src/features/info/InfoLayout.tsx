import { useEffect, type ReactNode } from 'react';
import { BrandLockup } from '../../components/brand/Brand';
import { AccountMenu } from '../account/AccountMenu';
import { SiteFooter } from '../landing/layout/SiteFooter';
import styles from './InfoLayout.module.css';

const NAV = [
  { href: '/help', label: 'Help Center' },
  { href: '/contact', label: 'Contact' },
] as const;

/**
 * Shared frame for the public Help, Contact, Privacy and Terms pages: the FLUX header, a single
 * content column and the site footer. Sets the document title and description per page.
 */
export function InfoLayout({ title, description, kicker, heading, intro, children, wide = false }: {
  title: string; description: string; kicker: string; heading: string; intro?: ReactNode;
  children: ReactNode; wide?: boolean;
}) {
  useEffect(() => {
    document.title = `${title} · FLUX`;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'description';
      document.head.append(meta);
    }
    meta.content = description;
  }, [title, description]);

  const path = window.location.pathname.replace(/\/$/, '');
  return (
    <div className={styles.page}>
      <a className={styles.skip} href="#info-main">Skip to content</a>
      <header className={styles.header}>
        <a className={styles.brand} href="/" aria-label="FLUX home"><BrandLockup size="nav" /></a>
        <nav className={styles.nav} aria-label="Support">
          {NAV.map(item => (
            <a key={item.href} href={item.href} aria-current={path === item.href ? 'page' : undefined}>{item.label}</a>
          ))}
          <AccountMenu variant="site" />
          <a className={styles.cta} href="/studio">Open Studio <span aria-hidden="true">↗</span></a>
        </nav>
      </header>
      <main id="info-main" className={styles.main} tabIndex={-1}>
        <div className={wide ? styles.wide : styles.column}>
          <p className={styles.kicker}>{kicker}</p>
          <h1 className={styles.heading}>{heading}</h1>
          {intro && <div className={styles.intro}>{intro}</div>}
          <div className={styles.body}>{children}</div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

/** Long-form legal text: a contents list plus numbered sections with stable anchors. */
export function LegalDocument({ updated, sections }: {
  updated: string; sections: { id: string; title: string; content: ReactNode }[];
}) {
  return (
    <div className={styles.legal}>
      <p className={styles.updated}>Effective {updated}</p>
      <nav className={styles.toc} aria-label="Contents">
        <p className={styles.tocTitle}>Contents</p>
        <ol>
          {sections.map(section => <li key={section.id}><a href={`#${section.id}`}>{section.title}</a></li>)}
        </ol>
      </nav>
      <div className={styles.prose}>
        {sections.map((section, index) => (
          <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`}>
            <h2 id={`${section.id}-title`}><span className={styles.number}>{String(index + 1).padStart(2, '0')}</span>{section.title}</h2>
            {section.content}
          </section>
        ))}
      </div>
    </div>
  );
}
