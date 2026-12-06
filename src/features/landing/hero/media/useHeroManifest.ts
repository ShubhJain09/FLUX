import { useEffect, useState } from 'react';
import { parseHeroManifest, type HeroManifest } from './heroManifest';

/** Where licensed footage is published. Media paths inside the manifest are relative to it. */
export const HERO_MANIFEST_URL: string = import.meta.env.VITE_HERO_MANIFEST_URL ?? __FLUX_DEFAULT_HERO_MANIFEST_URL__;

export type ManifestState = { status: 'loading' } | { status: 'resolved'; manifest: HeroManifest | null };

/**
 * Loads the footage manifest once. A missing or invalid manifest is a normal state (no licensed footage yet),
 * not an error the visitor should see; validation issues are reported to the developer console only.
 */
export function useHeroManifest(url: string = HERO_MANIFEST_URL): ManifestState {
  const [state, setState] = useState<ManifestState>({ status: 'loading' });
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } })
      .then(async response => {
        // Static hosts answer unknown paths with the SPA's HTML; only real JSON counts as a manifest.
        if (!response.ok || !response.headers.get('content-type')?.includes('json')) return null;
        const { manifest, issues } = parseHeroManifest(await response.json(), url);
        if (issues.length) console.warn(`[FLUX hero] ${url}: ${issues.join('; ')}`);
        return manifest;
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') throw error;
        return null;
      })
      .then(manifest => setState({ status: 'resolved', manifest }), () => undefined);
    return () => controller.abort();
  }, [url]);
  return state;
}
