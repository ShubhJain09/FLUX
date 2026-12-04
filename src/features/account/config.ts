/**
 * Firebase web configuration from Vite environment variables (see .env.example). These values
 * identify the project; they are not secrets. Security comes from Firestore rules and Auth
 * settings. This module never imports Firebase, so the homepage and Studio stay light.
 */
export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

const env = import.meta.env;

/**
 * Local emulators (Auth 9099, Firestore 8080) with a demo project; no real credentials needed. Written as a
 * direct import.meta.env comparison so production builds constant-fold it and drop the emulator code entirely.
 */
export const useEmulators = import.meta.env.VITE_FIREBASE_EMULATORS === 'true';

export function firebaseConfig(): FirebaseWebConfig | null {
  if (useEmulators) {
    // Always the demo project in emulator mode, never the live project ID from .env.local: the
    // "demo-" prefix guarantees no request can reach a real Firebase project.
    return { apiKey: 'demo-key', authDomain: 'localhost', projectId: 'demo-flux', appId: 'demo-app' };
  }
  const { VITE_FIREBASE_API_KEY: apiKey, VITE_FIREBASE_AUTH_DOMAIN: authDomain,
    VITE_FIREBASE_PROJECT_ID: projectId, VITE_FIREBASE_APP_ID: appId } = env;
  if (!apiKey || !authDomain || !projectId || !appId) return null;
  return {
    apiKey, authDomain, projectId, appId,
    ...env.VITE_FIREBASE_STORAGE_BUCKET ? { storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET } : {},
    ...env.VITE_FIREBASE_MESSAGING_SENDER_ID ? { messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID } : {},
  };
}

export const isAuthConfigured = firebaseConfig() !== null;

export const ACCOUNT_ROUTES = ['/signin', '/signup', '/forgot-password', '/profile', '/workspace', '/admin'] as const;
export type AccountRoute = typeof ACCOUNT_ROUTES[number];
