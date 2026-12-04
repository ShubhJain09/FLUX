import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useState } from 'react';
import styles from './CameraControls.module.css';

const ROTATE_STEP = 17;
const STEP_MS = 300;

/**
 * Bottom-right camera controls (handoff §4): compass (needle follows the bearing; click faces
 * north), zoom in/out, rotate ±17° and reset to the default view. Every map camera action also has
 * a keyboard path through MapLibre's handler on the focused canvas.
 */
export function CameraControls({ map, reducedMotion, onReset }: { map: MapLibreMap; reducedMotion: boolean; onReset: () => void }) {
  const [bearing, setBearing] = useState(() => map.getBearing());
  useEffect(() => {
    const update = () => setBearing(map.getBearing());
    map.on('rotate', update);
    return () => { map.off('rotate', update); };
  }, [map]);

  const duration = reducedMotion ? 0 : STEP_MS;
  const rotateBy = (degrees: number) => map.easeTo({ bearing: map.getBearing() + degrees, duration });

  return (
    <div className={styles.controls} role="toolbar" aria-label="Camera">
      <button type="button" className={styles.button} aria-label={`Face north (bearing ${Math.round(bearing)}°)`}
        title="Face north" onClick={() => map.easeTo({ bearing: 0, duration })}>
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" style={{ transform: `rotate(${-bearing}deg)` }}>
          <path d="M10 2 L13 10 L7 10 Z" fill="#FF7A64" />
          <path d="M10 18 L13 10 L7 10 Z" fill="currentColor" opacity=".6" />
        </svg>
      </button>
      <button type="button" className={styles.button} aria-label="Zoom in" title="Zoom in"
        onClick={() => map.zoomIn({ duration })}>
        <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="1.5" /></svg>
      </button>
      <button type="button" className={styles.button} aria-label="Zoom out" title="Zoom out"
        onClick={() => map.zoomOut({ duration })}>
        <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M4 10h12" stroke="currentColor" strokeWidth="1.5" /></svg>
      </button>
      <button type="button" className={styles.button} aria-label="Rotate left" title="Rotate left"
        onClick={() => rotateBy(-ROTATE_STEP)}>
        <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M5 8a6 6 0 1 1 0 5" /><path d="M5 4v4h4" />
        </svg>
      </button>
      <button type="button" className={styles.button} aria-label="Rotate right" title="Rotate right"
        onClick={() => rotateBy(ROTATE_STEP)}>
        <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M15 8a6 6 0 1 0 0 5" /><path d="M15 4v4h-4" />
        </svg>
      </button>
      <button type="button" className={styles.button} aria-label="Reset view" title="Reset view" onClick={onReset}>
        <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="10" cy="10" r="6" /><circle cx="10" cy="10" r="1.5" fill="currentColor" />
        </svg>
      </button>
    </div>
  );
}
