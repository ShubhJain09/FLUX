import type { CSSProperties } from 'react';
import styles from './FlowArt.module.css';

const RIB_COUNT = 34;
/** Ribs that carry a small travelling highlight, like a vehicle moving along a lane. */
const CARRIERS = new Set([3, 9, 14, 21, 26, 31]);
/** One full there-and-back cycle: twice the alternating wave duration in FlowArt.module.css. */
const WAVE_PERIOD_MS = 28_000;
/** Evaluated once per page load (each auth route is a full navigation). */
const PAGE_PHASE_MS = -(Date.now() % WAVE_PERIOD_MS);

/**
 * Decorative ribbed artwork: vertical lanes whose warm band rises and falls as a slow travelling
 * wave. Each rib's resting offset follows a sum of sines, so the static frame (reduced motion)
 * still reads as a deliberate wave. The phase is derived from the wall clock, so moving between
 * /signin and /signup (full page loads) continues the wave instead of restarting it.
 */
export function FlowArt() {
  return (
    <div className={styles.art} aria-hidden="true">
      {Array.from({ length: RIB_COUNT }, (_, index) => {
        const rest = Math.sin(index * 0.17 - 0.6) * 13 + Math.sin(index * 0.71 + 1) * 3;
        const style = {
          '--rest': `${rest.toFixed(2)}%`,
          '--delay': `${PAGE_PHASE_MS - index * 260}ms`,
          '--carrier-delay': `${-(index * 1.7) % 9}s`,
        } as CSSProperties;
        return (
          <span key={index} className={styles.rib} style={style}>
            <span className={styles.band} />
            {CARRIERS.has(index) && <span className={styles.carrier} />}
          </span>
        );
      })}
      <span className={styles.shade} />
    </div>
  );
}
