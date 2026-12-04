import { useId, useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent, type Ref } from 'react';
import { NETWORK_VIEWBOX } from '../networkGeometry';
import buttons from './buttons.module.css';
import styles from './ReadingForm.module.css';

const HELP_TEXT = 'Synthetic value for this demonstration, not a field measurement.';

/**
 * Inline labelled group for the synthetic reading (AUDIT D-A4: not a fake dialog). Beside the new sensor on
 * wide screens; in the flow under the diagram at ≤ 600 px (AUDIT D-R4, `--reading-form-position`).
 */
export function ReadingForm({ corridor, anchor, draft, error, limit, inputRef, onDraft, onSubmit, onClose, onRemove, onClosedWithFocus }: {
  corridor: string; anchor: { x: number; y: number }; draft: string; error: string | null; limit: number;
  inputRef: Ref<HTMLInputElement>;
  onDraft: (draft: string) => void; onSubmit: () => void; onClose: () => void; onRemove: () => void;
  /** Called when the form disappears while it held focus, so focus can return to the sensor. */
  onClosedWithFocus: () => void;
}) {
  const id = useId();
  const groupRef = useRef<HTMLDivElement>(null);

  // Layout-effect cleanup runs before React detaches the node, so the focused element is still inside.
  useLayoutEffect(() => {
    const group = groupRef.current;
    return () => { if (group?.contains(document.activeElement)) onClosedWithFocus(); };
  }, [onClosedWithFocus]);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') { event.preventDefault(); onSubmit(); }
    if (event.key === 'Escape') { event.preventDefault(); onClose(); }
  };

  const position = {
    '--anchor-x': `${(anchor.x / NETWORK_VIEWBOX.width) * 100}%`,
    '--anchor-y': `${(anchor.y / NETWORK_VIEWBOX.height) * 100}%`,
  } as CSSProperties;

  return (
    <div ref={groupRef} role="group" aria-labelledby={`${id}-title`} className={styles.form} style={position}>
      <span id={`${id}-title`} className={styles.title}>New sensor on the {corridor} road</span>
      <label htmlFor={`${id}-input`} className={styles.label}>What does it count?</label>
      <div className={styles.row}>
        <div className={styles.field}>
          <input id={`${id}-input`} ref={inputRef} className={styles.input} type="number" inputMode="numeric"
            min={0} max={limit} step={1} value={draft} aria-describedby={`${id}-help`} aria-invalid={error !== null}
            onChange={event => onDraft(event.target.value)} onKeyDown={onKeyDown} />
          <span className={styles.unit}>veh/h</span>
        </div>
        <button type="button" className={`${buttons.primary} ${styles.send}`} onClick={onSubmit}>Send reading</button>
      </div>
      <span id={`${id}-help`} className={styles.help} data-error={error !== null}>{error ?? HELP_TEXT}</span>
      <button type="button" className={styles.remove} onClick={onRemove}>Remove sensor</button>
    </div>
  );
}
