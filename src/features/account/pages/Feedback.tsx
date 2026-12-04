import type { CSSProperties } from 'react';
import page from './Page.module.css';

/** Feedback for one action: polite success text, or an error announced as an alert. */
export type Feedback = { kind: 'success' | 'error'; text: string } | null;

export function FeedbackLine({ feedback }: { feedback: Feedback }) {
  return (
    <>
      <p className={page.status} role="status" aria-live="polite">{feedback?.kind === 'success' ? feedback.text : ''}</p>
      {feedback?.kind === 'error' && <p className={page.error} role="alert">{feedback.text}</p>}
    </>
  );
}

/** Sets the `--tone` custom property that chips use for their status colour. */
export function toneStyle(color: string) {
  return { '--tone': color } as CSSProperties;
}
