import { useEffect, useRef, useState } from 'react';
import { useMotionValueEvent, useScroll } from 'motion/react';
import { BrandLockup } from '../../../components/brand/Brand';
import { useMediaQuery } from '../hero/media/useMediaEnvironment';
import { useActiveSection } from './useActiveSection';
import { AccountMenu } from '../../account/AccountMenu';
import styles from './SiteNav.module.css';

const NAV_ITEMS = [
  { label: 'Studio', href: '#studio' },
  { label: 'Technology', href: '#technology' },
  { label: 'Discover', href: '#discover' },
  { label: 'About', href: '#about' },
] as const;

const SECTION_IDS = ['blind-spots', 'technology', 'discover', 'xray', 'foundations', 'studio', 'about'] as const;
/** Several story sections belong to one nav item (approved mapping). */
const NAV_FOR_SECTION: Record<string, string> = {
  technology: 'Technology', xray: 'Technology', foundations: 'Technology', discover: 'Discover', studio: 'Studio', about: 'About',
};

/** Fixed navigation. The page content behind an open mobile menu is made inert (AUDIT D-A3). */
export function SiteNav({ inertTargetId }: { inertTargetId: string }) {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(() => scrollY.get() > 40);
  useMotionValueEvent(scrollY, 'change', value => setScrolled(value > 40));
  const section = useActiveSection(SECTION_IDS);
  const activeLabel = NAV_FOR_SECTION[section] ?? '';
  const wide = useMediaQuery('(width >= 900px)');
  const [menuRequested, setMenuRequested] = useState(false);
  const menuOpen = menuRequested && !wide;
  const toggle = useRef<HTMLButtonElement>(null);
  const firstLink = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const target = document.getElementById(inertTargetId);
    if (!menuOpen) return;
    target?.setAttribute('inert', '');
    firstLink.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMenuRequested(false);
      toggle.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => { target?.removeAttribute('inert'); document.removeEventListener('keydown', onKey); };
  }, [menuOpen, inertTargetId]);

  const close = () => setMenuRequested(false);

  return (
    <header className={styles.header} data-component="SiteNav" data-solid={scrolled || menuOpen || undefined}>
      <div className={styles.inner}>
        <a href="#top" className={styles.home} aria-label="FLUX home"><BrandLockup size="nav" /></a>
        {wide ? (
          <>
            <nav className={styles.links} aria-label="Primary">
              {NAV_ITEMS.map(item => (
                <a key={item.label} href={item.href} className={styles.link} aria-current={activeLabel === item.label ? 'location' : undefined}>
                  <span className={styles.dot} aria-hidden="true" />{item.label}
                </a>
              ))}
            </nav>
            <AccountMenu variant="site" />
            <a href="/studio" className={styles.cta}>Open Studio <span aria-hidden="true">↗</span></a>
          </>
        ) : (
          <button ref={toggle} type="button" className={styles.menuButton} aria-expanded={menuOpen} aria-controls="mobile-menu"
            onClick={() => setMenuRequested(open => !open)}>
            {menuOpen ? 'Close' : 'Menu'}
          </button>
        )}
      </div>
      {menuOpen && (
        <nav id="mobile-menu" className={styles.menu} aria-label="Primary">
          {NAV_ITEMS.map((item, index) => (
            <a key={item.label} ref={index === 0 ? firstLink : undefined} href={item.href} className={styles.menuLink} onClick={close}
              aria-current={activeLabel === item.label ? 'location' : undefined}>{item.label}</a>
          ))}
          <a href="/studio" className={styles.menuCta} onClick={close}>Open Studio <span aria-hidden="true">↗</span></a>
          <AccountMenu variant="site" />
        </nav>
      )}
    </header>
  );
}
