import { parseSyntheticReading } from '../model/experiment';
import { baselineExperiment, type ExperimentInput } from '../model/scenarios';

/**
 * Scripted input for the guided replay and the prefilled draft (FLUX Landing.dc.html, runGuided / initialExp).
 * It is a synthetic demonstration value typed on the visitor's behalf, never a field measurement:
 * the engine alone decides what it implies, exactly as if the visitor had entered it.
 */
export const DEMO_SOUTH_READING = 300;

export interface ExperimentState extends ExperimentInput {
  /** True while an existing reading is being edited (the form also shows while a placed sensor waits). */
  editing: boolean;
  draft: string;
  draftError: string | null;
  /** Bumped whenever the solver input changes; drives the brief solve spinner. */
  revision: number;
}

export type ExperimentAction =
  | { type: 'toggle-sensor'; sensor: 'north' | 'central' }
  | { type: 'place-sensor' }
  | { type: 'edit-reading' }
  | { type: 'set-draft'; draft: string }
  | { type: 'submit-reading'; limit: number }
  | { type: 'close-editing' }
  | { type: 'remove-sensor' }
  | { type: 'reset' }
  // Guided replay steps (MOTION_SPEC §5). They bypass the form, like the prototype timeline.
  | { type: 'replay-sensor-off'; sensor: 'north' | 'central' }
  | { type: 'replay-place-sensor' }
  | { type: 'replay-reading'; value: number };

export const initialExperimentState: ExperimentState = {
  ...baselineExperiment, editing: false, draft: String(DEMO_SOUTH_READING), draftError: null, revision: 0,
};

export function experimentInput(state: ExperimentState): ExperimentInput {
  const { northEnabled, centralEnabled, southPlaced, southReading } = state;
  return { northEnabled, centralEnabled, southPlaced, southReading };
}

function sameInput(left: ExperimentInput, right: ExperimentInput) {
  return left.northEnabled === right.northEnabled && left.centralEnabled === right.centralEnabled
    && left.southPlaced === right.southPlaced && left.southReading === right.southReading;
}

function apply(state: ExperimentState, action: ExperimentAction): Omit<ExperimentState, 'revision'> {
  switch (action.type) {
    case 'toggle-sensor':
      return action.sensor === 'north' ? { ...state, northEnabled: !state.northEnabled } : { ...state, centralEnabled: !state.centralEnabled };
    case 'place-sensor':
      return { ...state, southPlaced: true, editing: true };
    case 'edit-reading':
      return state.southPlaced ? { ...state, editing: true } : state;
    case 'set-draft':
      return { ...state, draft: action.draft, draftError: null };
    case 'submit-reading': {
      const parsed = parseSyntheticReading(state.draft.trim(), action.limit);
      return parsed.value === null ? { ...state, draftError: parsed.error }
        : { ...state, southReading: parsed.value, editing: false, draftError: null };
    }
    case 'close-editing':
      return { ...state, editing: false };
    case 'remove-sensor':
      return { ...state, southPlaced: false, southReading: null, editing: false, draftError: null };
    case 'reset':
      return { ...initialExperimentState };
    case 'replay-sensor-off':
      return action.sensor === 'north' ? { ...state, northEnabled: false } : { ...state, centralEnabled: false };
    case 'replay-place-sensor':
      return { ...state, southPlaced: true };
    case 'replay-reading':
      return { ...state, southPlaced: true, southReading: action.value, draft: String(action.value), editing: false, draftError: null };
  }
}

export function experimentReducer(state: ExperimentState, action: ExperimentAction): ExperimentState {
  const next = apply(state, action);
  return { ...next, revision: sameInput(state, next) ? state.revision : state.revision + 1 };
}

/** The reading form shows while a placed sensor waits for its first reading, or while a reading is edited. */
export function readingFormOpen(state: ExperimentState) {
  return state.southPlaced && (state.southReading === null || state.editing);
}

/** Guided replay timeline in ms (MOTION_SPEC §5). `null` marks the end of playback ("Playing…" → "Replay experiment"). */
export const GUIDED_REPLAY: readonly { at: number; action: ExperimentAction | null }[] = [
  { at: 0, action: { type: 'reset' } },
  { at: 1800, action: { type: 'replay-sensor-off', sensor: 'central' } },
  { at: 4200, action: { type: 'replay-place-sensor' } },
  { at: 6000, action: { type: 'replay-reading', value: DEMO_SOUTH_READING } },
  { at: 7000, action: null },
];

/** "Watch Demo" scrolls first, then replays (0 ms under reduced motion). */
export const DEMO_START_DELAY = 700;
