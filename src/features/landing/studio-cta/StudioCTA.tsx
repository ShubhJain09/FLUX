import previewLarge from '../../../assets/studio/studio-preview-1600.webp';
import previewSmall from '../../../assets/studio/studio-preview-960.webp';
import styles from './StudioCTA.module.css';

/** Approved final call to action (FLUX Landing.dc.html lines 632–658). Open Studio navigates to /studio. */
export function StudioCTA() {
  return (
    <section id="studio" className={styles.section} data-component="StudioCTA" aria-labelledby="studio-title">
      <div className="flux-container">
        <div className={styles.row}>
          <h2 id="studio-title" className={styles.title}>There&apos;s more to movement than meets the eye.</h2>
          <div className={styles.aside}>
            <p className={styles.lede}>Build a network, switch sensors off and see exactly what your measurements can and cannot tell you.</p>
            <div className={styles.actions}>
              <a className={styles.primary} href="/studio">
                Open Studio <span aria-hidden="true">↗</span>
              </a>
              <a className={styles.secondary} href="#foundations">Read the methodology</a>
            </div>
          </div>
        </div>
        {/* A real capture of the built Studio (DECISIONS D7), not a mock-up. */}
        <a className={styles.preview} data-layer="StudioPreview" href="/studio" tabIndex={-1} aria-hidden="true">
          <img className={styles.previewImage} src={previewLarge} srcSet={`${previewSmall} 960w, ${previewLarge} 1600w`}
            sizes="(width < 1440px) 100vw, 1312px" alt="" loading="lazy" decoding="async" width={1600} height={800} />
          <span className={styles.previewCaption}>
            <span className={styles.previewTitle}>Studio · /studio</span>
            <span className={styles.previewMeta}>Bengaluru CBD · synthetic readings · multiple-solution scenario</span>
          </span>
        </a>
      </div>
    </section>
  );
}
