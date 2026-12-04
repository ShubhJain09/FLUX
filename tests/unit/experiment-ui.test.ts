import { describe, expect, it } from 'vitest';
import { buildExperimentView } from '../../src/features/landing/model/experiment';
import { baselineExperiment, type ExperimentInput } from '../../src/features/landing/model/scenarios';
import {
  DEMO_SOUTH_READING, GUIDED_REPLAY, experimentInput, experimentReducer, initialExperimentState, readingFormOpen,
  type ExperimentAction, type ExperimentState,
} from '../../src/features/landing/experiment/experimentReducer';
import {
  barTones, countTone, diagramLabel, evidenceLines, experimentPhase, mathStatus, orderedRoads, roadStatusWord,
  sectionLede, showSuggestion, statusTone, suggestionText, whyText,
} from '../../src/features/landing/experiment/experimentPresentation';

const run = (actions: ExperimentAction[], from: ExperimentState = initialExperimentState) => actions.reduce(experimentReducer, from);
const view = (input: Partial<ExperimentInput>) => buildExperimentView({ ...baselineExperiment, ...input });

describe('experiment reducer', () => {
  it('places a sensor, rejects bad drafts and applies a valid reading', () => {
    const blind = run([{ type: 'toggle-sensor', sensor: 'central' }, { type: 'place-sensor' }]);
    expect(blind).toMatchObject({ centralEnabled: false, southPlaced: true, southReading: null, editing: true });
    expect(readingFormOpen(blind)).toBe(true);

    for (const draft of ['', '-5', '12.5', '901', '1e2']) {
      const rejected = run([{ type: 'set-draft', draft }, { type: 'submit-reading', limit: 900 }], blind);
      expect(rejected.southReading).toBeNull();
      expect(rejected.draftError).toContain('Enter a whole number from 0 to 900.');
      expect(rejected.revision).toBe(blind.revision);
      expect(experimentReducer(rejected, { type: 'set-draft', draft: '1' }).draftError).toBeNull();
    }

    const sent = run([{ type: 'set-draft', draft: ' 250 ' }, { type: 'submit-reading', limit: 900 }], blind);
    expect(sent).toMatchObject({ southReading: 250, editing: false, draftError: null });
    expect(readingFormOpen(sent)).toBe(false);
    expect(sent.revision).toBe(blind.revision + 1);
  });

  it('edits, closes and removes the sensor, and resets to the baseline', () => {
    const sent = run([{ type: 'place-sensor' }, { type: 'submit-reading', limit: 900 }]);
    const editing = experimentReducer(sent, { type: 'edit-reading' });
    expect(readingFormOpen(editing)).toBe(true);
    expect(readingFormOpen(experimentReducer(editing, { type: 'close-editing' }))).toBe(false);
    // Escape cannot hide the form while the placed sensor still waits for its first reading.
    expect(readingFormOpen(run([{ type: 'place-sensor' }, { type: 'close-editing' }]))).toBe(true);
    expect(experimentReducer(sent, { type: 'remove-sensor' })).toMatchObject({ southPlaced: false, southReading: null, editing: false });
    expect(experimentReducer(initialExperimentState, { type: 'edit-reading' })).toEqual(initialExperimentState);
    const reset = experimentReducer(sent, { type: 'reset' });
    expect(experimentInput(reset)).toEqual(baselineExperiment);
    expect(reset.draft).toBe(String(DEMO_SOUTH_READING));
  });

  it('runs the guided replay timeline to the restored state', () => {
    expect(GUIDED_REPLAY.map(step => step.at)).toEqual([0, 1800, 4200, 6000, 7000]);
    const states = GUIDED_REPLAY.flatMap(step => step.action ? [step.action] : [])
      .reduce<ExperimentState[]>((trail, action) => [...trail, experimentReducer(trail.at(-1)!, action)], [
        run([{ type: 'toggle-sensor', sensor: 'north' }]),
      ]);
    const phases = states.slice(1).map(state => buildExperimentView(experimentInput(state)).phase);
    expect(phases).toEqual(['full-picture', 'go-blind', 'add-sensor', 'see-again']);
    expect(states.at(-1)).toMatchObject({ southReading: DEMO_SOUTH_READING, editing: false });
  });
});

describe('experiment presentation', () => {
  it('derives the lede, rank title, evidence lines and status from the engine', () => {
    const baseline = view({});
    expect(sectionLede(baseline)).toBe('Three corridors carry 900 vehicles per hour from west to east. Two sensors are enough to see all six roads. Switch one off and watch what the city loses.');
    expect(baseline.evidence.systemRank).toBe(6);
    expect(evidenceLines(baseline).map(line => line.text)).toEqual([
      'A  n1 + c1 + s1 = 900', 'N  n1 = n2', 'C  c1 = c2', 'S  s1 = s2', 'B  n2 + c2 + s2 = 900',
      'n1 = 260', 'c1 = 340', '→ s1 = 300',
    ]);
    expect(mathStatus(baseline)).toBe('Unique solution · s1 = 900 − 260 − 340 = 300');
    expect(countTone(baseline)).toBe('ink');
    expect(statusTone(baseline)).toBe('green');
    expect(diagramLabel(baseline)).toBe('Three-corridor network. The whole network is visible. 6 of 6 roads visible.');
    const junctionRank = view({ northEnabled: false, centralEnabled: false }).evidence.rank;
    expect(whyText(baseline.total, junctionRank)).toBe('Six roads are unknown. Junction equations tie them together and fix four of the six degrees of freedom. Each independent reading fixes one more. A unique answer needs rank 6.');
  });

  it('shows the blind relation, the suggestion and the inactive last reading', () => {
    const blind = view({ centralEnabled: false });
    expect(blind.evidence.systemRank).toBe(5);
    expect(showSuggestion(blind)).toBe(true);
    expect(suggestionText(blind)).toBe('One new reading on the south road is independent of the sensor still working, so it is enough to see again.');
    expect(suggestionText(view({ centralEnabled: false, northEnabled: false }))).toBe('Two pieces are missing. Switch a sensor back on, then add one on the south road.');
    expect(evidenceLines(blind).find(line => line.text === 'c1 = 340')).toMatchObject({ struck: true, tone: 'coral', tag: 'last reading, inactive' });
    expect(evidenceLines(blind).at(-1)).toMatchObject({ text: '→ c1 + s1 = 640', tone: 'amber' });
    expect(mathStatus(blind)).toBe('Underdetermined · 1 degree of freedom · c1 + s1 = 640');
    expect(barTones(blind)).toEqual(['green', 'green', 'blind', 'blind', 'blind', 'blind']);
    expect(showSuggestion(view({ centralEnabled: false, southPlaced: true }))).toBe(false);
  });

  it('keeps conflicts coral and never marks "See again" current for violated or inconsistent results (D-C3)', () => {
    const inconsistent = view({ southPlaced: true, southReading: 200 });
    expect(experimentPhase(inconsistent)).toBe('add-sensor');
    expect(countTone(inconsistent)).toBe('coral');
    expect(mathStatus(inconsistent)).toMatch(/^Inconsistent · residual 100 veh\/h · tolerance \d\.\de-\d+$/);
    expect(orderedRoads(inconsistent).map(roadStatusWord)).toEqual(['Conflicting', 'Unresolved', 'Conflicting', 'Unresolved', 'Conflicting', 'Unresolved']);

    const negative = view({ centralEnabled: false, southPlaced: true, southReading: 700 });
    expect(experimentPhase(negative)).toBe('add-sensor');
    expect(mathStatus(negative)).toBe('Unique solution · c1 = 900 − 260 − 700 = -60 · violated: c1 = -60 < 0, c2 = -60 < 0, s1 = 700 > capacity 600, s2 = 700 > capacity 600');
    expect(orderedRoads(negative).map(roadStatusWord)).toEqual(['Measured', 'Inferred', 'Conflicting', 'Conflicting', 'Conflicting', 'Conflicting']);

    const forced = view({ centralEnabled: false, northEnabled: false, southPlaced: true, southReading: 900 });
    expect(roadStatusWord(orderedRoads(forced)[0]!)).toBe("Forced to 0 (flows can't be negative)");
    expect(view({ centralEnabled: false, southPlaced: true, southReading: DEMO_SOUTH_READING }).phase).toBe('see-again');
  });
});
