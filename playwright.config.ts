import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  reporter: process.env.GITHUB_ACTIONS ? [['list'], ['github']] : 'list',
  ...(process.env.CI ? { workers: 2 } : {}),
  use: { baseURL: 'http://127.0.0.1:4176', browserName: 'chromium' },
  // Studio requires an account, so the suite runs against an emulator-mode build (demo project, never the
  // live one) with the Firebase Auth + Firestore emulators. CI runs them with JDK 21.
  webServer: [
    {
      command: 'npx firebase emulators:start --only auth,firestore --project demo-flux',
      url: 'http://127.0.0.1:9099',
      reuseExistingServer: !process.env.CI,
      // Let Firebase stop the detached Java process before the runner tears down the server.
      gracefulShutdown: { signal: 'SIGINT', timeout: 10_000 },
      timeout: 120_000,
    },
    {
      command: 'VITE_FIREBASE_EMULATORS=true npx vite build --outDir dist-e2e '
        + '&& npx vite preview --outDir dist-e2e --host 127.0.0.1 --port 4176 --strictPort --bypass-lock',
      url: 'http://127.0.0.1:4176',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
  projects: [
    { name: 'desktop-1440', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'desktop-1280', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'mobile-390', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: 'reduced-motion', use: { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' } },
  ],
});
