#!/usr/bin/env node
/* global console, process */
/**
 * Grants or revokes FLUX administrator access. TRUSTED MACHINE ONLY: it uses the Firebase Admin
 * SDK, which bypasses security rules. Never ship the service-account key to the browser or commit it.
 *
 *   export GOOGLE_APPLICATION_CREDENTIALS=/secure/path/service-account.json
 *   node scripts/grant-admin.mjs --email person@example.com            # grant
 *   node scripts/grant-admin.mjs --email person@example.com --revoke   # revoke
 *   node scripts/grant-admin.mjs --uid <uid> [--revoke]
 *
 * Against the local emulators instead of a real project:
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
 *     GCLOUD_PROJECT=demo-flux node scripts/grant-admin.mjs --email person@example.com
 *
 * The role lives in roles/{uid} = { admin: true }, which firestore.rules make unwritable from clients.
 */
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const args = process.argv.slice(2);
const option = name => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : undefined; };
const email = option('--email');
let uid = option('--uid');
const revoke = args.includes('--revoke');

if (!email && !uid) {
  console.error('Usage: node scripts/grant-admin.mjs (--email <address> | --uid <uid>) [--revoke]');
  process.exit(1);
}

const emulated = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
initializeApp(emulated ? { projectId: process.env.GCLOUD_PROJECT ?? 'demo-flux' } : { credential: applicationDefault() });

if (!uid) uid = (await getAuth().getUserByEmail(email)).uid;
const role = getFirestore().doc(`roles/${uid}`);
if (revoke) {
  await role.delete();
  console.log(`Revoked administrator access for ${email ?? uid}.`);
} else {
  await role.set({ admin: true, grantedAt: FieldValue.serverTimestamp(), grantedBy: 'scripts/grant-admin.mjs' });
  console.log(`Granted administrator access to ${email ?? uid}.`);
}
