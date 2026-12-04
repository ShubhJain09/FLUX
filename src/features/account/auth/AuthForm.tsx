import { useId, useState, type InputHTMLAttributes, type ReactNode, type Ref } from 'react';
import { signOutUser } from '../service/auth';
import type { SessionUser } from '../types';
import styles from './AuthForm.module.css';

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'className' | 'aria-invalid' | 'aria-describedby'>;

interface FieldProps extends InputProps {
  ref?: Ref<HTMLInputElement>;
  label: string;
  error?: string | null | undefined;
  hint?: string;
  /** Rendered at the right end of the label row (for example "Forgot password?"). */
  aside?: ReactNode;
  /** Control placed inside the input's right edge (the password visibility toggle). */
  trailing?: ReactNode;
}

/** Labelled input with its hint and inline error wired up through aria-describedby. */
export function Field({ ref, label, error, hint, aside, trailing, ...input }: FieldProps) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={styles.field}>
      <div className={styles.labelRow}>
        <label htmlFor={id}>{label}</label>
        {aside}
      </div>
      <div className={styles.control}>
        <input ref={ref} id={id} className={styles.input} aria-invalid={error ? true : undefined}
          aria-describedby={describedBy} {...input} />
        {trailing}
      </div>
      {hint && <p id={`${id}-hint`} className={styles.hint}>{hint}</p>}
      {error && <p id={`${id}-error`} className={styles.error}>{error}</p>}
    </div>
  );
}

/** Password field with a show/hide toggle that keeps the native input and its autocomplete. */
export function PasswordField(props: Omit<FieldProps, 'type' | 'trailing'>) {
  const [visible, setVisible] = useState(false);
  const toggle = (
    <button type="button" className={styles.toggle} aria-pressed={visible}
      aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(value => !value)}>
      {visible ? 'Hide' : 'Show'}
    </button>
  );
  return <Field {...props} type={visible ? 'text' : 'password'} spellCheck={false} autoCapitalize="off" trailing={toggle} />;
}

/** Form-level message. Errors are announced immediately; success is a polite status. */
export function FormMessage({ tone, children }: { tone: 'error' | 'success'; children: ReactNode }) {
  return (
    <div className={tone === 'error' ? styles.alert : styles.success} role={tone === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}

export function SubmitButton({ busy, label, busyLabel }: { busy: boolean; label: string; busyLabel: string }) {
  return (
    <button type="submit" className={styles.primary} disabled={busy} aria-busy={busy || undefined}>
      {busy ? busyLabel : label}
    </button>
  );
}

export function Divider() {
  return <p className={styles.divider}><span>or</span></p>;
}

export function GoogleButton({ busy, disabled, onClick }: { busy: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button type="button" className={styles.secondary} disabled={disabled} onClick={onClick}>
      <GoogleMark />
      {busy ? 'Opening Google…' : 'Continue with Google'}
    </button>
  );
}

export function Footnote({ children }: { children: ReactNode }) {
  return <p className={styles.footnote}>{children}</p>;
}

/** Shown on /signin and /signup when a session already exists. */
export function SignedInNotice({ user }: { user: SessionUser }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function signOut() {
    setBusy(true);
    try {
      await signOutUser();
      window.location.assign('/');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Sign-out failed. Try again.');
      setBusy(false);
    }
  }
  return (
    <section className={styles.signedIn} aria-labelledby="auth-signed-in-title">
      <h1 id="auth-signed-in-title" className={styles.signedInTitle}>You're signed in</h1>
      <p className={styles.signedInWho}>as <strong>{user.displayName || user.email || 'your FLUX account'}</strong>
        {user.displayName && user.email ? <span> · {user.email}</span> : null}</p>
      {error && <FormMessage tone="error">{error}</FormMessage>}
      <a className={styles.primary} href="/workspace">Open my workspace</a>
      <a className={styles.secondary} href="/studio">Go to Studio</a>
      <button type="button" className={styles.textButton} disabled={busy} onClick={() => void signOut()}>
        {busy ? 'Signing out…' : 'Sign out'}
      </button>
    </section>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** The user-presentable message from an AccountError (or a safe generic fallback). */
export function messageOf(reason: unknown) {
  return reason instanceof Error && reason.message ? reason.message : 'Something went wrong. Try again.';
}
