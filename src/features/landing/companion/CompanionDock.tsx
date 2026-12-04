import { useEffect, useMemo, useRef, useState } from 'react';
import face from '../../../assets/mascot/flux-character-face-2x.webp';
import { buildExperimentView } from '../model/experiment';
import { baselineExperiment } from '../model/scenarios';
import { landingActions, useLanding, type ExperimentPhase, type LensMode } from '../landingStore';
import { useActiveSection } from '../layout/useActiveSection';
import styles from './CompanionDock.module.css';

const SECTIONS = ['blind-spots', 'technology', 'discover', 'xray', 'foundations', 'studio', 'about'] as const;

/** Approved section-aware hints (FLUX Landing.dc.html lines 1158–1165). The network total comes from the engine. */
function hintFor(section: string, phase: ExperimentPhase, lensMode: LensMode, total: number): string {
  switch (section) {
    case 'blind-spots': return 'Keep scrolling. The network changes with each stage.';
    case 'technology': return 'Drag the model to look around, or tap a road.';
    case 'discover': return {
      'full-picture': 'Tap the central sensor to switch it off.',
      'go-blind': 'Follow the suggestion to add a sensor on the south road.',
      'add-sensor': 'The new sensor needs a reading before it helps.',
      'see-again': `Visibility is back. Try a value that breaks the ${total} total.`,
    }[phase];
    case 'xray': return lensMode === 'blind'
      ? 'Look at the central road now. FLUX shows what it knows, and admits what it does not.'
      : 'Move the lens over a road, then switch the central sensor off and look again.';
    case 'foundations': return 'Hover a column to see which junctions a road connects.';
    case 'studio': return 'That is the tour. Studio is where you build your own network.';
    case 'about': return 'All the numbers on this page come from one synthetic network.';
    default: return '';
  }
}

/** Interactive regions the dock must never cover (AUDIT D-R2). */
const AVOID = 'main a[href], main button, main input, main [tabindex]:not([tabindex="-1"]), #xray svg, [data-component="ModelStage3D"], footer a, footer [id="ps-08"], footer span';

/**
 * Fixed guide in the bottom-right corner (≥ 760 px, after the hero). It steps aside whenever it would
 * overlap a control or an interactive visual, and returns once the area is clear.
 */
export function CompanionDock() {
  const section = useActiveSection(SECTIONS);
  const phase = useLanding(state => state.experimentPhase);
  const lensMode = useLanding(state => state.lensMode);
  const dismissed = useLanding(state => state.companionDismissed);
  const total = useMemo(() => buildExperimentView(baselineExperiment).readingLimit, []);
  const dock = useRef<HTMLElement>(null);
  const [yielding, setYielding] = useState(false);
  const visible = !dismissed && section !== 'top';

  useEffect(() => {
    if (!visible) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const box = dock.current?.getBoundingClientRect();
      if (!box || box.width === 0) return;
      const margin = 8;
      const overlaps = [...document.querySelectorAll<HTMLElement>(AVOID)].some(element => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.right > box.left - margin && rect.left < box.right + margin && rect.bottom > box.top - margin && rect.top < box.bottom + margin;
      });
      setYielding(overlaps);
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(measure); };
    queue();
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    const observer = new MutationObserver(queue);
    observer.observe(document.querySelector('main') ?? document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'style'] });
    return () => { cancelAnimationFrame(frame); removeEventListener('scroll', queue); removeEventListener('resize', queue); observer.disconnect(); };
  }, [visible]);

  if (!visible) return null;
  return (
    <aside ref={dock} className={styles.dock} data-layer="CompanionDock" data-yielding={yielding || undefined} aria-label="Guide" aria-hidden={yielding || undefined}>
      <span className={styles.icon} aria-hidden="true"><img src={face} alt="" width={40} height={40} decoding="async" /></span>
      <span className={styles.copy}>
        <span className={styles.label}>Guide</span>
        <span className={styles.text}>{hintFor(section, phase, lensMode, total)}</span>
      </span>
      <button type="button" className={styles.dismiss} aria-label="Hide guide" tabIndex={yielding ? -1 : undefined} onClick={landingActions.dismissCompanion}>×</button>
    </aside>
  );
}
