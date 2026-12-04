import styles from './Hero.module.css';

/** Layer 3. Real DOM text, never baked into footage. Copy is verbatim from the approved prototype. */
export function HeroContent({ onWatchDemo }: { onWatchDemo: () => void }) {
  return (
    <div className={styles.content} data-layer="HeroContent">
      <div className={styles.contentInner}>
        <div className={styles.copy}>
          <p className={styles.eyebrow}><span>An entirely new perspective on movement</span><span className={styles.eyebrowRule} aria-hidden="true" /></p>
          {/* The space before <br> is invisible but keeps the accessible text "See the unseen flow." (the prototype read "theunseen"). */}
          <h1 className={styles.headline}>See the{' '}<br /><span className={styles.unseen}>unseen</span> flow.</h1>
          <p className={styles.lede}>Understand how cities move, even when parts of the picture are missing.</p>
          <div className={styles.actions}>
            <a className={styles.primary} href="/studio">Open Studio <span aria-hidden="true">→</span></a>
            <button type="button" className={styles.secondary} onClick={onWatchDemo}>
              <svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true"><polygon points="0,0 10,6 0,12" /></svg>Watch Demo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
