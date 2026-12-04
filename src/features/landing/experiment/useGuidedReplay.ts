import { useCallback, useEffect, useRef, useState, type Dispatch } from 'react';
import { useLanding } from '../landingStore';
import { DEMO_START_DELAY, GUIDED_REPLAY, type ExperimentAction } from './experimentReducer';

/**
 * Plays the scripted experiment timeline and answers "Watch Demo" requests from the hero.
 * Every timer is owned here: `cancel` (called on any manual action) and unmount clear them all.
 */
export function useGuidedReplay(dispatch: Dispatch<ExperimentAction>, reducedMotion: boolean) {
  const timers = useRef<number[]>([]);
  const [playing, setPlaying] = useState(false);

  const clearTimers = useCallback(() => {
    timers.current.forEach(id => window.clearTimeout(id));
    timers.current = [];
  }, []);

  const cancel = useCallback(() => {
    clearTimers();
    setPlaying(false);
  }, [clearTimers]);

  const start = useCallback((delay = 0) => {
    clearTimers();
    const later = (ms: number, run: () => void) => { timers.current.push(window.setTimeout(run, ms)); };
    later(delay, () => {
      setPlaying(true);
      for (const { at, action } of GUIDED_REPLAY) {
        const run = () => (action ? dispatch(action) : setPlaying(false));
        if (at === 0) run(); else later(at, run);
      }
    });
  }, [clearTimers, dispatch]);

  useEffect(() => clearTimers, [clearTimers]);

  // "Watch Demo" increments a counter in the landing store; only changes after mount start a replay.
  const demoRequest = useLanding(state => state.demoRequest);
  const seenRequest = useRef(demoRequest);
  useEffect(() => {
    if (demoRequest === seenRequest.current) return;
    seenRequest.current = demoRequest;
    start(reducedMotion ? 0 : DEMO_START_DELAY);
  }, [demoRequest, reducedMotion, start]);

  return { playing, start, cancel };
}
