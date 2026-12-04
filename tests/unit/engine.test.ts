import { describe, expect, it } from 'vitest';
import {
  analyzeMeasurementChange, analyzeSensorRemoval, buildEquations, changeMeasurement, coverage, invariantRelations,
  measurementCandidates, recommendMeasurements, solveNetwork, validateNetwork, type Road, type TrafficNetwork,
} from '../../src/core/index';
import { baselineExperiment, experimentNetwork } from '../../src/features/landing/model/scenarios';

function junction(id: string, net: number) {
  return { id, name: 'Shared label', externalInflow: Math.max(net, 0), externalOutflow: Math.max(-net, 0) };
}

function road(id: string, sourceId: string, targetId: string, measuredFlow: number | null = null): Road {
  return { id, sourceId, targetId, measuredFlow };
}

const branch: TrafficNetwork = {
  id: 'branch', junctions: [junction('T', -12.5), junction('S', 12.5), junction('A', 0)],
  roads: [road('ST', 'S', 'T'), road('AT', 'A', 'T'), road('SA', 'S', 'A', 0)],
};

describe('solver evidence', () => {
  it('maps known zero, incidence signs, boundaries, and the measurement row in ID order', () => {
    const system = buildEquations(branch);
    expect(system.rowJunctionIds).toEqual(['A', 'S', 'T']);
    expect(system.columnRoadIds).toEqual(['AT', 'SA', 'ST']);
    expect(system.unknownRoadIds).toEqual(['AT', 'ST']);
    expect(system.B).toEqual([[1, -1, 0], [0, 1, 1], [-1, 0, -1]]);
    expect(system.b).toEqual([0, 12.5, -12.5]);
    expect(system.measurementMatrix).toEqual([[0, 1, 0]]);
    expect(system.equations[0].terms[1]).toEqual({ roadId: 'SA', coefficient: -1, knownValue: 0 });
  });

  it('replays row operations and verifies the original residuals', () => {
    const result = solveNetwork(branch);
    const system = result.equationSystem!;
    const matrix = system.A.map((row, index) => [...row, system.b[index]]);
    for (const step of result.steps) {
      if (step.kind === 'swap') [matrix[step.row], matrix[step.with]] = [matrix[step.with], matrix[step.row]];
      else if (step.kind === 'scale') matrix[step.row] = matrix[step.row].map(value => value * step.factor);
      else matrix[step.row] = matrix[step.row].map((value, index) => value + step.factor * matrix[step.from][index]);
    }
    expect(matrix).toEqual(result.reducedMatrix);
    expect(result.residuals).toEqual({ A: 0, S: 0, T: 0 });
    expect(result.maxResidual).toBe(0);
    expect(result.roads.ST).toEqual({ status: 'inferred', value: 12.5 });
  });

  it('produces stable evidence under reordering, including solution space, without mutating inputs', () => {
    const network = experimentNetwork({ ...baselineExperiment, centralEnabled: false });
    const before = structuredClone(network);
    const expected = solveNetwork(network);
    const reordered = { ...network, junctions: network.junctions.toReversed(),
      roads: network.roads.toReversed(), sensors: network.sensors!.toReversed() };
    expect(solveNetwork(reordered)).toEqual(expected);
    expect(solveNetwork(network)).toEqual(expected);
    expect(network).toEqual(before);
    expect(expected.roads.c1).toEqual({ status: 'unresolved', value: null });
    expect(expected.solutionSpace?.nullSpace).toHaveLength(1);
    expect(invariantRelations(expected, { maxTerms: 1 })).toEqual([]);
  });

  it('distinguishes disconnected inconsistency from global balance and handles an empty network', () => {
    const disconnected = { id: 'disconnected', junctions: [junction('a', 3), junction('b', -3)], roads: [] };
    expect(solveNetwork(disconnected)).toMatchObject({ algebraicStatus: 'inconsistent', augmentedRank: 1, maxResidual: 3 });
    const empty = solveNetwork({ id: 'empty', junctions: [], roads: [] });
    expect(empty).toMatchObject({ algebraicStatus: 'unique', rank: 0, unknownCount: 0, roads: {} });
    expect(coverage(empty)).toBeNull();
  });

  it('uses separate coefficient and flow tolerances and retains full precision near zero', () => {
    const large = { ...branch, junctions: [junction('S', 1e12), junction('T', -1e12)], roads: [road('ST', 'S', 'T')] };
    const largeResult = solveNetwork(large);
    expect(largeResult).toMatchObject({ rank: 1, roads: { ST: { value: 1e12 } } });
    expect(largeResult.tolerance).toBeCloseTo(1000);
    const perturbed = { ...large, junctions: [junction('S', 1e12), junction('T', -1e12 + 1)] };
    expect(solveNetwork(perturbed)).toMatchObject({ algebraicStatus: 'unique', maxResidual: 1 });
    expect(solveNetwork(perturbed, { tolerance: .5 })).toMatchObject({ algebraicStatus: 'inconsistent', maxResidual: 1 });
    expect(solveNetwork(large, { tolerance: NaN })).toMatchObject({ valid: false, issues: [{ code: 'invalid-tolerance' }] });
  });

  it('reports arithmetic overflow and independently validates invalid identities and capacities', () => {
    const overflow = { ...branch, junctions: [junction('A', 0), junction('B', 0)],
      roads: [road('P', 'A', 'B', Number.MAX_VALUE), road('Q', 'A', 'B', Number.MAX_VALUE)] };
    expect(solveNetwork(overflow)).toMatchObject({ valid: false, issues: [{ code: 'numeric-range' }] });
    const invalid = { ...branch, junctions: [...branch.junctions, branch.junctions[0]], roads: [{ ...branch.roads[0], capacity: -1 }],
      sensors: [{ id: 'X', roadId: 'absent', enabled: true, reading: null }] };
    expect(validateNetwork(invalid).map(issue => issue.code)).toEqual(['duplicate-id', 'negative-capacity', 'missing-sensor-road']);
    expect(() => buildEquations(invalid)).toThrow('invalid network');
  });

  it('keeps ID lookups safe for names inherited from Object.prototype', () => {
    const network = { id: 'keys', junctions: [junction('constructor', 1), junction('__proto__', -1)],
      roads: [road('__proto__', 'constructor', '__proto__')] };
    expect(solveNetwork(network).roads.__proto__).toEqual({ status: 'inferred', value: 1 });
  });
});

describe('physical feasibility and sensors', () => {
  it('finds wide forced-zero and negative cuts while retaining algebraic uncertainty', () => {
    const network: TrafficNetwork = {
      id: 'wide', junctions: [junction('A', 10), junction('B', -10)],
      roads: [road('direct', 'A', 'B', 10), ...Array.from({ length: 5 }, (_, i) => road(`p${i}`, 'A', 'B'))],
    };
    const zero = solveNetwork(network);
    expect(zero.algebraicStatus).toBe('infinite');
    expect(zero.feasibility).toMatchObject({ status: 'not-established',
      forcedByNonNegativity: { p0: 0, p1: 0, p2: 0, p3: 0, p4: 0 } });
    expect(coverage(zero)).toEqual({ determined: 1, total: 6 });
    const negative = solveNetwork(changeMeasurement(network, { kind: 'road-reading', roadId: 'direct', value: 11 }));
    expect(negative.feasibility.violations).toContainEqual({ kind: 'negative-sum',
      roadIds: ['p0', 'p1', 'p2', 'p3', 'p4'], sum: -1 });
  });

  it('keeps cycles free when a zero cut constrains other roads', () => {
    const network = { id: 'cycle', junctions: [junction('A', 0), junction('B', 0), junction('C', 0)],
      roads: [road('AB', 'A', 'B'), road('AB2', 'A', 'B'), road('BC', 'B', 'C'), road('CB', 'C', 'B')] };
    const result = solveNetwork(network);
    expect(result.feasibility.forcedByNonNegativity).toEqual({ AB: 0, AB2: 0 });
    expect(result.roads.BC.value).toBeNull();
  });

  it('distinguishes a repeated reading from contradiction and retains both sensor observations', () => {
    const initial: TrafficNetwork = { ...branch, sensors: [
      { id: 'external', roadId: 'SA', reading: 0, enabled: true },
    ] };
    const repeated = solveNetwork(initial);
    expect(repeated).toMatchObject({ algebraicStatus: 'unique', redundantMeasurementCount: 1 });
    const conflict = analyzeMeasurementChange(initial, { kind: 'sensor-reading', sensorId: 'external', value: 1 }).after;
    expect(conflict).toMatchObject({ algebraicStatus: 'inconsistent', rank: 2, augmentedRank: 2,
      systemRank: 3, systemAugmentedRank: 4, maxResidual: 1 });
    expect(coverage(conflict)).toBeNull();
    expect(conflict.measurementResiduals).toHaveLength(2);
    expect(conflict.roads.ST.value).toBeNull();
  });

  it('re-solves blackout, a waiting sensor, supplied zero, and restoration from the stored reading', () => {
    const baseline = experimentNetwork(baselineExperiment);
    const blackout = analyzeMeasurementChange(baseline, { kind: 'sensor-enabled', sensorId: 'central', enabled: false });
    expect(blackout.countChange).toBe(-4);
    expect(blackout.lostRoadIds.toSorted()).toEqual(['c1', 'c2', 's1', 's2']);
    expect(blackout.after.equationSystem?.measurements).toHaveLength(1);
    const waiting = analyzeMeasurementChange(blackout.network, { kind: 'add-sensor',
      sensor: { id: 'replacement', roadId: 's1', reading: null, enabled: true } });
    expect(waiting.countChange).toBe(0);
    const zero = analyzeMeasurementChange(waiting.network, { kind: 'sensor-reading', sensorId: 'replacement', value: 0 });
    expect(zero.countChange).toBe(4);
    expect(zero.after.roads.s1).toEqual({ status: 'measured', value: 0 });
    const restored = analyzeMeasurementChange(blackout.network, { kind: 'sensor-enabled', sensorId: 'central', enabled: true });
    expect(restored.after.roads).toEqual(blackout.before.roads);
    expect(analyzeSensorRemoval(baseline).map(removal => removal.countChange)).toEqual([-4, -4]);
  });

  it('recommends a rank-gaining basis and recomputes stale recommendations', () => {
    const network = experimentNetwork({ ...baselineExperiment, centralEnabled: false });
    const result = solveNetwork(network);
    const candidates = measurementCandidates(result);
    expect(candidates.map(candidate => candidate.roadId)).toEqual(['c1', 'c2', 's1', 's2']);
    expect(candidates.every(candidate => candidate.rankGain === 1 &&
      candidate.coverageAfterIfConsistent.determined === 6)).toBe(true);
    expect(recommendMeasurements(network, result)).toHaveLength(1);
    expect(recommendMeasurements(experimentNetwork(baselineExperiment), result)).toEqual([]);
    expect(candidates.every(candidate => !Object.hasOwn(candidate, 'value'))).toBe(true);
  });
});
