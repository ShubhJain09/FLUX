import type { ReactNode } from 'react';
import { BrandLockup } from '../../../components/brand/Brand';
import { isAuthConfigured } from '../config';
import { useSession } from '../session';
import { FlowArt } from './FlowArt';
import styles from './AuthLayout.module.css';

/**
 * Split composition shared by sign-in, sign-up and password reset: the ribbed flow panel on the
 * left, a narrow centred form column on the right. When Firebase is not configured the form is
 * replaced by an honest notice; nothing pretends to sign anyone in.
 */
export function AuthLayout({ children }: { children: ReactNode }) {
  const session = useSession();
  return (
    <div className={styles.page}>
      <aside className={styles.panel} aria-label="About FLUX">
        <FlowArt />
        <a className={styles.home} href="/" aria-label="FLUX home"><BrandLockup size="nav" /></a>
        <div className={styles.story}>
          <p className={styles.status}><span className={styles.dot} aria-hidden="true" />PS-08 · City traffic flow solver</p>
          <h2 className={styles.headline}>Movement, understood.</h2>
          <p className={styles.lede}>Save networks, sync your workspace and pick up exactly where the mathematics left off.</p>
        </div>
      </aside>

      <main className={styles.column}>
        {session.emulator && <p className={styles.badge}>Emulator</p>}
        <div className={styles.form}>
          {isAuthConfigured ? children : <UnconfiguredNotice />}
        </div>
        <footer className={styles.footer}>
          <a href="/">← FLUX</a>
          <nav className={styles.legal} aria-label="Legal and help">
            <a href="/privacy">Privacy</a>
            <a href="/terms">Terms</a>
            <a href="/help">Help</a>
          </nav>
        </footer>
      </main>
    </div>
  );
}

const ENV_NAMES = ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID'];

function UnconfiguredNotice() {
  return (
    <section className={styles.notice} aria-labelledby="auth-unconfigured-title">
      <p className={styles.kicker}>Accounts unavailable</p>
      <h1 id="auth-unconfigured-title" className={styles.title}>Accounts are not configured on this deployment</h1>
      <p className={styles.subtitle}>Studio requires a FLUX account, so it is unavailable here. The homepage and its demonstrations remain open.</p>
      <a className={styles.primaryLink} href="/">Back to FLUX</a>
      {import.meta.env.DEV && (
        <div className={styles.devNote}>
          <p>Development: set these in <code>.env.local</code>, or set <code>VITE_FIREBASE_EMULATORS=true</code> to use local emulators.</p>
          <ul>{ENV_NAMES.map(name => <li key={name}><code>{name}</code></li>)}</ul>
        </div>
      )}
    </section>
  );
}

/** Shared page header: title and a one-line subtitle, centred like the form column. */
export function AuthHeader({ id, title, subtitle }: { id: string; title: string; subtitle: ReactNode }) {
  return (
    <header className={styles.header}>
      <h1 id={id} className={styles.title}>{title}</h1>
      <p className={styles.subtitle}>{subtitle}</p>
    </header>
  );
}
