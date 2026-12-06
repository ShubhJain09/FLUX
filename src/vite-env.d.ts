/// <reference types="vite/client" />

declare const __FLUX_DEFAULT_HERO_MANIFEST_URL__: string;

interface ImportMetaEnv {
  /** Optional override for the default manifest selected by Vite. */
  readonly VITE_HERO_MANIFEST_URL?: string;
  /** Firebase web app configuration (public identifiers, not secrets). Auth is disabled when absent. */
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  /** "true" connects to local Auth and Firestore emulators with a demo project. */
  readonly VITE_FIREBASE_EMULATORS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
