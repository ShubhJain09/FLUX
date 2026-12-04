import { describe, expect, it } from 'vitest';
import { buildExperimentView, parseSyntheticReading } from '../../src/features/landing/model/experiment';
import {
  baselineExperiment, experimentNetwork, type ExperimentInput,
} from '../../src/features/landing/model/scenarios';
import { buildBlindSpotsView, buildLandingMatrixView, buildLensView, buildMovementView } from '../../src/features/landing/model/views';
import { buildStudioView } from '../../src/view-models/network';

describe('shared and landing views', () => {
  it('derives the corrected Blind Spots statuses and all captions', () => {
    const view = buildBlindSpotsView();
    expect(view.observability.inferred).toEqual(['r03', 'r08', 'r09', 'r10']);
    expect(view.observability.unresolved).toHaveLength(9);
    expect(view.measuredCaption).toBe('4 of 17 roads measured');
    expect(view.connectedCaption).toBe('12 junctions · in = out');
    expect(view.observability.percentage).toBeCloseTo(8 / 17 * 100);
  });

  it('uses the same topology, measurements and evidence across Studio, Movement, Lens and Matrix', () => {
    const studio = buildStudioView(experimentNetwork(baselineExperiment), 'c1');
    const movement = buildMovementView('inspect', 'c1');
    expect(movement.selectedExplanation).toBe('Measured by a sensor');
    expect(movement.evidence).toEqual(studio.evidence);
    expect(studio.evidence.equations.map(row => row.junctionId)).toEqual(['A', 'C']);
    expect(buildMovementView('model').displayRoads.every(road => road.presentation === 'neutral')).toBe(true);
    expect(buildMovementView('discover').suggestedRoad?.roadId).toBe('s1');
    expect(buildLandingMatrixView()).toEqual(studio.evidence.matrix);
    expect(buildLensView(true).junctions.find(junction => junction.id === 'C')?.throughput).toBe(340);
    expect(buildLensView(false).junctions.find(junction => junction.id === 'C')?.throughput).toBeNull();
    expect(buildLensView(false).observability.counts).toEqual({ determined: 2, total: 6 });
  });

  it('uses actual blackout, waiting and restoration results for copy, relations and phase', () => {
    const blackout = { ...baselineExperiment, centralEnabled: false };
    const before = buildExperimentView(baselineExperiment);
    const blind = buildExperimentView(blackout);
    const waiting = buildExperimentView({ ...blackout, southPlaced: true });
    const restored = buildExperimentView({ ...blackout, southPlaced: true, southReading: 300 });
    expect(before.headline).toBe('The whole network is visible.');
    expect(blind.headline).toBe('The city lost sight of 4 roads.');
    expect(blind.caption).toBe('central + south = 640 veh/h together · split unknown');
    expect(blind.suggestedRoad?.roadId).toBe('s1');
    expect(blind.sensors.find(sensor => sensor.id === 'central')?.evidenceLabel).toBe('last reading, inactive');
    expect(waiting.determined).toBe(blind.determined);
    expect(waiting.explanation).toContain('A sensor only helps once it reports.');
    expect(restored).toMatchObject({ phase: 'see-again', determined: 6, headline: 'Visibility restored.' });
    expect(restored.caption).toBe('central inferred: 340 veh/h');
    expect(restored.roads.find(road => road.id === 's1')?.presentation).toBe('synthetic');
  });

  const exceptional: { input: Partial<ExperimentInput>; severity: string; determined: number }[] = [
    { input: { southReading: 200 }, severity: 'inconsistent', determined: 0 },
    { input: { southReading: 700, centralEnabled: false }, severity: 'negative', determined: 6 },
    { input: { southReading: 100, centralEnabled: false }, severity: 'over-capacity', determined: 6 },
    { input: { southReading: 900, northEnabled: false, centralEnabled: false }, severity: 'over-capacity', determined: 2 },
    { input: { southReading: 1000, northEnabled: false, centralEnabled: false }, severity: 'negative', determined: 2 },
    { input: { southReading: NaN }, severity: 'invalid', determined: 0 },
  ];

  it.each(exceptional)('classifies exceptional reading $input.southReading as $severity', ({ input, severity, determined }) => {
    const view = buildExperimentView({ ...baselineExperiment, southPlaced: true, ...input });
    expect(view).toMatchObject({ phase: 'add-sensor', severity, determined });
    if (severity === 'inconsistent') {
      expect(view.evidence.maxResidual).toBe(100);
      expect(view.roads.find(road => road.id === 'c2')).toMatchObject({ value: null, label: '?' });
    }
  });

  it('reports redundant measurements and enforces the synthetic input format', () => {
    const view = buildExperimentView({ ...baselineExperiment, southPlaced: true, southReading: 300 });
    expect(view.headline).toBe('Fully visible, with a reading to spare.');
    for (const value of ['', '-5', '12.5', '901', '1e2', 'Infinity']) {
      expect(parseSyntheticReading(value, view.readingLimit).error).toContain('Enter a whole number from 0 to 900.');
    }
    expect(parseSyntheticReading('0', view.readingLimit)).toEqual({ value: 0, error: null });
  });
});
