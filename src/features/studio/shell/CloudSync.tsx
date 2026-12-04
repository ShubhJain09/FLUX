import { useCallback, useEffect, useRef, useState } from 'react';
import { isAuthConfigured } from '../../account/config';
import { useSession } from '../../account/session';
import { ProjectConflictError } from '../../account/types';
import { QUALITY_PREFERENCE_KEY } from '../map/quality';
import { useStudio } from '../state/StudioStore';
import styles from './CloudSync.module.css';

// The Firestore layer loads only when a signed-in user saves or opens a project.
const data = () => import('../../account/service/data');

function projectParam() {
  return new URLSearchParams(window.location.search).get('project');
}

function setProjectParam(id: string | null) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set('project', id); else url.searchParams.delete('project');
  window.history.replaceState(null, '', url);
}

/**
 * Workspace synchronisation for Studio. Local autosave continues for networks not saved to the workspace.
 * Saves carry the revision this editor loaded; if the cloud copy moved on, the user chooses
 * between reloading it and saving a copy, so neither side is overwritten silently.
 */
export function CloudSync() {
  const { state, dispatch } = useStudio();
  const session = useSession();
  const [error, setError] = useState<string | null>(null);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const opened = useRef<string | null>(null);
  const uid = session.user?.uid ?? null;
  const requested = projectParam();

  const open = useCallback(async (projectId: string) => {
    if (!uid) return;
    setError(null);
    try {
      const project = await (await data()).getProject(uid, projectId);
      dispatch({ type: 'cloud-opened', projectId, name: project.name, revision: project.revision, document: project.document });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'This project could not be opened.');
    }
  }, [uid, dispatch]);

  // Open ?project= once the session is known; apply saved view and quality preferences.
  useEffect(() => {
    if (!uid) return;
    if (requested && opened.current !== requested) {
      opened.current = requested;
      void open(requested);
    }
    void data().then(api => api.getProfile(uid)).then(profile => {
      if (!profile) return;
      try { localStorage.setItem(QUALITY_PREFERENCE_KEY, profile.preferences.mapQuality); } catch { /* storage unavailable */ }
      if (requested) return;
      if (profile.preferences.defaultView === 'schematic') dispatch({ type: 'set-view', viewMode: 'schematic' });
      if (profile.preferences.defaultView === 'plan') dispatch({ type: 'set-camera', cameraView: 'plan' });
    }).catch(() => undefined);
  }, [uid, requested, open, dispatch]);

  const save = useCallback(async () => {
    if (!uid || !state.cloud || state.cloud.status === 'saving') return;
    dispatch({ type: 'cloud-status', status: 'saving' });
    try {
      const revision = await (await data()).saveProject(uid, state.cloud.projectId, state.document, state.cloud.revision);
      dispatch({ type: 'cloud-saved', revision });
    } catch (cause) {
      if (cause instanceof ProjectConflictError) dispatch({ type: 'cloud-status', status: 'conflict' });
      else dispatch({ type: 'cloud-status', status: 'error', message: cause instanceof Error ? cause.message : 'Save failed.' });
    }
  }, [uid, state.cloud, state.document, dispatch]);

  async function saveNew(projectName: string) {
    if (!uid) return;
    setError(null);
    try {
      const id = await (await data()).createProject(uid, projectName, state.document);
      dispatch({ type: 'cloud-opened', projectId: id, name: projectName.trim() || 'Untitled network', revision: 1, document: state.document });
      opened.current = id;
      setProjectParam(id);
      setNaming(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Save failed.');
    }
  }

  // Ctrl/⌘+S saves to the workspace when a cloud project is open.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's' && state.cloud) {
        event.preventDefault();
        void save();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [save, state.cloud]);

  if (!isAuthConfigured || session.status === 'unconfigured') return null;
  if (session.status !== 'signed-in') {
    return requested
      ? <a className={styles.link} href={`/signin?next=${encodeURIComponent(`/studio?project=${requested}`)}`}>Sign in to open</a>
      : null;
  }
  if (session.suspended) return <span className={styles.status} data-tone="bad">Suspended</span>;

  const cloud = state.cloud;
  if (!cloud) {
    if (requested && !error) return <span className={styles.status} role="status">Opening…</span>;
    return (
      <div className={styles.sync}>
        <button type="button" className={styles.button} aria-label="Save to workspace" aria-expanded={naming}
          title="Save this network to your workspace"
          onClick={() => { setName(state.document.place?.name ?? state.document.title); setNaming(open => !open); }}>
          Save
        </button>
        {naming && (
          <form className={styles.popover} onSubmit={event => { event.preventDefault(); void saveNew(name); }}>
            <label className={styles.label} htmlFor="cloud-name">Project name</label>
            <input id="cloud-name" className={styles.input} value={name} maxLength={80} autoFocus
              onChange={event => setName(event.target.value)}
              onKeyDown={event => { if (event.key === 'Escape') setNaming(false); }} />
            <button type="submit" className={styles.primary}>Save</button>
          </form>
        )}
        {error && <span className={styles.status} data-tone="bad" role="alert" title={error}>Not saved</span>}
      </div>
    );
  }

  // Compact chip in the bar; the project name and less frequent actions live in its popover.
  return (
    <div className={styles.sync} data-testid="cloud-sync" data-status={cloud.status}>
      <span className={styles.hidden}>{cloud.name}</span>
      {cloud.status === 'saved' && (
        <button type="button" className={styles.chip} data-tone="good" aria-expanded={naming} title={`${cloud.name} · saved to workspace`}
          onClick={() => setNaming(open => !open)}>Saved</button>
      )}
      {cloud.status === 'saving' && <span className={styles.status} role="status">Saving…</span>}
      {cloud.status === 'dirty' && (
        <button type="button" className={styles.button} aria-label="Save changes" title={`Save ${cloud.name} (Ctrl/⌘ S)`}
          onClick={() => void save()}>Save</button>
      )}
      {(cloud.status === 'error' || cloud.status === 'conflict') && (
        <button type="button" className={styles.chip} data-tone="bad" aria-expanded aria-label={cloud.status === 'conflict' ? 'Changed elsewhere' : 'Save failed'}
          onClick={() => setNaming(open => !open)}>{cloud.status === 'conflict' ? 'Conflict' : 'Not saved'}</button>
      )}
      {(naming || cloud.status === 'conflict' || cloud.status === 'error') && (
        <div className={styles.popover} role="group" aria-label="Workspace project">
          <p className={styles.label}>Workspace project</p>
          <p className={styles.name}>{cloud.name}</p>
          {cloud.status === 'conflict' && (
            <>
              <p className={styles.note} role="alert">This project was changed elsewhere since you opened it. Nothing has been overwritten.</p>
              <button type="button" className={styles.primary} onClick={() => void open(cloud.projectId)}>Load cloud version</button>
              <button type="button" className={styles.button} onClick={() => void saveNew(`${cloud.name} (copy)`)}>Save as copy</button>
            </>
          )}
          {cloud.status === 'error' && (
            <>
              <p className={styles.note} role="alert">{cloud.message ?? 'Save failed.'}</p>
              <button type="button" className={styles.primary} onClick={() => void save()}>Retry</button>
            </>
          )}
          <a className={styles.quiet} href="/workspace">Open workspace</a>
          <button type="button" className={styles.quiet} title="Stop syncing; keep editing locally"
            onClick={() => { dispatch({ type: 'cloud-detach' }); setProjectParam(null); opened.current = null; setNaming(false); }}>
            Close project
          </button>
        </div>
      )}
    </div>
  );
}
