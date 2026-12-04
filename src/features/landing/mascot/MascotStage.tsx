import { Component, lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { MotionValue } from 'motion/react';
import { CHARACTER_SCENES, type CharacterPreset } from './characterScenes';
import { assetFor, MASCOT_ASSET, readMascotOverride, resolveMascotMode } from './mascotAsset';
import type { GazeTarget } from './mascotBehavior';
import { supportsWebGL } from './webgl';
import { useMediaQuery, usePrefersReducedMotion, useSaveData } from '../hero/media/useMediaEnvironment';
import styles from './MascotStage.module.css';

const MascotCanvas = lazy(() => import('./MascotCanvas'));

export interface MascotStageProps {
  sceneIndex: number;
  focus: GazeTarget;
  scroll: MotionValue<number>;
  /** Hero in view and tab visible. */
  active: boolean;
  /** Character look for the active scene, and every look the playlist can switch to (each still is ~8–19 KB). */
  preset: CharacterPreset;
  presets: readonly CharacterPreset[];
}

/**
 * Hero layer 2. Until the rigged GLB exists, this shows a static render of the approved character (seated, rear
 * three-quarter, on a graphite parapet with its real contact shadow; see assets/mascot/PROVENANCE.md). It is a still
 * and is presented as one: no idle motion is faked.
 *
 * The render uses the stage camera with its frame extended right and down, so the box is anchored to the viewport's
 * bottom-right corner and the parapet runs off-screen; the approved 4:5 stage is its top-left 1/1.23 (the canvas area).
 */
export function MascotStage({ sceneIndex, focus, scroll, active, preset, presets }: MascotStageProps) {
  const reducedMotion = usePrefersReducedMotion();
  const narrow = useMediaQuery('(width < 700px)');
  const saveData = useSaveData();
  const override = useMemo(() => readMascotOverride(window.location.search, import.meta.env.DEV), []);
  const webgl = useMemo(() => supportsWebGL(), []);
  const [failed, setFailed] = useState(false);
  const [idle, setIdle] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);

  const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null;
  const env = { asset: MASCOT_ASSET, override, webgl, reducedMotion, narrow, saveData, deviceMemory };
  const mode = failed ? 'still' : resolveMascotMode(env);
  const asset = assetFor(env);

  // The WebGL chunk loads only after the page is idle, so it never competes with the headline or first poster.
  useEffect(() => {
    if (mode === 'still') return;
    if ('requestIdleCallback' in window) { const id = requestIdleCallback(() => setIdle(true), { timeout: 2000 }); return () => cancelIdleCallback(id); }
    const id = setTimeout(() => setIdle(true), 600);
    return () => clearTimeout(id);
  }, [mode]);

  const showCanvas = mode !== 'still' && idle;
  const stillVisible = !(showCanvas && canvasReady);

  return (
    <div className={styles.stage} data-layer="MascotStage" data-mode={mode} data-ready={canvasReady || undefined} aria-hidden="true">
      {/* One still per scene look, crossfading with the footage (same 1.2 s as the scene transition). */}
      {presets.map(look => {
        const scene = CHARACTER_SCENES[look];
        return (
          <picture key={look}>
            <source media="(width < 700px)" srcSet={scene.compact} />
            <img className={styles.still} data-hidden={!stillVisible || look !== preset || undefined} data-look={look}
              src={scene.hero1x} srcSet={`${scene.hero1x} 1x, ${scene.hero2x} 2x`} alt="" width={492} height={615} decoding="async" />
          </picture>
        );
      })}
      {showCanvas && (
        <CanvasBoundary onError={() => setFailed(true)}>
          <Suspense fallback={null}>
            <div className={styles.canvas} data-visible={canvasReady || undefined}>
              <MascotCanvas mode={mode} asset={asset} running={active} sceneIndex={sceneIndex} focus={focus} scroll={scroll} lighting={CHARACTER_SCENES[preset].lighting}
                onReady={() => setCanvasReady(true)} onFailure={() => setFailed(true)} />
            </div>
          </Suspense>
        </CanvasBoundary>
      )}
      {mode === 'reference' && <span className={styles.tag}>Reference rig · development only</span>}
    </div>
  );
}

/** A failed chunk load, GLB fetch or renderer error returns the stage to the still image. */
class CanvasBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) {
    if (import.meta.env.DEV) console.warn('[FLUX mascot] falling back to the still image:', error);
    this.props.onError();
  }
  render() { return this.state.failed ? null : this.props.children; }
}
