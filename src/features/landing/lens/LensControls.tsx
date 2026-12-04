import type { KeyboardEvent } from 'react';
import type { LensMode } from '../landingStore';
import { KEYBOARD_STEP, type LensLock } from './lensGeometry';
import styles from './LensControls.module.css';

const MODES: readonly { mode: LensMode; label: string; dot: string }[] = [
  { mode: 'all', label: 'All sensors online', dot: styles.dotGreen },
  { mode: 'blind', label: 'Central sensor offline', dot: styles.dotCoral },
];

const JUMPS: readonly { lock: LensLock; label: string }[] = [
  { lock: 'n2', label: 'North road' }, { lock: 'c2', label: 'Central road' },
  { lock: 's2', label: 'South road' }, { lock: 'JC', label: 'Junction C' },
];

const SIZES = [{ label: 'S', name: 'small' }, { label: 'M', name: 'medium' }, { label: 'L', name: 'large' }] as const;

const ARROWS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-KEYBOARD_STEP, 0], ArrowRight: [KEYBOARD_STEP, 0], ArrowUp: [0, -KEYBOARD_STEP], ArrowDown: [0, KEYBOARD_STEP],
};

export function LensControls({ mode, lock, sizeIndex, onMode, onLook, onSize, onNudge }: {
  mode: LensMode;
  lock: LensLock | null;
  sizeIndex: number;
  onMode: (mode: LensMode) => void;
  onLook: (lock: LensLock) => void;
  onSize: (index: number) => void;
  onNudge: (dx: number, dy: number) => void;
}) {
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = ARROWS[event.key];
    if (!step) return;
    event.preventDefault();
    onNudge(step[0], step[1]);
  };

  return (
    <div className={styles.row}>
      <div role="group" aria-label="Sensors" className={`${styles.group} ${styles.groupSensors}`}>
        <span className={styles.label}>Sensors</span>
        <div className={styles.segmented}>
          {MODES.map(option => (
            <button key={option.mode} type="button" className={styles.segment} aria-pressed={mode === option.mode} onClick={() => onMode(option.mode)}>
              <span aria-hidden="true" className={`${styles.dot} ${option.dot}`} />{option.label}
            </button>
          ))}
        </div>
      </div>
      <div role="group" aria-label="Point the lens at" className={`${styles.group} ${styles.groupJumps}`}>
        <span className={`${styles.label} ${styles.labelSpaced}`}>Look at</span>
        {JUMPS.map(jump => (
          <button key={jump.lock} type="button" className={styles.jump} aria-pressed={lock === jump.lock} onClick={() => onLook(jump.lock)}>
            {jump.label}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Lens size" className={styles.group}>
        <span className={`${styles.label} ${styles.labelSpaced}`}>Lens</span>
        {SIZES.map((size, index) => (
          <button key={size.label} type="button" className={styles.size} aria-pressed={sizeIndex === index} aria-label={`Lens size ${size.name}`} onClick={() => onSize(index)}>
            {size.label}
          </button>
        ))}
      </div>
      <button type="button" className={styles.keyboard} aria-label="Focus here · move the lens with the arrow keys" onKeyDown={onKeyDown}>
        Focus here · move with ← ↑ → ↓
      </button>
    </div>
  );
}
