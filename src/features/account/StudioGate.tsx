import { useEffect, type ReactNode } from 'react';
import { FluxSymbol } from '../../components/brand/Brand';
import { retrySession, useSession } from './session';
import styles from './StudioGate.module.css';

function signInUrl() {
  return `/signin?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
}

/**
 * Studio requires an account. Nothing protected renders (and the Studio bundle is not requested) until
 * Firebase has reported the auth state: signed-in users enter directly, signed-out visitors are sent to
 * sign-in with this exact destination preserved, and an unavailable sign-in is reported, never bypassed.
 */
export function StudioGate({ children }: { children: ReactNode }) {
  const session = useSession();
  useEffect(() => {
    if (session.status === 'signed-out') window.location.replace(signInUrl());
  }, [session.status]);

  if (session.status === 'signed-in') return children;

  if (session.status === 'unconfigured') {
    return (
      <Notice title="Sign-in is unavailable" action={<a className={styles.primary} href="/">Back to FLUX</a>}>
        Studio requires a FLUX account, and accounts are not configured on this deployment.
      </Notice>
    );
  }
  if (session.status === 'error') {
    return (
      <Notice title="We couldn't reach sign-in" action={
        <button type="button" className={styles.primary} onClick={() => void retrySession()}>Retry</button>
      }>
        Studio requires a FLUX account, and the sign-in service did not respond. Check the connection and try again.
      </Notice>
    );
  }
  // Loading, or signed out and on the way to the sign-in page.
  return (
    <div className={styles.screen} role="status" data-testid="studio-gate">
      <FluxSymbol size={40} />
      <span className={styles.status}>{session.status === 'signed-out' ? 'Redirecting to sign in' : 'Checking your session'}</span>
    </div>
  );
}

function Notice({ title, children, action }: { title: string; children: ReactNode; action: ReactNode }) {
  return (
    <main className={styles.screen} data-testid="studio-gate">
      <FluxSymbol size={40} />
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.body}>{children}</p>
      {action}
    </main>
  );
}
