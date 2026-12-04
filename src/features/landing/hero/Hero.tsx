import { useMemo, useRef } from 'react';
import { useInView, useScroll } from 'motion/react';
import { HeroContent } from './HeroContent';
import { HeroControls } from './HeroControls';
import { HeroMedia, type HeroMediaMode } from './HeroMedia';
import { resolveHeroScenes } from './media/heroManifest';
import { useHeroManifest } from './media/useHeroManifest';
import { useHeroPlayback } from './media/useHeroPlayback';
import { useDocumentVisible, usePrefersReducedMotion, useSaveData } from './media/useMediaEnvironment';
import { MascotStage } from '../mascot/MascotStage';
import { characterPresetFor } from '../mascot/characterScenes';
import { scrollToSection } from '../layout/scrollToSection';
import { landingActions } from '../landingStore';
import styles from './Hero.module.css';

/**
 * Composes the five independent hero layers (MEDIA_INTEGRATION §1): media, scrim, mascot, content, controls.
 * Mode:
 *   media — licensed footage from the manifest drives playback and the scene selector.
 *   still — no licensed footage yet: the original night-city still (assets/hero/PROVENANCE.md) and no controls that
 *           would do nothing (DECISIONS D7). Development and production builds behave the same.
 */
export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const manifestState = useHeroManifest();
  const reducedMotion = usePrefersReducedMotion();
  const saveData = useSaveData();
  const documentVisible = useDocumentVisible();
  const inView = useInView(ref);
  const active = inView && documentVisible;
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });

  const manifest = manifestState.status === 'resolved' ? manifestState.manifest : null;
  const scenes = useMemo(() => resolveHeroScenes(manifest), [manifest]);
  const mode: HeroMediaMode = scenes.some(scene => scene.media) ? 'media' : 'still';
  const playlist = useMemo(() => mode === 'media' ? scenes.filter(scene => scene.media) : scenes.slice(0, 1), [mode, scenes]);

  const playback = useHeroPlayback({
    playlist,
    clock: mode === 'still' ? 'none' : 'media',
    autoplayAllowed: !reducedMotion && !saveData,
    active,
    reducedMotion,
  });
  const scene = playlist[playback.state.active] ?? scenes[0]!;
  // The character's look follows the footage; the still environment uses the night look.
  const preset = characterPresetFor(mode === 'media' ? scene.id : null);
  const presets = useMemo(() => [...new Set(mode === 'media' ? playlist.map(item => characterPresetFor(item.id)) : [characterPresetFor(null)])], [mode, playlist]);

  return (
    <section id="top" ref={ref} className={styles.hero} aria-label="Introduction" data-component="Hero" data-media-mode={mode}>
      <HeroMedia playlist={playlist} mode={mode} playback={playback} />
      <div className={styles.scrim} data-layer="HeroScrim" aria-hidden="true" />
      <MascotStage sceneIndex={playback.state.active} focus={scene.focus} scroll={scrollYProgress} active={active} preset={preset} presets={presets} />
      <HeroContent onWatchDemo={() => { scrollToSection('discover', reducedMotion); landingActions.requestDemo(); }} />
      <HeroControls playlist={playlist} playback={playback} showSceneControls={mode !== 'still'} />
    </section>
  );
}
