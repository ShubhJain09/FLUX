import { useCallback, useState, type FormEvent, type KeyboardEvent } from 'react';
import { refreshUser, requestPasswordReset, resendVerification, updateDisplayName } from '../service/auth';
import { getProfile, updateOwnProfile } from '../service/data';
import type { DefaultViewPreference, MapQualityPreference, Preferences, UserProfile } from '../types';
import { AccountShell, type SignedInSession } from './AccountShell';
import { FeedbackLine, toneStyle, type Feedback } from './Feedback';
import { errorMessage, formatDateTime, initials } from './format';
import { useLoader } from './useLoader';
import page from './Page.module.css';
import styles from './ProfilePage.module.css';

const PROVIDER_LABELS: Record<string, string> = { password: 'Email & password', 'google.com': 'Google' };

const MAP_QUALITY: { value: MapQualityPreference; label: string }[] = [
  { value: 'auto', label: 'Automatic (match this device)' },
  { value: 'high', label: 'High' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'low', label: 'Low' },
];

const DEFAULT_VIEW: { value: DefaultViewPreference; label: string }[] = [
  { value: '3d', label: '3D' },
  { value: 'plan', label: 'Plan' },
  { value: 'schematic', label: 'Schematic' },
];

export function ProfilePage() {
  return <AccountShell page="profile">{session => <Profile session={session} />}</AccountShell>;
}

function Profile({ session }: { session: SignedInSession }) {
  const { user } = session;
  const load = useCallback(() => loadProfile(user.uid), [user.uid]);
  const profile = useLoader(load);
  const [savedName, setSavedName] = useState<string | null>(null);
  const name = savedName ?? (profile.data?.displayName || user.displayName || '');

  return (
    <>
      <header className={page.header}>
        <div className={styles.identity}>
          {user.photoURL
            ? <img className={styles.avatar} src={user.photoURL} alt="" referrerPolicy="no-referrer" width={64} height={64} />
            : <span className={styles.avatar} aria-hidden="true">{initials(name, user.email)}</span>}
          <div>
            <p className={page.kicker}>Your account</p>
            <h1 className={page.title}>{name || 'Profile'}</h1>
            <p className={page.meta}>{user.email ?? 'No email address on this account'}</p>
          </div>
        </div>
      </header>

      <section className={page.section} aria-labelledby="identity-title">
        <div className={page.sectionHead}><h2 id="identity-title" className={page.sectionTitle}>Identity</h2></div>
        <dl className={page.rows}>
          <div className={page.row}>
            <dt>Display name</dt>
            <dd><DisplayNameEditor uid={user.uid} name={name} onSaved={setSavedName} /></dd>
          </div>
          <div className={page.row}>
            <dt>Email address</dt>
            <dd><EmailStatus session={session} /></dd>
          </div>
          <div className={page.row}>
            <dt>Connected sign-in methods</dt>
            <dd>
              {user.providers.length === 0 ? <span className={page.note}>None recorded</span> : user.providers.map(provider => (
                <span key={provider} className={page.chip}>{PROVIDER_LABELS[provider] ?? provider}</span>
              ))}
            </dd>
          </div>
          <div className={page.row}>
            <dt>Account created</dt>
            <dd>{formatDateTime(user.createdAt)}</dd>
          </div>
          <div className={page.row}>
            <dt>Last sign-in</dt>
            <dd>{formatDateTime(user.lastSignInAt)}</dd>
          </div>
        </dl>
      </section>

      <SecuritySection session={session} />

      <section className={page.section} aria-labelledby="preferences-title">
        <div className={page.sectionHead}><h2 id="preferences-title" className={page.sectionTitle}>Studio preferences</h2></div>
        <div className={page.sectionBody}>
          {profile.state === 'error' ? (
            <div className={page.errorBox} role="alert">
              <span>Preferences could not be loaded. {profile.error}</span>
              <button type="button" className={page.button} onClick={profile.reload}>Retry</button>
            </div>
          ) : profile.state === 'ready' && profile.data ? (
            <PreferencesForm uid={user.uid} profile={profile.data} />
          ) : profile.state === 'ready' ? (
            <p className={page.note}>Your profile record has not been created yet. Reload this page in a moment, or sign out and in again.</p>
          ) : (
            <span className={page.placeholder} aria-busy="true" aria-label="Loading preferences" />
          )}
        </div>
      </section>

      <p className={page.note}>Your profile holds your name, email, avatar URL and preferences; see the <a href="/privacy">Privacy Policy</a> for everything FLUX stores. Passwords are handled by Firebase Authentication and never reach FLUX.</p>
    </>
  );
}

/**
 * The session marks the user signed in before the first-sign-in profile write finishes, so a brand-new
 * account can briefly have no profile document. Retry a few times before reporting it missing.
 */
async function loadProfile(uid: string) {
  for (let attempt = 0; ; attempt++) {
    const profile = await getProfile(uid);
    if (profile || attempt >= 4) return profile;
    await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)));
  }
}

function DisplayNameEditor({ uid, name, onSaved }: { uid: string; name: string; onSaved: (name: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  async function save(event?: FormEvent) {
    event?.preventDefault();
    const next = (draft ?? '').trim();
    if (!next) {
      setFeedback({ kind: 'error', text: 'Enter a display name.' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      await updateDisplayName(next);
      await updateOwnProfile(uid, { displayName: next });
      onSaved(next.slice(0, 80));
      setDraft(null);
      setFeedback({ kind: 'success', text: 'Display name saved.' });
    } catch (error) {
      setFeedback({ kind: 'error', text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      setDraft(null);
      setFeedback(null);
    }
  }

  return (
    <div className={styles.stack}>
      {draft === null ? (
        <div className={page.inline}>
          <span>{name || 'Not set'}</span>
          <button type="button" className={page.ghost} onClick={() => { setDraft(name); setFeedback(null); }}>Edit</button>
        </div>
      ) : (
        <form className={page.inline} onSubmit={save}>
          <label className={page.visuallyHidden} htmlFor="display-name">Display name</label>
          <input
            id="display-name" className={page.input} value={draft} maxLength={80} autoFocus autoComplete="name"
            onChange={event => setDraft(event.target.value)} onKeyDown={onKeyDown} disabled={busy}
          />
          <button type="submit" className={page.primary} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
          <button type="button" className={page.ghost} disabled={busy} onClick={() => setDraft(null)}>Cancel</button>
        </form>
      )}
      <FeedbackLine feedback={feedback} />
    </div>
  );
}

function EmailStatus({ session }: { session: SignedInSession }) {
  const { user } = session;
  const [busy, setBusy] = useState<'resend' | 'refresh' | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);

  async function run(action: 'resend' | 'refresh') {
    setBusy(action);
    setFeedback(null);
    try {
      if (action === 'resend') {
        await resendVerification();
        setFeedback({ kind: 'success', text: `Verification email sent to ${user.email ?? 'your address'}.` });
      } else {
        const refreshed = await refreshUser();
        setFeedback(refreshed?.emailVerified
          ? { kind: 'success', text: 'Email verified.' }
          : { kind: 'error', text: 'Still not verified. Open the link in the email, then try again.' });
      }
    } catch (error) {
      setFeedback({ kind: 'error', text: errorMessage(error) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={styles.stack}>
      <div className={page.inline}>
        <span>{user.email ?? 'None'}</span>
        {user.emailVerified ? (
          <span className={page.chip} style={toneStyle('var(--green)')}>
            <span className={page.glyph} aria-hidden="true">✓</span>Verified
          </span>
        ) : (
          <span className={page.chip} style={toneStyle('var(--coral)')}>
            <span className={page.glyph} aria-hidden="true">!</span>Not verified
          </span>
        )}
      </div>
      {!user.emailVerified && user.email && (
        <div className={page.inline}>
          <button type="button" className={page.button} disabled={busy !== null} onClick={() => run('resend')}>
            {busy === 'resend' ? 'Sending…' : 'Resend verification email'}
          </button>
          <button type="button" className={page.ghost} disabled={busy !== null} onClick={() => run('refresh')}>
            {busy === 'refresh' ? 'Checking…' : 'I’ve verified — refresh'}
          </button>
        </div>
      )}
      <FeedbackLine feedback={feedback} />
    </div>
  );
}

function SecuritySection({ session }: { session: SignedInSession }) {
  const { user } = session;
  const hasPassword = user.providers.includes('password');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  async function sendReset() {
    if (!user.email) return;
    setBusy(true);
    setFeedback(null);
    try {
      await requestPasswordReset(user.email);
      setFeedback({ kind: 'success', text: `Password reset email sent to ${user.email}.` });
    } catch (error) {
      setFeedback({ kind: 'error', text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={page.section} aria-labelledby="security-title">
      <div className={page.sectionHead}><h2 id="security-title" className={page.sectionTitle}>Security</h2></div>
      <div className={`${page.sectionBody} ${styles.stack}`}>
        {hasPassword && user.email ? (
          <>
            <p className={page.body}>Change your password through a reset link sent to your email address.</p>
            <div><button type="button" className={page.button} disabled={busy} onClick={sendReset}>
              {busy ? 'Sending…' : 'Send password reset email'}
            </button></div>
          </>
        ) : (
          <p className={page.body}>You sign in with Google, so your password and two-step verification are managed in your Google account.</p>
        )}
        <FeedbackLine feedback={feedback} />
      </div>
    </section>
  );
}

function PreferencesForm({ uid, profile }: { uid: string; profile: UserProfile }) {
  const [saved, setSaved] = useState<Preferences>(profile.preferences);
  const [draft, setDraft] = useState<Preferences>(profile.preferences);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const dirty = draft.mapQuality !== saved.mapQuality || draft.defaultView !== saved.defaultView;

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await updateOwnProfile(uid, { preferences: draft });
      setSaved(draft);
      setFeedback({ kind: 'success', text: 'Preferences saved.' });
    } catch (error) {
      setFeedback({ kind: 'error', text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.stack} onSubmit={save}>
      <div className={styles.fields}>
        <label className={page.field}>
          <span className={page.fieldLabel}>Map rendering quality</span>
          <select className={page.select} value={draft.mapQuality} disabled={busy}
            onChange={event => setDraft({ ...draft, mapQuality: event.target.value as MapQualityPreference })}>
            {MAP_QUALITY.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className={page.field}>
          <span className={page.fieldLabel}>Default Studio view</span>
          <select className={page.select} value={draft.defaultView} disabled={busy}
            onChange={event => setDraft({ ...draft, defaultView: event.target.value as DefaultViewPreference })}>
            {DEFAULT_VIEW.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
      </div>
      <div className={page.inline}>
        <button type="submit" className={page.primary} disabled={busy || !dirty}>
          {busy ? 'Saving…' : dirty ? 'Save preferences' : 'Saved'}
        </button>
        <span className={page.note}>Stored with your profile so they follow you between devices.</span>
      </div>
      <FeedbackLine feedback={feedback} />
    </form>
  );
}
