import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence, browserPopupRedirectResolver, connectAuthEmulator, indexedDBLocalPersistence,
  initializeAuth, type Auth,
} from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';
import { firebaseConfig } from '../config';

let services: { app: FirebaseApp; auth: Auth; db: Firestore } | null = null;

/** Lazily created Firebase app, Auth (persistent sessions) and Firestore. */
export function firebase() {
  if (services) return services;
  const config = firebaseConfig();
  if (!config) throw new Error('Firebase is not configured.');
  const app = getApps().length ? getApp() : initializeApp(config);
  // Sessions persist across reloads (IndexedDB, falling back to localStorage). The popup/redirect
  // resolver is required for Google sign-in.
  const auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence],
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  const db = getFirestore(app);
  // Direct comparison (not the re-exported flag) so the bundler removes this branch from production builds.
  if (import.meta.env.VITE_FIREBASE_EMULATORS === 'true') {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  services = { app, auth, db };
  return services;
}
