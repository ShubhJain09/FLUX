import { BrandLockup } from '../../../components/brand/Brand';
import styles from './SiteFooter.module.css';

import { SITE } from '../../../config/site';

// Section links are root-relative ("/#studio") so the footer also works on the Help, Contact and legal
// pages; on the homepage they remain same-document jumps.
const COLUMNS = [
  { title: 'Product', links: [['Studio', '/#studio'], ['Technology', '/#technology'], ['Discover', '/#discover']] },
  { title: 'Research', links: [['Methodology', '/#foundations'], ['The Lens', '/#xray']] },
  // D-C1: these point at the statements they name instead of at the footer itself.
  { title: 'About', links: [['About FLUX', '/#about-flux'], ['PS-08 brief', '/#ps-08']] },
  { title: 'Support', links: [['Help Center', '/help'], ['Contact & Support', '/contact'], ['Privacy Policy', '/privacy'],
    ['Terms & Conditions', '/terms'], ['GitHub', SITE.repositoryUrl]] },
] as const;

/** Approved footer (FLUX Landing.dc.html lines 661–696). */
export function SiteFooter() {
  return (
    <footer id="about" className={styles.footer} data-component="SiteFooter">
      <div className="flux-container">
        <div className={styles.top}>
          <div className={styles.intro}>
            <BrandLockup size="footer" />
            <p id="about-flux" className={styles.description} tabIndex={-1}>FLUX is an urban traffic observability prototype. It models junction flow as equations, solves for unknown traffic and shows which parts of a network the available measurements can and cannot explain.</p>
          </div>
          <nav className={styles.columns} aria-label="Footer">
            {COLUMNS.map(column => (
              <div key={column.title} className={styles.column}>
                <span className={styles.columnTitle}>{column.title}</span>
                {column.links.map(([label, href]) => href.startsWith('https://')
                  ? <a key={label} href={href} target="_blank" rel="noreferrer">{label}<span className="visually-hidden"> (opens in a new tab)</span></a>
                  : <a key={label} href={href}>{label}</a>)}
              </div>
            ))}
          </nav>
        </div>
        <div className={styles.bottom}>
          <span id="ps-08" tabIndex={-1}>PS-08 · City Traffic Flow Solver · Polaris School of Technology</span>
          <span>All demonstration data is synthetic</span>
          <span>© 2026 FLUX</span>
        </div>
      </div>
    </footer>
  );
}
