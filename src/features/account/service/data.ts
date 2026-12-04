import {
  addDoc, collection, collectionGroup, deleteDoc, doc, getCountFromServer, getDoc, getDocs, limit, orderBy, query,
  runTransaction, serverTimestamp, setDoc, Timestamp, updateDoc, where, type DocumentData,
} from 'firebase/firestore';
import { hasGeography, type StudioDocument } from '../../studio/model/document';
import { parseDocument, serializeDocument } from '../../studio/model/persistence';
import { buildStudioDerived, type Headline } from '../../studio/state/studioView';
import {
  ProjectConflictError, type ActivityRecord, type ActivityType, type AdminStats, type Preferences, type Project,
  type ProjectSummary, type SessionUser, type UserProfile,
} from '../types';
import { firebase } from './firebase';

/*
 * Firestore layout (enforced by firestore.rules):
 *   users/{uid}                     profile; `status` is admin-controlled
 *   users/{uid}/projects/{id}       private saved networks (owner only; admins read)
 *   roles/{uid}                     { admin: true } — written only from the Console or a trusted script
 *   activity/{id}                   append-only events, readable by admins only
 */

const DEFAULT_PREFERENCES: Preferences = { mapQuality: 'auto', defaultView: '3d' };
/** Firestore documents are capped at 1 MiB; keep headroom for metadata. */
const MAX_DOCUMENT_CHARS = 800_000;

const date = (value: unknown) => value instanceof Timestamp ? value.toDate() : null;
const db = () => firebase().db;

// ── Profiles ───────────────────────────────────────────────────────────────

function toProfile(uid: string, data: DocumentData): UserProfile {
  const preferences = { ...DEFAULT_PREFERENCES, ...data.preferences as Partial<Preferences> | undefined };
  return {
    uid, displayName: String(data.displayName ?? ''), email: data.email ?? null, photoURL: data.photoURL ?? null,
    createdAt: date(data.createdAt), updatedAt: date(data.updatedAt), preferences,
    status: data.status === 'suspended' ? 'suspended' : 'active',
  };
}

/** Creates the profile on first sign-in; otherwise refreshes the provider-sourced fields. */
export async function ensureProfile(user: SessionUser): Promise<UserProfile> {
  const ref = doc(db(), 'users', user.uid);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) {
    await setDoc(ref, {
      displayName: (user.displayName ?? user.email?.split('@')[0] ?? 'FLUX user').slice(0, 80),
      email: user.email, photoURL: user.photoURL, preferences: DEFAULT_PREFERENCES, status: 'active',
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  } else if (snapshot.data().photoURL !== user.photoURL || snapshot.data().email !== user.email) {
    await updateDoc(ref, { photoURL: user.photoURL, email: user.email, updatedAt: serverTimestamp() });
  }
  return toProfile(user.uid, (await getDoc(ref)).data()!);
}

export async function getProfile(uid: string) {
  const snapshot = await getDoc(doc(db(), 'users', uid));
  return snapshot.exists() ? toProfile(uid, snapshot.data()) : null;
}

export function updateOwnProfile(uid: string, changes: { displayName?: string; preferences?: Preferences }) {
  return updateDoc(doc(db(), 'users', uid), {
    ...changes.displayName !== undefined ? { displayName: changes.displayName.trim().slice(0, 80) } : {},
    ...changes.preferences ? { preferences: changes.preferences } : {},
    updatedAt: serverTimestamp(),
  });
}

export async function isAdministrator(uid: string) {
  try {
    const snapshot = await getDoc(doc(db(), 'roles', uid));
    return snapshot.exists() && snapshot.data().admin === true;
  } catch {
    return false;
  }
}

// ── Activity (append-only, real events only) ───────────────────────────────

export async function recordActivity(uid: string, type: ActivityType) {
  try {
    await addDoc(collection(db(), 'activity'), { uid, type, at: serverTimestamp() });
  } catch {
    // Activity is best-effort and must never block the user's action.
  }
}

// ── Projects ───────────────────────────────────────────────────────────────

function summarize(document: StudioDocument) {
  const { network } = document;
  return {
    junctions: network.junctions.length, roads: network.roads.length, sensors: network.sensors?.length ?? 0,
    status: buildStudioDerived(document).headline,
  };
}

function toSummary(id: string, data: DocumentData): ProjectSummary {
  return {
    id, name: String(data.name ?? 'Untitled'), createdAt: date(data.createdAt), updatedAt: date(data.updatedAt),
    revision: Number(data.revision ?? 0),
    junctions: Number(data.summary?.junctions ?? 0), roads: Number(data.summary?.roads ?? 0),
    sensors: Number(data.summary?.sensors ?? 0), status: (data.summary?.status ?? 'invalid') as Headline,
  };
}

function encode(document: StudioDocument) {
  // Stored as JSON text: Firestore cannot hold nested arrays such as road geometry.
  const text = serializeDocument(document);
  if (text.length > MAX_DOCUMENT_CHARS) throw new Error('This network is too large to save to the cloud.');
  return text;
}

const projects = (uid: string) => collection(db(), 'users', uid, 'projects');

export async function listProjects(uid: string) {
  const snapshot = await getDocs(query(projects(uid), orderBy('updatedAt', 'desc')));
  return snapshot.docs.map(entry => toSummary(entry.id, entry.data()));
}

export async function getProject(uid: string, id: string): Promise<Project> {
  const snapshot = await getDoc(doc(projects(uid), id));
  if (!snapshot.exists()) throw new Error('This project no longer exists.');
  const parsed = parseDocument(String(snapshot.data().document ?? ''));
  if ('error' in parsed) throw new Error(`This saved project cannot be opened: ${parsed.error}`);
  return { ...toSummary(snapshot.id, snapshot.data()), document: parsed };
}

export async function createProject(uid: string, name: string, document: StudioDocument) {
  const ref = await addDoc(projects(uid), {
    name: name.trim().slice(0, 80) || 'Untitled network', document: encode(document), summary: summarize(document),
    geographic: hasGeography(document), revision: 1, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  void recordActivity(uid, 'project-create');
  return ref.id;
}

/**
 * Saves only if the cloud copy is still the revision this editor loaded; otherwise throws
 * ProjectConflictError so the user chooses (reload, or save as a copy). Nothing is overwritten silently.
 */
export async function saveProject(uid: string, id: string, document: StudioDocument, expectedRevision: number) {
  const ref = doc(projects(uid), id);
  const revision = await runTransaction(db(), async transaction => {
    const current = await transaction.get(ref);
    if (!current.exists()) throw new Error('This project no longer exists.');
    const cloudRevision = Number(current.data().revision ?? 0);
    if (cloudRevision !== expectedRevision) throw new ProjectConflictError(cloudRevision);
    transaction.update(ref, {
      document: encode(document), summary: summarize(document), geographic: hasGeography(document),
      revision: cloudRevision + 1, updatedAt: serverTimestamp(),
    });
    return cloudRevision + 1;
  });
  void recordActivity(uid, 'project-save');
  return revision;
}

export function renameProject(uid: string, id: string, name: string) {
  return updateDoc(doc(projects(uid), id), { name: name.trim().slice(0, 80) || 'Untitled network', updatedAt: serverTimestamp() });
}

export async function duplicateProject(uid: string, id: string) {
  const original = await getProject(uid, id);
  return createProject(uid, `${original.name} (copy)`.slice(0, 80), original.document);
}

export async function deleteProject(uid: string, id: string) {
  await deleteDoc(doc(projects(uid), id));
  void recordActivity(uid, 'project-delete');
}

// ── Administration (rules allow these only for users listed in roles/) ────

export async function adminStats(): Promise<AdminStats> {
  const [profiles, saved, suspended, admins] = await Promise.all([
    getCountFromServer(collection(db(), 'users')),
    getCountFromServer(collectionGroup(db(), 'projects')),
    getCountFromServer(query(collection(db(), 'users'), where('status', '==', 'suspended'))),
    getCountFromServer(collection(db(), 'roles')),
  ]);
  return {
    registeredProfiles: profiles.data().count, savedProjects: saved.data().count,
    suspendedProfiles: suspended.data().count, administrators: admins.data().count,
  };
}

export interface AdminProfileRow extends UserProfile {
  projectCount: number;
  admin: boolean;
}

/** Most recent 200 profiles; search filters these client-side (Firestore has no substring search). */
export async function adminProfiles(): Promise<AdminProfileRow[]> {
  const [snapshot, roles] = await Promise.all([
    getDocs(query(collection(db(), 'users'), orderBy('createdAt', 'desc'), limit(200))),
    getDocs(collection(db(), 'roles')),
  ]);
  const adminIds = new Set(roles.docs.filter(entry => entry.data().admin === true).map(entry => entry.id));
  return Promise.all(snapshot.docs.map(async entry => ({
    ...toProfile(entry.id, entry.data()),
    projectCount: (await getCountFromServer(projects(entry.id))).data().count,
    admin: adminIds.has(entry.id),
  })));
}

/** Application-level access. Firestore rules stop a suspended profile from reading or writing projects. */
export function setProfileStatus(uid: string, status: 'active' | 'suspended') {
  return updateDoc(doc(db(), 'users', uid), { status, updatedAt: serverTimestamp() });
}

export async function adminActivity(count = 50): Promise<ActivityRecord[]> {
  const snapshot = await getDocs(query(collection(db(), 'activity'), orderBy('at', 'desc'), limit(count)));
  return snapshot.docs.map(entry => ({
    id: entry.id, uid: String(entry.data().uid), type: entry.data().type as ActivityType, at: date(entry.data().at),
  }));
}
