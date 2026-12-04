import { useId, useState, type KeyboardEvent } from 'react';
import { isValidFlow } from '../model/editor';
import styles from './BuilderPanel.module.css';

const FLOW_ERROR = 'Enter a finite number, 0 or more.';

interface FieldProps {
  label: string;
  /** Visually hidden label for dense rows where context already names the field. */
  hideLabel?: boolean;
  className?: string;
}

/**
 * Inputs here are uncontrolled and commit on blur or Enter, so a half-typed value never reaches
 * the engine. Parents pass `key={value}` so an external change (undo of a scenario, another view)
 * remounts the field with the new value. Escape restores the committed value.
 */
function useCommit(committed: string, commit: (text: string) => string | null) {
  const [error, setError] = useState<string | null>(null);
  function onBlur(text: string) {
    if (text === committed) {
      setError(null);
      return;
    }
    setError(commit(text));
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') event.currentTarget.blur();
    if (event.key === 'Escape') {
      event.currentTarget.value = committed;
      setError(null);
    }
  }
  return { error, onBlur, onKeyDown };
}

export function FlowField({ label, hideLabel, className, value, allowEmpty = false, placeholder, onCommit }: FieldProps & {
  value: number | null;
  /** Empty input commits null (for example "no reading"). */
  allowEmpty?: boolean;
  placeholder?: string;
  onCommit: (value: number | null) => void;
}) {
  const id = useId();
  const committed = value === null ? '' : String(value);
  const { error, onBlur, onKeyDown } = useCommit(committed, text => {
    const trimmed = text.trim();
    if (trimmed === '') {
      if (!allowEmpty) return FLOW_ERROR;
      onCommit(null);
      return null;
    }
    const parsed = Number(trimmed);
    if (!isValidFlow(parsed)) return FLOW_ERROR;
    onCommit(parsed);
    return null;
  });
  return (
    <div className={`${styles.field} ${className ?? ''}`}>
      <label htmlFor={id} className={hideLabel ? styles.visuallyHidden : styles.fieldLabel}>{label}</label>
      <input
        id={id} className={`${styles.input} ${styles.numeric}`} inputMode="decimal" autoComplete="off"
        defaultValue={committed} placeholder={placeholder}
        aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}
        onBlur={event => onBlur(event.currentTarget.value)} onKeyDown={onKeyDown}
      />
      {error && <p id={`${id}-error`} className={styles.fieldError} role="alert">{error}</p>}
    </div>
  );
}

export function TextField({ label, hideLabel, className, value, onCommit }: FieldProps & {
  value: string;
  onCommit: (value: string) => void;
}) {
  const id = useId();
  const { error, onBlur, onKeyDown } = useCommit(value, text => {
    if (!text.trim()) return 'Enter a name.';
    onCommit(text.trim());
    return null;
  });
  return (
    <div className={`${styles.field} ${className ?? ''}`}>
      <label htmlFor={id} className={hideLabel ? styles.visuallyHidden : styles.fieldLabel}>{label}</label>
      <input
        id={id} className={styles.input} autoComplete="off" defaultValue={value}
        aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}
        onBlur={event => onBlur(event.currentTarget.value)} onKeyDown={onKeyDown}
      />
      {error && <p id={`${id}-error`} className={styles.fieldError} role="alert">{error}</p>}
    </div>
  );
}
