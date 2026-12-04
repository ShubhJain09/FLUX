import { useEffect, type ReactNode } from 'react';
import { FluxSymbol, FluxWordmark } from '../../../components/brand/Brand';
import { AccountMenu } from '../AccountMenu';
import { useSession } from '../session';
import type { Session, SessionUser } from '../types';
import styles from './AccountShell.module.css';

export type AccountPageId = 'workspace' | 'profile' | 'admin';

/** A session narrowed to the signed-in case, so pages never re-check for a missing user. */
export type SignedInSession = Session & { status: 'signed-in'; user: SessionUser };

const KICKERS: Record<AccountPageId, string> = { workspace: 'Workspace', profile: 'Profile', admin: 'FLUX Control' };

/**
 * Shared chrome for the signed-in account pages: the Studio-style 56px bar plus the route guard.
 * Pages render only once a user is known, so they never call Firebase while signed out or
 * when accounts are not configured on this deployment.
 */
export function AccountShell({ page, children }: { page: AccountPageId; children: (session: SignedInSession) => ReactNode }) {
  const session = useSession();
  const signedOut = session.status === 'signed-out';

  useEffect(() => {
    if (!signedOut) return;
    const next = `${window.location.pathname}${window.location.search}`;
    window.location.replace(`/signin?next=${encodeURIComponent(next)}`);
  }, [signedOut]);

  return (
    <div className={styles.page}>
      <header className={styles.bar}>
        <a className={styles.brand} href="/" aria-label="FLUX home">
          <FluxSymbol size={26} />
          <span className={styles.wordmark}><FluxWordmark height={14} /></span>
        </a>
        <span className={styles.kicker}>{KICKERS[page]}</span>
        {session.emulator && <span className={styles.emulator} title="Connected to local Firebase emulators">Emulator</span>}
        <nav className={styles.nav} aria-label="Account">
          <NavLink href="/workspace" current={page === 'workspace'}>Workspace</NavLink>
          <NavLink href="/studio" current={false}>Studio</NavLink>
          <NavLink href="/profile" current={page === 'profile'}>Profile</NavLink>
          {session.isAdmin && <NavLink href="/admin" current={page === 'admin'}>Control</NavLink>}
          <NavLink href="/help" current={false}>Help</NavLink>
        </nav>
        <div className={styles.menu}><AccountMenu variant="studio" /></div>
      </header>

      <main className={styles.main} id="main">
        {session.status === 'unconfigured' ? (
          <section className={styles.notice} aria-labelledby="unconfigured-title">
            <p className={styles.noticeKicker}>Accounts unavailable</p>
            <h1 id="unconfigured-title" className={styles.noticeTitle}>Accounts are not configured on this deployment</h1>
            <p className={styles.noticeBody}>
              Sign-in, saved projects and administration need a Firebase project, which this deployment does not have.
              Studio requires an account, so it is unavailable here; the homepage and its demonstrations remain open.
            </p>
            <a className={styles.primary} href="/">Back to FLUX</a>
          </section>
        ) : session.status === 'signed-in' && session.user ? (
          <>
            {session.suspended && (
              <p className={styles.suspended} role="alert">
                <span aria-hidden="true">!</span>
                Your workspace access is suspended by an administrator. Saved projects cannot be read or changed;
                Studio still works with networks kept in this browser.
              </p>
            )}
            {children(session as SignedInSession)}
          </>
        ) : (
          // 'loading', or 'signed-out' while the redirect to /signin is under way.
          <div className={styles.skeleton} aria-busy="true" aria-label={signedOut ? 'Redirecting to sign in' : 'Loading your account'}>
            <span /><span /><span />
          </div>
        )}
      </main>
    </div>
  );
}

function NavLink({ href, current, children }: { href: string; current: boolean; children: ReactNode }) {
  return <a className={styles.navLink} href={href} aria-current={current ? 'page' : undefined}>{children}</a>;
}
