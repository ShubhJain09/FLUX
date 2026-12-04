// Pure playback state for the hero. Positions index the playlist (only scenes that can be shown).
// Visibility is deliberately absent: pausing while off-screen is derived in the hook, so it never
// overwrites what the visitor chose.

export type SceneStatus = 'loading' | 'ready' | 'error';

export interface PlaybackState {
  active: number;
  /** Scene still fading out after a change; unmounted when the crossfade ends. */
  previous: number | null;
  playing: boolean;
  /** Why playback is paused: the visitor pressed pause, or the browser refused autoplay. */
  pausedBy: 'user' | 'blocked' | 'preference' | null;
  status: SceneStatus[];
  /** Increments on every scene change so progress restarts even when re-selecting a scene. */
  cycle: number;
}

export type PlaybackAction =
  | { type: 'select'; position: number }
  | { type: 'advance' }
  | { type: 'toggle' }
  | { type: 'autoplayBlocked' }
  | { type: 'preferenceChanged'; autoplayAllowed: boolean }
  | { type: 'ready'; position: number }
  | { type: 'error'; position: number }
  | { type: 'transitionEnd' }
  | { type: 'reset'; length: number; autoplayAllowed: boolean };

export function initialPlayback(length: number, autoplayAllowed: boolean): PlaybackState {
  return { active: 0, previous: null, playing: autoplayAllowed && length > 0, pausedBy: autoplayAllowed ? null : 'preference',
    status: Array.from({ length }, () => 'loading'), cycle: 0 };
}

function moveTo(state: PlaybackState, position: number): PlaybackState {
  if (position === state.active) return { ...state, cycle: state.cycle + 1 };
  return { ...state, previous: state.active, active: position, cycle: state.cycle + 1 };
}

/** Next scene in order. Errored scenes stay selectable (they show their poster), so nothing is skipped. */
export function nextPosition(state: PlaybackState): number {
  return state.status.length === 0 ? 0 : (state.active + 1) % state.status.length;
}

export function playbackReducer(state: PlaybackState, action: PlaybackAction): PlaybackState {
  switch (action.type) {
    case 'select':
      if (action.position < 0 || action.position >= state.status.length) return state;
      return moveTo(state, action.position);
    case 'advance':
      return state.status.length <= 1 ? { ...state, cycle: state.cycle + 1 } : moveTo(state, nextPosition(state));
    case 'toggle':
      return state.playing ? { ...state, playing: false, pausedBy: 'user' } : { ...state, playing: true, pausedBy: null };
    case 'autoplayBlocked':
      return { ...state, playing: false, pausedBy: 'blocked' };
    case 'preferenceChanged':
      // Reduced motion or data saver switching on pauses; switching off resumes only what the system paused.
      if (!action.autoplayAllowed) return state.playing ? { ...state, playing: false, pausedBy: 'preference' } : state;
      return state.pausedBy === 'preference' ? { ...state, playing: true, pausedBy: null } : state;
    case 'ready':
    case 'error': {
      const status = state.status.slice();
      if (status[action.position] === undefined) return state;
      status[action.position] = action.type === 'ready' ? 'ready' : 'error';
      return { ...state, status };
    }
    case 'transitionEnd':
      return state.previous === null ? state : { ...state, previous: null };
    case 'reset':
      return initialPlayback(action.length, action.autoplayAllowed);
  }
}
