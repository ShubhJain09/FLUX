import { useCallback, useMemo, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { StudioDocument } from '../../studio/model/document';
import { loadSavedDocument } from '../../studio/model/persistence';
import { scenarios } from '../../studio/model/scenarios';
import type { Headline } from '../../studio/state/studioView';
import { createProject, deleteProject, duplicateProject, listProjects, renameProject } from '../service/data';
import type { ProjectSummary } from '../types';
import { AccountShell, type SignedInSession } from './AccountShell';
import { FeedbackLine, toneStyle, type Feedback } from './Feedback';
import { errorMessage, formatDateTime, formatRelative } from './format';
import { useLoader } from './useLoader';
import page from './Page.module.css';
import styles from './WorkspacePage.module.css';

/** Solver classification recorded at save time. Colour is always paired with a glyph and words. */
const STATUS: Record<Headline, { label: string; glyph: string; color: string }> = {
  unique: { label: 'Exactly one solution', glyph: '=', color: 'var(--green)' },
  infinite: { label: 'Multiple solutions', glyph: '?', color: 'var(--amber)' },
  inconsistent: { label: 'No solution', glyph: '!', color: 'var(--coral)' },
  infeasible: { label: 'Physically infeasible', glyph: '!', color: 'var(--coral)' },
  invalid: { label: 'Invalid input', glyph: '×', color: 'var(--coral)' },
  empty: { label: 'Empty', glyph: '·', color: 'var(--ink-3)' },
};

const studioUrl = (id: string) => `/studio?project=${encodeURIComponent(id)}`;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

export function WorkspacePage() {
  return <AccountShell page="workspace">{session => <Workspace session={session} />}</AccountShell>;
}

function Workspace({ session }: { session: SignedInSession }) {
  const { uid } = session.user;
  // A suspended profile is refused by Firestore rules; do not make calls that can only fail.
  const load = useCallback(() => listProjects(uid), [uid]);
  const projects = useLoader(session.suspended ? null : load);
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const count = projects.data?.length;
  return (
    <>
      <header className={page.header}>
        <div>
          <p className={page.kicker}>Saved networks</p>
          <h1 className={page.title}>My workspace</h1>
          <p className={page.meta} aria-live="polite">
            {count === undefined ? ' ' : count === 0 ? 'No saved networks yet' : plural(count, 'saved network')}
          </p>
        </div>
        {!session.suspended && (
          <button type="button" className={page.primary} aria-expanded={creating} aria-controls="new-project"
            onClick={() => setCreating(open => !open)}>
            {creating ? 'Close' : 'New project'}
          </button>
        )}
      </header>

      {creating && <NewProject uid={uid} onCancel={() => setCreating(false)} />}

      <div className={styles.feedback}><FeedbackLine feedback={feedback} /></div>

      {session.suspended ? (
        <p className={page.note}>Saved projects are unavailable while access is suspended.</p>
      ) : projects.state === 'error' ? (
        <div className={page.errorBox} role="alert">
          <span>Your projects could not be loaded. {projects.error}</span>
          <button type="button" className={page.button} onClick={projects.reload}>Retry</button>
        </div>
      ) : projects.state === 'ready' ? (
        projects.data.length === 0 ? (
          <section className={`${page.section} ${styles.empty}`}>
            <p className={page.kicker}>Empty workspace</p>
            <p className={page.body}>
              Networks you save from Studio appear here, with their solver status at the time of saving.
              Start from a blank network, one of the demonstration scenarios, or the network last edited in Studio on this browser.
            </p>
            {!creating && <button type="button" className={page.button} onClick={() => setCreating(true)}>New project</button>}
          </section>
        ) : (
          <ProjectList
            uid={uid} projects={projects.data} onChange={projects.setData} onReload={projects.reload} onFeedback={setFeedback}
          />
        )
      ) : (
        <div className={page.section} aria-busy="true" aria-label="Loading projects">
          {[0, 1, 2].map(index => <div key={index} className={styles.skeletonRow}><span className={page.placeholder} /></div>)}
        </div>
      )}
    </>
  );
}

interface Template { id: string; name: string; summary: string; build: () => StudioDocument }

function NewProject({ uid, onCancel }: { uid: string; onCancel: () => void }) {
  const templates = useMemo<Template[]>(() => {
    const guest = loadSavedDocument();
    const blank = scenarios.find(entry => entry.id === 'blank');
    return [
      ...guest ? [{
        id: 'guest', name: guest.title || 'My local network',
        summary: `The network saved in this browser: ${plural(guest.network.junctions.length, 'junction')}, ${plural(guest.network.roads.length, 'road')}.`,
        build: () => guest,
      }] : [],
      ...blank ? [blank] : [],
      ...scenarios.filter(entry => entry.id !== 'blank'),
    ];
  }, []);
  const [choice, setChoice] = useState(templates[0]!.id);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selected = templates.find(entry => entry.id === choice) ?? templates[0]!;

  async function create(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const id = await createProject(uid, name.trim() || selected.name, selected.build());
      window.location.assign(studioUrl(id));
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  }

  return (
    <section id="new-project" className={page.section} aria-labelledby="new-project-title">
      <div className={page.sectionHead}><h2 id="new-project-title" className={page.sectionTitle}>New project</h2></div>
      <form className={page.sectionBody} onSubmit={create}>
        <fieldset className={styles.templates} disabled={busy}>
          <legend className={page.fieldLabel}>Start from</legend>
          {templates.map(template => (
            <label key={template.id} className={styles.template}>
              <input type="radio" name="template" value={template.id} checked={choice === template.id}
                onChange={() => setChoice(template.id)} />
              <span>
                <span className={styles.templateName}>
                  {template.id === 'guest' ? 'Save the network from this browser' : template.name}
                </span>
                <span className={styles.templateSummary}>{template.summary}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className={styles.createRow}>
          <label className={page.field}>
            <span className={page.fieldLabel}>Project name</span>
            <input className={page.input} value={name} maxLength={80} placeholder={selected.name} disabled={busy}
              onChange={event => setName(event.target.value)} />
          </label>
          <div className={page.inline}>
            <button type="submit" className={page.primary} disabled={busy}>{busy ? 'Creating…' : 'Create and open in Studio'}</button>
            <button type="button" className={page.ghost} disabled={busy} onClick={onCancel}>Cancel</button>
          </div>
        </div>
        {error && <p className={page.error} role="alert">{error}</p>}
      </form>
    </section>
  );
}

interface ListProps {
  uid: string;
  projects: ProjectSummary[];
  onChange: (projects: ProjectSummary[]) => void;
  onReload: () => void;
  onFeedback: (feedback: Feedback) => void;
}

function ProjectList({ uid, projects, onChange, onReload, onFeedback }: ListProps) {
  return (
    <section className={page.section} aria-labelledby="projects-title">
      <div className={page.sectionHead}>
        <h2 id="projects-title" className={page.sectionTitle}>Projects</h2>
        <span className={page.note}>Status is the solver classification when last saved.</span>
      </div>
      <div className={styles.columns} aria-hidden="true">
        <span>Name</span><span>Status</span><span>Last modified</span><span />
      </div>
      <ul className={styles.list}>
        {projects.map(project => (
          <ProjectRow key={project.id} uid={uid} project={project} onFeedback={onFeedback} onReload={onReload}
            onRenamed={name => onChange(projects.map(entry => entry.id === project.id ? { ...entry, name, updatedAt: new Date() } : entry))}
            onDeleted={() => onChange(projects.filter(entry => entry.id !== project.id))} />
        ))}
      </ul>
    </section>
  );
}

interface RowProps {
  uid: string;
  project: ProjectSummary;
  onRenamed: (name: string) => void;
  onDeleted: () => void;
  onReload: () => void;
  onFeedback: (feedback: Feedback) => void;
}

function ProjectRow({ uid, project, onRenamed, onDeleted, onReload, onFeedback }: RowProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState<'rename' | 'duplicate' | 'delete' | null>(null);
  const status = STATUS[project.status] ?? STATUS.invalid;

  async function act(kind: 'rename' | 'duplicate' | 'delete', action: () => Promise<unknown>, success: string, after: () => void) {
    setBusy(kind);
    onFeedback(null);
    try {
      await action();
      after();
      onFeedback({ kind: 'success', text: success });
    } catch (error) {
      onFeedback({ kind: 'error', text: errorMessage(error) });
    } finally {
      setBusy(null);
    }
  }

  function rename(event?: FormEvent) {
    event?.preventDefault();
    const next = (draft ?? '').trim();
    if (!next || next === project.name) {
      setDraft(null);
      return;
    }
    void act('rename', () => renameProject(uid, project.id, next), `Renamed to “${next}”.`, () => {
      setDraft(null);
      onRenamed(next.slice(0, 80));
    });
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      setDraft(null);
    }
  }

  return (
    <li className={styles.row}>
      <div className={styles.nameCell}>
        {draft === null ? (
          <a className={styles.name} href={studioUrl(project.id)}>{project.name}</a>
        ) : (
          <form className={page.inline} onSubmit={rename}>
            <label className={page.visuallyHidden} htmlFor={`rename-${project.id}`}>New name for {project.name}</label>
            <input id={`rename-${project.id}`} className={page.input} value={draft} maxLength={80} autoFocus
              onFocus={event => event.target.select()}
              disabled={busy === 'rename'} onChange={event => setDraft(event.target.value)} onKeyDown={onKeyDown} />
            <button type="submit" className={page.button} disabled={busy === 'rename'}>Save</button>
            <button type="button" className={page.ghost} onClick={() => setDraft(null)}>Cancel</button>
          </form>
        )}
        <span className={page.mono}>
          {plural(project.junctions, 'junction')} · {plural(project.roads, 'road')} · {plural(project.sensors, 'sensor')}
        </span>
      </div>
      <div>
        <span className={page.chip} style={toneStyle(status.color)}>
          <span className={page.glyph} aria-hidden="true">{status.glyph}</span>{status.label}
        </span>
      </div>
      <div className={styles.modified}>
        <span className={styles.mobileLabel}>Modified </span>
        <time dateTime={project.updatedAt?.toISOString()} title={formatDateTime(project.updatedAt)}>
          {formatRelative(project.updatedAt)}
        </time>
      </div>
      <div className={styles.actions}>
        {confirming ? (
          <div className={styles.confirm} role="group" aria-label={`Confirm deleting ${project.name}`}>
            <span>Delete “{project.name}”? This cannot be undone.</span>
            <div className={page.inline}>
              <button type="button" className={page.danger} disabled={busy !== null} autoFocus
                onClick={() => act('delete', () => deleteProject(uid, project.id), `Deleted “${project.name}”.`, onDeleted)}>
                {busy === 'delete' ? 'Deleting…' : 'Delete'}
              </button>
              <button type="button" className={page.ghost} disabled={busy !== null} onClick={() => setConfirming(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <>
            <a className={page.button} href={studioUrl(project.id)} aria-label={`Open ${project.name} in Studio`}>Open</a>
            <button type="button" className={page.ghost} disabled={busy !== null || draft !== null}
              aria-label={`Rename ${project.name}`} onClick={() => setDraft(project.name)}>Rename</button>
            <button type="button" className={page.ghost} disabled={busy !== null} aria-label={`Duplicate ${project.name}`}
              onClick={() => act('duplicate', () => duplicateProject(uid, project.id), `Duplicated “${project.name}”.`, onReload)}>
              {busy === 'duplicate' ? 'Duplicating…' : 'Duplicate'}
            </button>
            <button type="button" className={`${page.ghost} ${styles.deleteButton}`} disabled={busy !== null}
              aria-label={`Delete ${project.name}`} onClick={() => setConfirming(true)}>Delete</button>
          </>
        )}
      </div>
    </li>
  );
}
