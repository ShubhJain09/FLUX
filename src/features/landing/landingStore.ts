import { useSyncExternalStore } from 'react';

// Cross-section UI state only (IMPLEMENTATION_PLAN §3): three distant components read these values.
// Results are never stored here; every section derives them from the engine.

export type ExperimentPhase = 'full-picture' | 'go-blind' | 'add-sensor' | 'see-again';
export type LensMode = 'all' | 'blind';

interface LandingState {
  experimentPhase: ExperimentPhase;
  lensMode: LensMode;
  /** Incremented by "Watch Demo"; the experiment starts its guided replay when it changes. */
  demoRequest: number;
  companionDismissed: boolean;
}

let state: LandingState = { experimentPhase: 'full-picture', lensMode: 'all', demoRequest: 0, companionDismissed: false };
const listeners = new Set<() => void>();

function setState(patch: Partial<LandingState>) {
  const next = { ...state, ...patch };
  if (Object.keys(patch).every(key => Object.is(next[key as keyof LandingState], state[key as keyof LandingState]))) return;
  state = next;
  listeners.forEach(listener => listener());
}

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** Subscribe to one slice; components re-render only when that slice changes. */
export function useLanding<T>(select: (current: LandingState) => T): T {
  return useSyncExternalStore(subscribe, () => select(state), () => select(state));
}

export const landingActions = {
  setExperimentPhase: (experimentPhase: ExperimentPhase) => setState({ experimentPhase }),
  setLensMode: (lensMode: LensMode) => setState({ lensMode }),
  requestDemo: () => setState({ demoRequest: state.demoRequest + 1 }),
  dismissCompanion: () => setState({ companionDismissed: true }),
};
