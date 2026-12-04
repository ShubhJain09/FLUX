import { readFileSync } from 'node:fs';
import {
  assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  addDoc, collection, collectionGroup, deleteDoc, doc, getCountFromServer, getDoc, getDocs, serverTimestamp,
  setDoc, updateDoc,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let env: RulesTestEnvironment;
const PREFS = { mapQuality: 'auto', defaultView: '3d' };

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-flux-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(() => env.cleanup());

const alice = () => env.authenticatedContext('alice', { email: 'alice@example.com' }).firestore();
const bob = () => env.authenticatedContext('bob', { email: 'bob@example.com' }).firestore();
const admin = () => env.authenticatedContext('root', { email: 'root@example.com' }).firestore();
const anonymous = () => env.unauthenticatedContext().firestore();

function profile(email: string, status = 'active') {
  return { displayName: 'User', email, photoURL: null, preferences: PREFS, status, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
}
function project(revision = 1, extra: Record<string, unknown> = {}) {
  return {
    name: 'Network', document: '{"version":1}', summary: { junctions: 1, roads: 0, sensors: 0, status: 'unique' },
    geographic: true, revision, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...extra,
  };
}

beforeEach(async () => {
  await env.clearFirestore();
  // Seed with rules disabled: profiles, a project for alice, an administrator role for root.
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, 'users/alice'), { ...profile('alice@example.com'), createdAt: new Date(), updatedAt: new Date() });
    await setDoc(doc(db, 'users/bob'), { ...profile('bob@example.com'), createdAt: new Date(), updatedAt: new Date() });
    await setDoc(doc(db, 'users/root'), { ...profile('root@example.com'), createdAt: new Date(), updatedAt: new Date() });
    await setDoc(doc(db, 'users/alice/projects/p1'), { ...project(), createdAt: new Date(), updatedAt: new Date() });
    await setDoc(doc(db, 'roles/root'), { admin: true });
  });
});

describe('profiles', () => {
  it('an owner reads their own profile; others and anonymous cannot', async () => {
    await assertSucceeds(getDoc(doc(alice(), 'users/alice')));
    await assertFails(getDoc(doc(bob(), 'users/alice')));
    await assertFails(getDoc(doc(anonymous(), 'users/alice')));
  });

  it('a new profile must be active, own email, server timestamps', async () => {
    const carol = env.authenticatedContext('carol', { email: 'carol@example.com' }).firestore();
    await assertFails(setDoc(doc(carol, 'users/carol'), profile('carol@example.com', 'suspended')));
    await assertFails(setDoc(doc(carol, 'users/carol'), profile('someone@else.com')));
    await assertFails(setDoc(doc(carol, 'users/carol'), { ...profile('carol@example.com'), role: 'admin' }));
    await assertFails(setDoc(doc(carol, 'users/dave'), profile('carol@example.com')));
    await assertSucceeds(setDoc(doc(carol, 'users/carol'), profile('carol@example.com')));
  });

  it('owners cannot change protected fields (status, createdAt)', async () => {
    await assertFails(updateDoc(doc(alice(), 'users/alice'), { status: 'suspended', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(alice(), 'users/alice'), { createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(alice(), 'users/alice'), { displayName: 'Alice', updatedAt: serverTimestamp() }));
  });

  it('nobody can delete a profile from the client', async () => {
    await assertFails(deleteDoc(doc(alice(), 'users/alice')));
    await assertFails(deleteDoc(doc(admin(), 'users/alice')));
  });
});

describe('administrator role', () => {
  it('users cannot grant themselves or anyone administrator privileges', async () => {
    await assertFails(setDoc(doc(alice(), 'roles/alice'), { admin: true }));
    await assertFails(setDoc(doc(admin(), 'roles/alice'), { admin: true }));
    await assertFails(updateDoc(doc(admin(), 'roles/root'), { admin: false }));
  });

  it('a user can read only their own role document', async () => {
    await assertSucceeds(getDoc(doc(alice(), 'roles/alice')));
    await assertFails(getDoc(doc(alice(), 'roles/root')));
    await assertFails(getDocs(collection(alice(), 'roles')));
  });

  it('admins can read profiles and change only access status', async () => {
    await assertSucceeds(getDocs(collection(admin(), 'users')));
    await assertSucceeds(updateDoc(doc(admin(), 'users/alice'), { status: 'suspended', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(admin(), 'users/alice'), { displayName: 'Hacked', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(admin(), 'users/alice'), { status: 'owner', updatedAt: serverTimestamp() }));
  });

  it('non-admins cannot list profiles, activity or other users\' projects', async () => {
    await assertFails(getDocs(collection(alice(), 'users')));
    await assertFails(getDocs(collection(alice(), 'activity')));
    await assertFails(getDocs(collectionGroup(alice(), 'projects')));
  });

  it('admins can count every saved project', async () => {
    await assertSucceeds(getCountFromServer(collectionGroup(admin(), 'projects')));
  });
});

describe('private projects', () => {
  it('cross-user isolation: bob cannot read, write or delete alice\'s networks', async () => {
    await assertFails(getDoc(doc(bob(), 'users/alice/projects/p1')));
    await assertFails(getDocs(collection(bob(), 'users/alice/projects')));
    await assertFails(setDoc(doc(bob(), 'users/alice/projects/p2'), project()));
    await assertFails(deleteDoc(doc(bob(), 'users/alice/projects/p1')));
    await assertFails(getDoc(doc(anonymous(), 'users/alice/projects/p1')));
  });

  it('owners create, update with the next revision only, and delete', async () => {
    await assertSucceeds(addDoc(collection(alice(), 'users/alice/projects'), project()));
    await assertFails(addDoc(collection(alice(), 'users/alice/projects'), project(5)));
    await assertFails(addDoc(collection(alice(), 'users/alice/projects'), project(1, { owner: 'bob' })));
    const ref = doc(alice(), 'users/alice/projects/p1');
    await assertSucceeds(updateDoc(ref, { document: '{"version":1,"x":1}', revision: 2, updatedAt: serverTimestamp() }));
    // A stale editor (still at revision 1) cannot overwrite revision 2.
    await assertFails(updateDoc(ref, { document: '{"stale":true}', revision: 2, updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(ref, { name: 'Renamed', updatedAt: serverTimestamp() }));
    await assertSucceeds(deleteDoc(ref));
  });

  it('rejects malformed project documents', async () => {
    await assertFails(addDoc(collection(alice(), 'users/alice/projects'), project(1, { document: 42 })));
    await assertFails(addDoc(collection(alice(), 'users/alice/projects'), project(1, { name: '' })));
    await assertFails(addDoc(collection(alice(), 'users/alice/projects'),
      project(1, { summary: { junctions: 1, roads: 0, sensors: 0, status: 'made-up' } })));
  });

  it('a suspended profile loses access to its own projects', async () => {
    await env.withSecurityRulesDisabled(context => updateDoc(doc(context.firestore(), 'users/alice'), { status: 'suspended' }));
    await assertFails(getDoc(doc(alice(), 'users/alice/projects/p1')));
    await assertFails(addDoc(collection(alice(), 'users/alice/projects'), project()));
    await assertSucceeds(getDoc(doc(alice(), 'users/alice')));
  });
});

describe('activity log', () => {
  it('users append only their own events; only admins read them', async () => {
    await assertSucceeds(addDoc(collection(alice(), 'activity'), { uid: 'alice', type: 'sign-in', at: serverTimestamp() }));
    await assertFails(addDoc(collection(alice(), 'activity'), { uid: 'bob', type: 'sign-in', at: serverTimestamp() }));
    await assertFails(addDoc(collection(alice(), 'activity'), { uid: 'alice', type: 'made-up', at: serverTimestamp() }));
    await assertFails(addDoc(collection(anonymous(), 'activity'), { uid: 'x', type: 'sign-in', at: serverTimestamp() }));
    await assertSucceeds(getDocs(collection(admin(), 'activity')));
  });
});
