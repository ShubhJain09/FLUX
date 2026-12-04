import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useSession } from './session';
import type { SessionUser } from './types';
import styles from './AccountMenu.module.css';

type Variant = 'site' | 'studio';

/**
 * Discreet account control for the homepage and Studio navigation. It never imports Firebase
 * statically: the session store loads the SDK on demand and sign-out is a dynamic import, so the
 * homepage bundle stays Firebase-free until the session is needed.
 */
export function AccountMenu({ variant }: { variant: Variant }) {
  const session = useSession();
  if (session.status === 'loading') {
    // Same footprint as the link, so the nav does not shift when the session resolves.
    return <span className={`${styles.signIn} ${styles[variant]} ${styles.placeholder}`} aria-hidden="true">Sign in</span>;
  }
  if (session.status !== 'signed-in' || !session.user) {
    const here = window.location.pathname;
    const href = here === '/' ? '/signin' : `/signin?next=${encodeURIComponent(here)}`;
    return <a className={`${styles.signIn} ${styles[variant]}`} href={href}>Sign in</a>;
  }
  return <SignedInMenu variant={variant} user={session.user} isAdmin={session.isAdmin} />;
}

function SignedInMenu({ variant, user, isAdmin }: { variant: Variant; user: SessionUser; isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  /** Which item receives focus when the menu opens: first (default) or last (ArrowUp). */
  const focusOnOpen = useRef<'first' | 'last'>('first');
  const menuId = useId();
  const name = user.displayName || user.email || 'FLUX account';

  const items = () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);

  useEffect(() => {
    if (!open) return;
    const list = items();
    (focusOnOpen.current === 'last' ? list.at(-1) : list[0])?.focus();
    const closeOnOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutside);
    return () => document.removeEventListener('pointerdown', closeOnOutside);
  }, [open]);

  function close(returnFocus: boolean) {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  }

  function onButtonKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      focusOnOpen.current = event.key === 'ArrowUp' ? 'last' : 'first';
      setOpen(true);
    }
  }

  function onMenuKey(event: KeyboardEvent<HTMLDivElement>) {
    const list = items();
    const index = list.indexOf(document.activeElement as HTMLElement);
    const move = (to: number) => { event.preventDefault(); list[(to + list.length) % list.length]?.focus(); };
    switch (event.key) {
      case 'ArrowDown': return move(index + 1);
      case 'ArrowUp': return move(index - 1);
      case 'Home': return move(0);
      case 'End': return move(list.length - 1);
      case 'Escape': event.preventDefault(); return close(true);
      case 'Tab': return close(false);
    }
  }

  async function signOut() {
    setSigningOut(true);
    try {
      const { signOutUser } = await import('./service/auth');
      await signOutUser();
      // Leaving Studio or an account page lands on sign-in; the public homepage menu returns home.
      window.location.assign(variant === 'studio' ? '/signin' : '/');
    } catch {
      setSigningOut(false);
    }
  }

  return (
    <div ref={rootRef} className={`${styles.root} ${styles[variant]}`}>
      <button ref={buttonRef} type="button" className={styles.avatarButton} aria-haspopup="menu" aria-expanded={open}
        aria-controls={open ? menuId : undefined} aria-label={`Account: ${name}`}
        onClick={() => { focusOnOpen.current = 'first'; setOpen(value => !value); }} onKeyDown={onButtonKey}>
        <Avatar user={user} />
      </button>
      {open && (
        <div ref={menuRef} id={menuId} className={styles.menu} role="menu" aria-label="Account" onKeyDown={onMenuKey}>
          <div className={styles.header} role="presentation">
            <p className={styles.kicker}>Signed in</p>
            <p className={styles.name}>{user.displayName || 'FLUX account'}</p>
            {user.email && <p className={styles.email}>{user.email}</p>}
            {!user.emailVerified && <p className={styles.unverified}>Unverified email</p>}
          </div>
          <a role="menuitem" tabIndex={-1} className={styles.item} href="/profile">Profile</a>
          <a role="menuitem" tabIndex={-1} className={styles.item} href="/workspace">My Workspace</a>
          <a role="menuitem" tabIndex={-1} className={styles.item} href="/studio">Studio</a>
          <a role="menuitem" tabIndex={-1} className={styles.item} href="/help">Help Center</a>
          {isAdmin && <a role="menuitem" tabIndex={-1} className={styles.item} href="/admin">Administration</a>}
          <div className={styles.divider} role="separator" />
          <button role="menuitem" tabIndex={-1} type="button" className={styles.item} disabled={signingOut}
            onClick={() => void signOut()}>{signingOut ? 'Signing out…' : 'Sign out'}</button>
        </div>
      )}
    </div>
  );
}

function initials(user: SessionUser) {
  const source = user.displayName?.trim() || user.email?.split('@')[0] || '?';
  const parts = source.split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? `${parts[0]?.[0] ?? ''}${parts.at(-1)?.[0] ?? ''}` : source.slice(0, 2);
  return letters.toUpperCase();
}

function Avatar({ user }: { user: SessionUser }) {
  const [failed, setFailed] = useState(false);
  if (user.photoURL && !failed) {
    return <img className={styles.avatar} src={user.photoURL} alt="" width={28} height={28}
      referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
  }
  return <span className={`${styles.avatar} ${styles.initials}`} aria-hidden="true">{initials(user)}</span>;
}
