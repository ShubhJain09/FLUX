import { useCallback, useMemo, useState } from 'react';
import { adminActivity, adminProfiles, adminStats, setProfileStatus, type AdminProfileRow } from '../service/data';
import type { ActivityType } from '../types';
import { AccountShell, type SignedInSession } from './AccountShell';
import { FeedbackLine, toneStyle, type Feedback } from './Feedback';
import { errorMessage, formatDateTime, formatDay, formatRelative } from './format';
import { useLoader } from './useLoader';
import page from './Page.module.css';
import styles from './AdminPage.module.css';

const ACTIVITY_LABELS: Record<ActivityType, string> = {
  'sign-up': 'Signed up', 'sign-in': 'Signed in', 'project-create': 'Created a project',
  'project-save': 'Saved a project', 'project-delete': 'Deleted a project',
};

const shortId = (uid: string) => uid.length > 10 ? `${uid.slice(0, 6)}…${uid.slice(-3)}` : uid;

export function AdminPage() {
  return <AccountShell page="admin">{session => <Control session={session} />}</AccountShell>;
}

function Control({ session }: { session: SignedInSession }) {
  if (!session.isAdmin) {
    // No admin API is called here; Firestore rules would refuse it anyway.
    return (
      <section className={`${page.section} ${styles.denied}`} aria-labelledby="denied-title">
        <p className={page.kicker}>FLUX Control</p>
        <h1 id="denied-title" className={styles.deniedTitle}>Administrator access required</h1>
        <p className={page.body}>
          This area is limited to accounts holding the administrator role. Roles are granted only by the project
          owner through the Firebase Console or a trusted script, never from inside the app.
        </p>
        <a className={page.button} href="/workspace">Go to my workspace</a>
      </section>
    );
  }
  return <AdminConsole uid={session.user.uid} />;
}

function AdminConsole({ uid }: { uid: string }) {
  const stats = useLoader(adminStats);
  const loadProfiles = useCallback(() => adminProfiles(), []);
  const profiles = useLoader(loadProfiles);
  const loadActivity = useCallback(() => adminActivity(50), []);
  const activity = useLoader(loadActivity);

  return (
    <>
      <header className={page.header}>
        <div>
          <p className={page.kicker}>Administration</p>
          <h1 className={page.title}>FLUX Control</h1>
          <p className={page.lede}>Counts and records read directly from Firestore. Nothing here is estimated.</p>
        </div>
      </header>

      <section className={page.section} aria-labelledby="stats-title">
        <div className={page.sectionHead}>
          <h2 id="stats-title" className={page.sectionTitle}>Totals</h2>
          {stats.state === 'error' && <button type="button" className={page.button} onClick={stats.reload}>Retry</button>}
        </div>
        {stats.state === 'error' ? (
          <p className={`${page.error} ${styles.pad}`} role="alert">Totals could not be loaded. {stats.error}</p>
        ) : (
          <dl className={styles.stats}>
            <Stat label="Registered profiles" value={stats.data?.registeredProfiles} footnote="*" />
            <Stat label="Saved projects" value={stats.data?.savedProjects} />
            <Stat label="Suspended profiles" value={stats.data?.suspendedProfiles} />
            <Stat label="Administrators" value={stats.data?.administrators} />
          </dl>
        )}
        <p className={`${page.note} ${styles.footnote}`}>
          * Profiles created on first sign-in in Firestore. Firebase Auth account totals are only visible in the
          Firebase Console or via the Admin SDK.
        </p>
      </section>

      <ProfilesSection ownUid={uid} profiles={profiles} />

      <section className={page.section} aria-labelledby="activity-title">
        <div className={page.sectionHead}>
          <h2 id="activity-title" className={page.sectionTitle}>Recent activity</h2>
          <span className={page.note}>Recorded application events (sign-ups, sign-ins, project changes)</span>
        </div>
        {activity.state === 'error' ? (
          <div className={`${page.errorBox} ${styles.inset}`} role="alert">
            <span>Activity could not be loaded. {activity.error}</span>
            <button type="button" className={page.button} onClick={activity.reload}>Retry</button>
          </div>
        ) : activity.state !== 'ready' ? (
          <div className={styles.pad} aria-busy="true" aria-label="Loading activity"><span className={page.placeholder} /></div>
        ) : activity.data.length === 0 ? (
          <p className={`${page.note} ${styles.pad}`}>No events recorded yet.</p>
        ) : (
          <ol className={styles.activity}>
            {activity.data.map(event => (
              <li key={event.id}>
                <span>{ACTIVITY_LABELS[event.type] ?? event.type}</span>
                <span className={page.mono} title={event.uid}>{shortId(event.uid)}</span>
                <time className={styles.when} dateTime={event.at?.toISOString()} title={formatDateTime(event.at)}>
                  {formatRelative(event.at)}
                </time>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className={page.section} aria-labelledby="access-title">
        <div className={page.sectionHead}><h2 id="access-title" className={page.sectionTitle}>Access management</h2></div>
        <ul className={styles.notes}>
          <li>Administrator roles are granted only through the Firebase Console or <code>scripts/grant-admin.mjs</code> run by the project owner. This console cannot edit roles, and no user can grant themselves one.</li>
          <li>Suspension is application-level: Firestore Security Rules stop a suspended profile from reading or writing saved projects. The person can still sign in and use Studio with networks kept in their browser.</li>
          <li>Disabling or deleting a Firebase Auth account needs the Admin SDK or the Firebase Console, which are never exposed to the browser.</li>
        </ul>
      </section>
    </>
  );
}

function Stat({ label, value, footnote }: { label: string; value: number | undefined; footnote?: string }) {
  return (
    <div className={styles.stat}>
      <dt>{label}{footnote && <span aria-hidden="true"> {footnote}</span>}</dt>
      <dd>{value === undefined ? <span className={page.placeholder} aria-label="Loading" /> : value.toLocaleString()}</dd>
    </div>
  );
}

type ProfilesLoader = ReturnType<typeof useLoader<AdminProfileRow[]>>;

function ProfilesSection({ ownUid, profiles }: { ownUid: string; profiles: ProfilesLoader }) {
  const [search, setSearch] = useState('');
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const rows = profiles.data;
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!rows || !term) return rows ?? [];
    return rows.filter(row => row.displayName.toLowerCase().includes(term) || (row.email ?? '').toLowerCase().includes(term));
  }, [rows, search]);

  async function changeStatus(row: AdminProfileRow) {
    const next = row.status === 'suspended' ? 'active' : 'suspended';
    setBusy(row.uid);
    setFeedback(null);
    try {
      await setProfileStatus(row.uid, next);
      profiles.setData((rows ?? []).map(entry => entry.uid === row.uid ? { ...entry, status: next } : entry));
      setConfirming(null);
      setFeedback({ kind: 'success', text: `${row.displayName || row.email || 'Profile'} ${next === 'suspended' ? 'suspended' : 'restored'}.` });
    } catch (error) {
      setFeedback({ kind: 'error', text: errorMessage(error) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className={page.section} aria-labelledby="profiles-title">
      <div className={page.sectionHead}>
        <h2 id="profiles-title" className={page.sectionTitle}>Registered profiles</h2>
        <label className={styles.search}>
          <span className={page.visuallyHidden}>Search profiles by name or email</span>
          <input className={page.input} type="search" placeholder="Search name or email" value={search}
            onChange={event => setSearch(event.target.value)} disabled={!rows} />
        </label>
      </div>
      <div className={styles.inset}><FeedbackLine feedback={feedback} /></div>
      {profiles.state === 'error' ? (
        <div className={`${page.errorBox} ${styles.inset}`} role="alert">
          <span>Profiles could not be loaded. {profiles.error}</span>
          <button type="button" className={page.button} onClick={profiles.reload}>Retry</button>
        </div>
      ) : !rows ? (
        <div className={styles.pad} aria-busy="true" aria-label="Loading profiles"><span className={page.placeholder} /></div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <caption className={page.visuallyHidden}>
              {search ? `${filtered.length} of ${rows.length} profiles match “${search}”` : `${rows.length} most recent profiles`}
            </caption>
            <thead>
              <tr><th scope="col">Name</th><th scope="col">Created</th><th scope="col">Projects</th><th scope="col">Access</th><th scope="col"><span className={page.visuallyHidden}>Actions</span></th></tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={5} className={page.note}>{search ? 'No profiles match this search.' : 'No profiles yet.'}</td></tr>
              )}
              {filtered.map(row => {
                const label = row.displayName || row.email || shortId(row.uid);
                const suspended = row.status === 'suspended';
                // Administrators (including you) are managed outside the app, so they are not suspendable here.
                const manageable = !row.admin && row.uid !== ownUid;
                return (
                  <tr key={row.uid}>
                    <th scope="row">
                      <span className={styles.person}>
                        <span className={styles.personName}>
                          {label}
                          {row.admin && <span className={styles.role}>Admin</span>}
                          {row.uid === ownUid && <span className={page.note}>(you)</span>}
                        </span>
                        <span className={page.mono}>{row.email ?? 'No email'}</span>
                      </span>
                    </th>
                    <td>{formatDay(row.createdAt)}</td>
                    <td className={styles.number}>{row.projectCount}</td>
                    <td>
                      <span className={page.chip} style={toneStyle(suspended ? 'var(--coral)' : 'var(--green)')}>
                        <span className={page.glyph} aria-hidden="true">{suspended ? '!' : '■'}</span>
                        {suspended ? 'Suspended' : 'Active'}
                      </span>
                    </td>
                    <td className={styles.actionCell}>
                      {!manageable ? null : confirming === row.uid ? (
                        <span className={styles.confirm} role="group" aria-label={`Confirm access change for ${label}`}>
                          <span>{suspended ? `Restore access for ${label}?` : `Suspend ${label}?`}</span>
                          <button type="button" className={suspended ? page.button : page.danger} autoFocus
                            disabled={busy === row.uid} onClick={() => changeStatus(row)}>
                            {busy === row.uid ? 'Saving…' : 'Confirm'}
                          </button>
                          <button type="button" className={page.ghost} disabled={busy === row.uid} onClick={() => setConfirming(null)}>Cancel</button>
                        </span>
                      ) : (
                        <button type="button" className={suspended ? page.button : page.ghost}
                          onClick={() => { setConfirming(row.uid); setFeedback(null); }}>
                          {suspended ? 'Restore access' : 'Suspend'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
