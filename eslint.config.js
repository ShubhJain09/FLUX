import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['dist/', 'dist-emulator/', 'dist-guest/', 'dist-e2e/', 'dist-unconfigured/', 'test-results/', 'playwright-report/', 'coverage/', 'tmp/', 'docs/', '.agents/', '.claude/']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['src/**/*.tsx'],
    ...reactHooks.configs.flat.recommended,
  },
  {
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [
        { group: ['**/assets/**', '**/app/**', '**/components/**', '**/features/**', '**/styles/**', '**/view-models/**', '**/fixtures/**'],
          message: 'Core depends only on other core modules.' },
        { group: ['react', 'react-dom', 'react-dom/*', 'motion', 'motion/*', 'zustand', 'zustand/*', 'three', 'three/*', '@react-three/*', 'node:*'],
          message: 'The solver must remain platform and framework independent.' },
      ] }],
    },
  },
);
