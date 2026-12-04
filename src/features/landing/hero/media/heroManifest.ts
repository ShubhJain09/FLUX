import { DEFAULT_SCENE_DURATION_MS, HERO_SCENE_IDS, HERO_SCENES, type HeroSceneId, type HeroSceneMeta } from './heroScenes';

// Runtime contract for licensed hero footage (docs/handoff/MEDIA_INTEGRATION.md §2.1).
// The manifest lives beside the media files, so replacing footage never requires a code change.
// A scene without a credit is rejected: provenance is mandatory (DECISIONS D7).

export const SUPPORTED_VIDEO_TYPES = ['video/webm', 'video/mp4'] as const;
export type VideoType = (typeof SUPPORTED_VIDEO_TYPES)[number];

export interface HeroMediaSource { src: string; type: VideoType }
export interface HeroMediaCredit { title: string; author: string; licence: string; url: string }
export interface GazeFocus { x: number; y: number }

export interface HeroSceneMedia {
  id: HeroSceneId;
  sources: HeroMediaSource[];
  /** Lighter encodes for viewports up to 1280 px wide. */
  compactSources?: HeroMediaSource[];
  poster?: string;
  durationMs?: number;
  /** Where the mascot should look while this scene plays, in normalised frame coordinates. */
  focus?: GazeFocus;
  credit: HeroMediaCredit;
}

export interface HeroManifest { version: 1; scenes: HeroSceneMedia[] }

/** A scene as the hero uses it: approved metadata plus optional validated media. */
export interface HeroScene extends HeroSceneMeta {
  media: HeroSceneMedia | null;
  durationMs: number;
  focus: GazeFocus;
}

const DEFAULT_FOCUS: GazeFocus = { x: 0.62, y: 0.42 };
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const isUnit = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;

function readSources(value: unknown, baseUrl: string, path: string, issues: string[]): HeroMediaSource[] | null {
  if (!Array.isArray(value) || value.length === 0) { issues.push(`${path} must be a non-empty array`); return null; }
  const sources: HeroMediaSource[] = [];
  for (const [index, entry] of value.entries()) {
    if (!isRecord(entry) || !isText(entry.src) || !SUPPORTED_VIDEO_TYPES.includes(entry.type as VideoType)) {
      issues.push(`${path}[${index}] needs a src and a type of ${SUPPORTED_VIDEO_TYPES.join(' or ')}`);
      return null;
    }
    sources.push({ src: resolveUrl(entry.src, baseUrl), type: entry.type as VideoType });
  }
  return sources;
}

/** Media paths are relative to the manifest, so the same manifest works wherever it is hosted. */
export function resolveUrl(path: string, baseUrl: string): string {
  return new URL(path, new URL(baseUrl, 'http://flux.invalid/')).href.replace('http://flux.invalid', '');
}

export function parseHeroManifest(data: unknown, baseUrl: string): { manifest: HeroManifest | null; issues: string[] } {
  const issues: string[] = [];
  if (!isRecord(data) || data.version !== 1 || !Array.isArray(data.scenes)) {
    return { manifest: null, issues: ['manifest must be { "version": 1, "scenes": [...] }'] };
  }
  const scenes: HeroSceneMedia[] = [];
  const seen = new Set<string>();
  for (const [index, raw] of data.scenes.entries()) {
    const path = `scenes[${index}]`;
    if (!isRecord(raw) || !HERO_SCENE_IDS.includes(raw.id as HeroSceneId)) { issues.push(`${path}.id must be one of ${HERO_SCENE_IDS.join(', ')}`); continue; }
    if (seen.has(raw.id as string)) { issues.push(`${path}.id "${String(raw.id)}" is duplicated`); continue; }
    const credit = raw.credit;
    if (!isRecord(credit) || !isText(credit.title) || !isText(credit.author) || !isText(credit.licence) || !isText(credit.url)) {
      issues.push(`${path}.credit needs title, author, licence and url`); continue;
    }
    const sources = readSources(raw.sources, baseUrl, `${path}.sources`, issues);
    if (!sources) continue;
    const scene: HeroSceneMedia = { id: raw.id as HeroSceneId, sources,
      credit: { title: credit.title, author: credit.author, licence: credit.licence, url: credit.url } };
    if (raw.compactSources !== undefined) {
      const compact = readSources(raw.compactSources, baseUrl, `${path}.compactSources`, issues);
      if (compact) scene.compactSources = compact;
    }
    if (raw.poster !== undefined) {
      if (isText(raw.poster)) scene.poster = resolveUrl(raw.poster, baseUrl); else issues.push(`${path}.poster must be a path`);
    }
    if (raw.durationMs !== undefined) {
      if (typeof raw.durationMs === 'number' && Number.isFinite(raw.durationMs) && raw.durationMs >= 2000) scene.durationMs = raw.durationMs;
      else issues.push(`${path}.durationMs must be a number of at least 2000`);
    }
    if (raw.focus !== undefined) {
      const focus = raw.focus;
      if (isRecord(focus) && isUnit(focus.x) && isUnit(focus.y)) scene.focus = { x: focus.x, y: focus.y };
      else issues.push(`${path}.focus must be { x, y } between 0 and 1`);
    }
    seen.add(scene.id);
    scenes.push(scene);
  }
  return { manifest: { version: 1, scenes }, issues };
}

/** Merge validated media into the approved scene list, keeping the approved order. */
export function resolveHeroScenes(manifest: HeroManifest | null, meta: readonly HeroSceneMeta[] = HERO_SCENES): HeroScene[] {
  return meta.map(scene => {
    const media = manifest?.scenes.find(entry => entry.id === scene.id) ?? null;
    return { ...scene, media, durationMs: media?.durationMs ?? DEFAULT_SCENE_DURATION_MS, focus: media?.focus ?? DEFAULT_FOCUS };
  });
}

/** Pick the first source the browser reports it can play, preferring compact encodes on smaller screens. */
export function pickSource(media: HeroSceneMedia, viewportWidth: number, canPlay: (type: VideoType) => boolean): HeroMediaSource | null {
  const preferred = viewportWidth <= 1280 && media.compactSources ? [...media.compactSources, ...media.sources] : media.sources;
  return preferred.find(source => canPlay(source.type)) ?? null;
}
