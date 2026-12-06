import { defineConfig } from '@playwright/test';

// Account flows against the Firebase Auth + Firestore emulators (`npm run emulators` must be running,
// or use `npm run test:accounts`, which starts them). Uses a separate emulator-mode production build.
export default defineConfig({
  testDir: 'tests/e2e-accounts',
  reporter: process.env.GITHUB_ACTIONS ? [['list'], ['github']] : 'list',
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:4175', browserName: 'chromium', viewport: { width: 1440, height: 900 } },
  webServer: {
    command: 'VITE_FIREBASE_EMULATORS=true npx vite build --outDir dist-emulator && npx vite preview --outDir dist-emulator --host 127.0.0.1 --port 4175 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4175',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
