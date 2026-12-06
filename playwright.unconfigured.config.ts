import { defineConfig } from '@playwright/test';

// A deployment without Firebase configuration: Studio must refuse access (never fall back to a guest mode)
// and the public pages must not load the Firebase SDK. Its build blanks every Firebase variable.
export default defineConfig({
  testDir: 'tests/e2e-unconfigured',
  reporter: process.env.GITHUB_ACTIONS ? [['list'], ['github']] : 'list',
  use: { baseURL: 'http://127.0.0.1:4177', browserName: 'chromium', viewport: { width: 1440, height: 900 } },
  webServer: {
    command: 'VITE_FIREBASE_EMULATORS=false VITE_HERO_MANIFEST_URL=/media/hero/still.json '
      + 'VITE_FIREBASE_API_KEY= VITE_FIREBASE_AUTH_DOMAIN= VITE_FIREBASE_PROJECT_ID= VITE_FIREBASE_APP_ID= '
      + 'VITE_FIREBASE_STORAGE_BUCKET= VITE_FIREBASE_MESSAGING_SENDER_ID= '
      + 'npx vite build --outDir dist-unconfigured && npx vite preview --outDir dist-unconfigured --host 127.0.0.1 --port 4177 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4177',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
