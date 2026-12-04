// The four hero scenes, in the owner's order (Phase 03F.1). "Expressway" is generic: its location is unverified. Media files are not part of this list: they arrive through the
// runtime manifest (heroManifest.ts), so footage can be replaced without touching the interface.

export const HERO_SCENE_IDS = ['tokyo', 'singapore', 'expressway', 'mumbai'] as const;
export type HeroSceneId = (typeof HERO_SCENE_IDS)[number];

export interface HeroSceneMeta {
  id: HeroSceneId;
  city: string;
  /** Grade tint layered over the still environment when a scene has no poster of its own. */
  tint: string;
}

export const HERO_SCENES: readonly HeroSceneMeta[] = [
  { id: 'tokyo', city: 'Tokyo', tint: 'oklch(0.33 0.05 350 / .9)' },
  { id: 'singapore', city: 'Singapore', tint: 'oklch(0.33 0.05 195 / .9)' },
  { id: 'expressway', city: 'Expressway', tint: 'oklch(0.33 0.04 255 / .9)' },
  { id: 'mumbai', city: 'Mumbai', tint: 'oklch(0.35 0.06 65 / .9)' },
];

/** Dwell time per scene when the manifest does not set one (MOTION_SPEC §2). */
export const DEFAULT_SCENE_DURATION_MS = 7000;
