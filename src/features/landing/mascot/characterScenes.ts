import type { HeroSceneId } from '../hero/media/heroScenes';
import nightHero1x from '../../../assets/mascot/flux-character-hero-night-1x.webp';
import nightHero2x from '../../../assets/mascot/flux-character-hero-night-2x.webp';
import nightCompact from '../../../assets/mascot/flux-character-compact-night.webp';
import singaporeHero1x from '../../../assets/mascot/flux-character-hero-singapore-1x.webp';
import singaporeHero2x from '../../../assets/mascot/flux-character-hero-singapore-2x.webp';
import singaporeCompact from '../../../assets/mascot/flux-character-compact-singapore.webp';
import mumbaiHero1x from '../../../assets/mascot/flux-character-hero-mumbai-1x.webp';
import mumbaiHero2x from '../../../assets/mascot/flux-character-hero-mumbai-2x.webp';
import mumbaiCompact from '../../../assets/mascot/flux-character-compact-mumbai.webp';
import tokyoHero1x from '../../../assets/mascot/flux-character-hero-tokyo-1x.webp';
import tokyoHero2x from '../../../assets/mascot/flux-character-hero-tokyo-2x.webp';
import tokyoCompact from '../../../assets/mascot/flux-character-compact-tokyo.webp';
import expresswayHero1x from '../../../assets/mascot/flux-character-hero-expressway-1x.webp';
import expresswayHero2x from '../../../assets/mascot/flux-character-hero-expressway-2x.webp';
import expresswayCompact from '../../../assets/mascot/flux-character-compact-expressway.webp';

// Per-scene character look. The stills are renders of the approved character with lighting matched to each
// footage scene (scripts/render-mascot-fallback.py presets). The same colours drive the future rigged model's
// lights in MascotCanvas, so the 3D character and its static fallback agree. Gaze comes from the footage manifest.

export type CharacterPreset = 'night' | 'tokyo' | 'singapore' | 'expressway' | 'mumbai';

export interface CharacterLight { color: string; intensity: number }
/** Light colours and relative intensities, from the city side (key, city rim) and around the character. */
export interface CharacterLighting { key: CharacterLight; fill: CharacterLight; rim: CharacterLight; cityRim: CharacterLight }

export interface CharacterScene { hero1x: string; hero2x: string; compact: string; lighting: CharacterLighting }

const light = (color: string, intensity: number): CharacterLight => ({ color, intensity });

export const CHARACTER_SCENES: Record<CharacterPreset, CharacterScene> = {
  night: { hero1x: nightHero1x, hero2x: nightHero2x, compact: nightCompact,
    lighting: { key: light('#9ec2ff', 1.4), fill: light('#ff9e66', 0.55), rim: light('#8cb3ff', 0.4), cityRim: light('#99bdff', 1.2) } },
  singapore: { hero1x: singaporeHero1x, hero2x: singaporeHero2x, compact: singaporeCompact,
    lighting: { key: light('#ffb375', 1.45), fill: light('#f58f9e', 0.55), rim: light('#99b8ff', 0.35), cityRim: light('#ffad7a', 1.05) } },
  mumbai: { hero1x: mumbaiHero1x, hero2x: mumbaiHero2x, compact: mumbaiCompact,
    lighting: { key: light('#9ec2ff', 1.4), fill: light('#ffa86b', 0.5), rim: light('#8cb3ff', 0.4), cityRim: light('#9ec2ff', 1.2) } },
  tokyo: { hero1x: tokyoHero1x, hero2x: tokyoHero2x, compact: tokyoCompact,
    lighting: { key: light('#ffdbb8', 1.4), fill: light('#9ed1ff', 0.5), rim: light('#9eb8ff', 0.4), cityRim: light('#ebdbff', 1.1) } },
  expressway: { hero1x: expresswayHero1x, hero2x: expresswayHero2x, compact: expresswayCompact,
    lighting: { key: light('#dbe6ff', 1.3), fill: light('#ff5c4d', 0.5), rim: light('#8cadff', 0.45), cityRim: light('#ff7a66', 1.0) } },
};

/** Character look for a footage scene; the still environment (and any scene without its own look) uses night. */
export function characterPresetFor(sceneId: HeroSceneId | null): CharacterPreset {
  return sceneId && sceneId in CHARACTER_SCENES ? (sceneId as CharacterPreset) : 'night';
}
