import buttons from './buttons.module.css';
import styles from './VisibilityPanel.module.css';

/** Engine-recommended next sensor (FLUX Landing.dc.html lines 402–407). */
export function SuggestionPanel({ text, corridor, onPlace }: { text: string; corridor: string; onPlace: () => void }) {
  return (
    <div className={styles.suggestion}>
      <span className={styles.suggestionLabel}><span className={styles.suggestionIcon} aria-hidden="true" />Suggestion</span>
      <span className={styles.suggestionText}>{text}</span>
      <button type="button" className={`${buttons.primary} ${styles.suggestionButton}`} onClick={onPlace}>Add a sensor on the {corridor} road</button>
    </div>
  );
}
