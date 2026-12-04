import { useEffect, useMemo, type CSSProperties } from 'react';
import { pickSource, type HeroScene, type VideoType } from './media/heroManifest';
import stillWide from '../../../assets/hero/flux-night-city-still-1920.webp';
import stillCompact from '../../../assets/hero/flux-night-city-still-1280.webp';
import type { HeroPlayback } from './media/useHeroPlayback';
import styles from './Hero.module.css';

export type HeroMediaMode = 'media' | 'still';

const playableTypes = new Map<VideoType, boolean>();
function canPlay(type: VideoType): boolean {
  if (!playableTypes.has(type)) playableTypes.set(type, document.createElement('video').canPlayType(type) !== '');
  return playableTypes.get(type)!;
}

/**
 * Layer 0. One stable layer per scene keeps the crossfade cheap; a <video> is mounted only for the active
 * scene, the one fading out and the one being preloaded, so full-resolution files never load all at once.
 */
export function HeroMedia({ playlist, mode, playback }: { playlist: HeroScene[]; mode: HeroMediaMode; playback: HeroPlayback }) {
  const { state, preloadPosition } = playback;
  const viewportWidth = useMemo(() => window.innerWidth, []);
  // Slow or data-saving connections get the compact encodes whatever the screen width.
  const constrained = useMemo(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    return connection?.saveData === true || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '');
  }, []);

  // Posters are small; warm the cache once the page is idle so a jump to any scene never fades in from nothing.
  // Videos are not prefetched: only the active scene, the outgoing one and the next scene (from 60 %) load.
  const posters = useMemo(() => playlist.flatMap(scene => mode === 'media' && scene.media?.poster ? [scene.media.poster] : []), [playlist, mode]);
  useEffect(() => {
    if (posters.length < 2) return;
    const warm = () => posters.forEach(src => { const image = new Image(); image.decoding = 'async'; image.src = src; });
    if ('requestIdleCallback' in window) { const id = requestIdleCallback(warm, { timeout: 4000 }); return () => cancelIdleCallback(id); }
    const id = setTimeout(warm, 2500);
    return () => clearTimeout(id);
  }, [posters]);

  return (
    <div className={styles.media} data-layer="HeroMedia" aria-hidden="true">
      {playlist.map((scene, position) => {
        const role = position === state.active ? 'active' : position === state.previous ? 'previous' : 'idle';
        const media = mode === 'media' ? scene.media : null;
        const needed = role !== 'idle' || position === preloadPosition;
        const source = media && needed ? pickSource(media, constrained ? 0 : viewportWidth, canPlay) : null;
        // Each scene shows its own poster (or the original night-city still). Idle layers fetch nothing.
        const poster = media?.poster ?? (viewportWidth <= 1280 ? stillCompact : stillWide);
        const style = { '--scene-tint': scene.tint, '--scene-poster': needed ? `url("${poster}")` : 'none' } as CSSProperties;
        return (
          <div key={scene.id} className={styles.scene} data-role={role} data-status={state.status[position]} data-scene={scene.id} style={style}>
            {source && media && (
              <video
                ref={playback.videoRef(position)}
                className={styles.video}
                src={source.src}
                poster={media.poster}
                muted
                playsInline
                loop
                preload="auto"
                disablePictureInPicture
                disableRemotePlayback
                onLoadedData={() => playback.onReady(position)}
                onPlaying={() => playback.onReady(position)}
                onError={() => playback.onError(position)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
