import { useRef, useState, type FormEvent } from 'react';
import { signInWithEmail } from '../service/auth';
import { useSession } from '../session';
import { AuthHeader, AuthLayout } from './AuthLayout';
import { Divider, Field, Footnote, FormMessage, GoogleButton, messageOf, PasswordField, SignedInNotice, SubmitButton } from './AuthForm';
import { useGoogleSignIn } from './useGoogleSignIn';
import { useContinueWhenSignedIn } from './useContinue';
import { emailProblem, nextDestination } from './validation';
import styles from './AuthForm.module.css';

const FIX_FIELDS = 'Fix the highlighted fields to continue.';

interface Problems { email?: string | null; password?: string | null }

export function SignInPage() {
  const session = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problems, setProblems] = useState<Problems>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const google = useGoogleSignIn(setFailure);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const working = busy || google.busy;
  const continuing = useContinueWhenSignedIn(!working);

  if (continuing) return <AuthLayout><FormMessage tone="success">Signed in. Taking you back…</FormMessage></AuthLayout>;
  // While a sign-in is completing the session flips to signed-in; keep the form until we navigate.
  if (session.status === 'signed-in' && session.user && !working) {
    return <AuthLayout><SignedInNotice user={session.user} /></AuthLayout>;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    // Sign-in only checks presence; length rules belong to sign-up and must not leak policy here.
    const next: Problems = { email: emailProblem(email), password: password ? null : 'Enter your password.' };
    setProblems(next);
    setFailure(next.email || next.password ? FIX_FIELDS : null);
    if (next.email) return emailRef.current?.focus();
    if (next.password) return passwordRef.current?.focus();
    setBusy(true);
    try {
      await signInWithEmail(email, password);
      window.location.assign(nextDestination());
    } catch (reason) {
      setFailure(messageOf(reason));
      setBusy(false);
    }
  }

  const query = window.location.search;
  return (
    <AuthLayout>
      <AuthHeader id="signin-title" title="Welcome back" subtitle="Sign in to open your saved networks." />
      <form className={styles.form} onSubmit={event => void submit(event)} noValidate aria-labelledby="signin-title">
        {failure && <FormMessage tone="error">{failure}</FormMessage>}
        <Field ref={emailRef} label="Email" type="email" name="email" autoComplete="email" inputMode="email"
          value={email} onChange={event => setEmail(event.target.value)} error={problems.email} disabled={working} />
        <PasswordField ref={passwordRef} label="Password" name="password" autoComplete="current-password"
          value={password} onChange={event => setPassword(event.target.value)} error={problems.password} disabled={working}
          aside={<a href={`/forgot-password${email ? `?email=${encodeURIComponent(email.trim())}` : ''}`}>Forgot password?</a>} />
        <SubmitButton busy={busy} label="Sign in" busyLabel="Signing in…" />
        <Divider />
        <GoogleButton busy={google.busy} disabled={working} onClick={() => { setFailure(null); void google.start(); }} />
        <Footnote>New to FLUX? <a href={`/signup${query}`}>Create an account</a></Footnote>
      </form>
    </AuthLayout>
  );
}
