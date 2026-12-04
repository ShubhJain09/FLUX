import type { CSSProperties, ReactNode } from 'react';
import { barTones, countTone, statusTone, type ExperimentView } from './experimentPresentation';
import { SolveSpinner } from './SolveSpinner';
import buttons from './buttons.module.css';
import styles from './VisibilityPanel.module.css';
import tones from './tones.module.css';

/** Visibility aside (FLUX Landing.dc.html lines 386–415): count, bars, status, explanation, suggestion and actions. */
export function VisibilityPanel({ view, revision, reducedMotion, suggestion, playing, onReplay, onReset }: {
  view: ExperimentView; revision: number; reducedMotion: boolean; suggestion: ReactNode;
  playing: boolean; onReplay: () => void; onReset: () => void;
}) {
  return (
    <aside className={styles.aside} aria-label="Visibility">
      <div className={styles.summary}>
        <div className={styles.label}>Visibility</div>
        <div className={styles.countRow}>
          <span className={`${styles.count} ${tones[countTone(view)]}`}>{view.determined}</span>
          <span className={styles.countUnit}>of {view.total} roads</span>
        </div>
        <div className={styles.bars} aria-hidden="true" style={{ '--bar-count': view.total } as CSSProperties}>
          {barTones(view).map((tone, index) => <span key={index} className={styles.bar} data-tone={tone} />)}
        </div>
        <div className={`${styles.status} ${tones[statusTone(view)]}`}>
          <span className={styles.spinner} aria-hidden="true">
            <SolveSpinner key={revision} active={revision > 0 && !reducedMotion} />
          </span>
          <span role="status">{view.headline}</span>
        </div>
        <p className={styles.explanation}>{view.explanation}</p>
      </div>
      {suggestion}
      <div className={styles.actions}>
        <button type="button" className={buttons.outline} onClick={onReplay}>
          <svg width="8" height="10" viewBox="0 0 8 10" aria-hidden="true"><polygon points="0,0 8,5 0,10" fill="currentColor" /></svg>
          {playing ? 'Playing…' : 'Replay experiment'}
        </button>
        <button type="button" className={buttons.outline} onClick={onReset}>Reset</button>
      </div>
    </aside>
  );
}
