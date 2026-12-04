import type { ExperimentPhase } from '../landingStore';
import { EXPERIMENT_STEPS } from './experimentPresentation';
import styles from './StepTracker.module.css';

/** Four-step progress derived from the engine phase, so "See again" is never current for a conflicting result (D-C3). */
export function StepTracker({ phase }: { phase: ExperimentPhase }) {
  const current = EXPERIMENT_STEPS.findIndex(step => step.phase === phase);
  return (
    <ol className={styles.steps} aria-label="Experiment steps">
      {EXPERIMENT_STEPS.map((step, index) => {
        const state = index < current ? 'done' : index === current ? 'now' : 'next';
        return (
          <li key={step.phase} className={styles.step} data-state={state} aria-current={state === 'now' ? 'step' : undefined}>
            <span className={styles.bar} aria-hidden="true" />
            <span className={styles.number}>{String(index + 1).padStart(2, '0')}{state === 'next' ? '' : ` · ${state}`}</span>
            <span className={styles.title}>{step.title}</span>
          </li>
        );
      })}
    </ol>
  );
}
