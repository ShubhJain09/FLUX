import { useEffect, useRef, useState, type FormEvent } from 'react';
import { signUpWithEmail } from '../service/auth';
import { useSession } from '../session';
import { AuthHeader, AuthLayout } from './AuthLayout';
import { Divider, Field, Footnote, FormMessage, GoogleButton, messageOf, PasswordField, SignedInNotice, SubmitButton } from './AuthForm';
import { useGoogleSignIn } from './useGoogleSignIn';
import { useContinueWhenSignedIn } from './useContinue';
import { emailProblem, MIN_PASSWORD_LENGTH, nextDestination, passwordProblem, requestedDestination } from './validation';
import styles from './AuthForm.module.css';

const FIX_FIELDS = 'Fix the highlighted fields to continue.';

interface Problems { email?: string | null; password?: string | null }

export function SignUpPage() {
  const session = useSession();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problems, setProblems] = useState<Problems>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<string | null>(null);
  const google = useGoogleSignIn(setFailure);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const working = busy || google.busy;
  const continuing = useContinueWhenSignedIn(!working && !created);
  const destination = requestedDestination();
  // After creating an account for a specific destination (e.g. Studio), confirm the email step briefly, then continue.
  useEffect(() => {
    if (!created || !destination) return;
    const timer = setTimeout(() => window.location.replace(destination), 1800);
    return () => clearTimeout(timer);
  }, [created, destination]);

  if (continuing) return <AuthLayout><FormMessage tone="success">Signed in. Taking you back…</FormMessage></AuthLayout>;
  if (created) {
    return (
      <AuthLayout>
        <section className={styles.done} aria-labelledby="signup-done-title">
          <p className={styles.doneKicker}>Account created</p>
          <h1 id="signup-done-title" className={styles.doneTitle}>Check your inbox</h1>
          <FormMessage tone="success">We sent a verification link to <strong>{created}</strong>. Open it to verify your email.</FormMessage>
          <p className={styles.doneBody}>You can keep working while you wait; verification unlocks nothing you need right now.</p>
          <a className={styles.primary} href={nextDestination()}>
            {destination?.startsWith('/studio') ? 'Continue to Studio' : 'Continue to my workspace'}
          </a>
        </section>
      </AuthLayout>
    );
  }

  if (session.status === 'signed-in' && session.user && !working) {
    return <AuthLayout><SignedInNotice user={session.user} /></AuthLayout>;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const next: Problems = { email: emailProblem(email), password: passwordProblem(password) };
    setProblems(next);
    setFailure(next.email || next.password ? FIX_FIELDS : null);
    if (next.email) return emailRef.current?.focus();
    if (next.password) return passwordRef.current?.focus();
    setBusy(true);
    try {
      // The verification link returns to the same destination the visitor was heading for.
      await signUpWithEmail(name, email, password, requestedDestination() ?? '/profile');
      setCreated(email.trim());
    } catch (reason) {
      setFailure(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }

  const query = window.location.search;
  return (
    <AuthLayout>
      <AuthHeader id="signup-title" title="Create your account" subtitle="Save networks and pick them up on any device." />
      <form className={styles.form} onSubmit={event => void submit(event)} noValidate aria-labelledby="signup-title">
        {failure && <FormMessage tone="error">{failure}</FormMessage>}
        <Field label="Name" hint="Optional. Shown on your profile." type="text" name="name" autoComplete="name"
          value={name} onChange={event => setName(event.target.value)} disabled={working} maxLength={80} />
        <Field ref={emailRef} label="Email" type="email" name="email" autoComplete="email" inputMode="email"
          value={email} onChange={event => setEmail(event.target.value)} error={problems.email} disabled={working} />
        <PasswordField ref={passwordRef} label="Password" name="password" autoComplete="new-password"
          hint={`At least ${MIN_PASSWORD_LENGTH} characters.`} minLength={MIN_PASSWORD_LENGTH}
          value={password} onChange={event => setPassword(event.target.value)} error={problems.password} disabled={working} />
        <SubmitButton busy={busy} label="Create account" busyLabel="Creating account…" />
        <p className={styles.consent}>
          By creating an account, you agree to our <a href="/terms">Terms &amp; Conditions</a> and acknowledge
          our <a href="/privacy">Privacy Policy</a>.
        </p>
        <Divider />
        <GoogleButton busy={google.busy} disabled={working} onClick={() => { setFailure(null); void google.start(); }} />
        <Footnote>Already have an account? <a href={`/signin${query}`}>Sign in</a></Footnote>
        <Footnote>FLUX stores your profile (name, email, picture link and preferences), your saved networks and a log of account events such as sign-ins and saves. Google sign-in shares only your basic profile and email.</Footnote>
      </form>
    </AuthLayout>
  );
}
