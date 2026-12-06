import react from '@vitejs/plugin-react';
import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import heroManifest from './public/media/hero/scenes.json' with { type: 'json' };

// A clean checkout contains the licensed manifest's metadata but none of its encodes.
// Keep the existing per-scene error handling for locally installed, incomplete media sets.
const hasLocalFootage = heroManifest.scenes.some(scene =>
  [...scene.sources, ...scene.compactSources].some(({ src }) =>
    existsSync(new URL(`./public/media/hero/${src}`, import.meta.url))));

export default defineConfig({
  plugins: [react()],
  define: {
    __FLUX_DEFAULT_HERO_MANIFEST_URL__: JSON.stringify(hasLocalFootage ? '/media/hero/scenes.json' : '/media/hero/still.json'),
  },
  build: { assetsInlineLimit: 0 },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
