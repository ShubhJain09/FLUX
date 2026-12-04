import { defineConfig } from 'vitest/config';

// Firestore security-rules tests. Run against the emulator: `npm run test:rules`.
export default defineConfig({
  test: { include: ['tests/rules/**/*.test.ts'], testTimeout: 20_000, hookTimeout: 30_000, fileParallelism: false },
});
