import type { HeroScene } from './media/heroManifest';
import type { HeroPlayback } from './media/useHeroPlayback';
import styles from './Hero.module.css';

/**
 * Layer 4. Play/pause and the scene selector render only when there is something to control
 * (licensed footage). The scroll affordance is always present on wide screens.
 */
export function HeroControls({ playlist, playback, showSceneControls }: { playlist: HeroScene[]; playback: HeroPlayback; showSceneControls: boolean }) {
  const { state } = playback;
  return (
    <div className={styles.controls} data-layer="HeroControls">
      <div className={styles.controlsInner}>
        {showSceneControls && (
          <>
            <button type="button" className={styles.playButton} onClick={playback.toggle}
              aria-label={state.playing ? 'Pause background video' : 'Play background video'}>
              {state.playing
                ? <svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true"><rect width="3" height="12" /><rect x="7" width="3" height="12" /></svg>
                : <svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true"><polygon points="1,0 10,6 1,12" /></svg>}
            </button>
            <div className={styles.scenes} role="group" aria-label="Hero scenes">
              {playlist.map((scene, position) => {
                // Numbered by position, so the visible sequence stays 01, 02, 03… whichever cities have footage.
                const number = String(position + 1).padStart(2, '0');
                return (
                <button key={scene.id} type="button" className={styles.sceneButton} onClick={() => playback.select(position)}
                  aria-pressed={position === state.active} aria-label={`${number} ${scene.city}`}>
                  <span className={styles.sceneLabel}><span className={styles.sceneIndex}>{number}</span>{scene.city}</span>
                  <span className={styles.track} aria-hidden="true"><span ref={playback.progressRef(position)} className={styles.fill} /></span>
                </button>
                );
              })}
            </div>
          </>
        )}
        <a className={styles.scroll} href="#blind-spots">Scroll<span className={styles.scrollLine} aria-hidden="true"><span /></span></a>
      </div>
    </div>
  );
}
