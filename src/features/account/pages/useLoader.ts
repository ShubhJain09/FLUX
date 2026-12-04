import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from './format';

export type Loaded<T> =
  | { state: 'idle' | 'loading'; data: null; error: null }
  | { state: 'ready'; data: T; error: null }
  | { state: 'error'; data: null; error: string };

/**
 * Loads data for a page and exposes `reload` for retry. `load === null` means "do not fetch"
 * (for example a suspended or non-admin session), which keeps the state idle.
 */
export function useLoader<T>(load: (() => Promise<T>) | null) {
  const [result, setResult] = useState<Loaded<T>>({ state: load ? 'loading' : 'idle', data: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!load) {
      setResult({ state: 'idle', data: null, error: null });
      return;
    }
    let cancelled = false;
    setResult(current => current.state === 'ready' ? current : { state: 'loading', data: null, error: null });
    load().then(
      data => { if (!cancelled) setResult({ state: 'ready', data, error: null }); },
      (error: unknown) => { if (!cancelled) setResult({ state: 'error', data: null, error: errorMessage(error) }); },
    );
    return () => { cancelled = true; };
  }, [load, attempt]);

  const reload = useCallback(() => setAttempt(value => value + 1), []);
  return { ...result, reload, setData: (data: T) => setResult({ state: 'ready', data, error: null }) };
}
