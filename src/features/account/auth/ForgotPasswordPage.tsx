import { useRef, useState, type FormEvent } from 'react';
import { requestPasswordReset } from '../service/auth';
import { AuthHeader, AuthLayout } from './AuthLayout';
import { Field, Footnote, FormMessage, messageOf, SubmitButton } from './AuthForm';
import { emailProblem } from './validation';
import styles from './AuthForm.module.css';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState(() => new URLSearchParams(window.location.search).get('email') ?? '');
  const [problem, setProblem] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const next = emailProblem(email);
    setProblem(next);
    setFailure(next ? 'Fix the highlighted field to continue.' : null);
    if (next) return emailRef.current?.focus();
    setBusy(true);
    try {
      await requestPasswordReset(email);
      setSentTo(email.trim());
    } catch (reason) {
      // An unknown address must look identical to a known one, so only surface transport problems.
      const code = (reason as { code?: string }).code;
      if (code === 'auth/user-not-found') setSentTo(email.trim());
      else setFailure(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <AuthLayout>
        <section className={styles.done} aria-labelledby="reset-done-title">
          <p className={styles.doneKicker}>Request received</p>
          <h1 id="reset-done-title" className={styles.doneTitle}>Check your inbox</h1>
          <FormMessage tone="success">If an account exists for <strong>{sentTo}</strong>, a reset link is on its way.</FormMessage>
          <p className={styles.doneBody}>The link expires after a while. Check spam if nothing arrives in a few minutes.</p>
          <a className={styles.primary} href="/signin">Back to sign in</a>
        </section>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <AuthHeader id="reset-title" title="Reset your password" subtitle="Enter your email and we'll send a reset link." />
      <form className={styles.form} onSubmit={event => void submit(event)} noValidate aria-labelledby="reset-title">
        {failure && <FormMessage tone="error">{failure}</FormMessage>}
        <Field ref={emailRef} label="Email" type="email" name="email" autoComplete="email" inputMode="email"
          value={email} onChange={event => setEmail(event.target.value)} error={problem} disabled={busy} />
        <SubmitButton busy={busy} label="Send reset link" busyLabel="Sending…" />
        <Footnote>Remembered it? <a href="/signin">Sign in</a></Footnote>
      </form>
    </AuthLayout>
  );
}
