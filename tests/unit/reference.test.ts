import { describe, expect, it } from 'vitest';
import { measurementCandidates, solveNetwork, type Road, type TrafficNetwork } from '../../src/core/index';

function seeded(seed: number) {
  return (limit: number) => {
    // LCG with 32-bit arithmetic is reproducible across JS engines.
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 2 ** 32 * limit);
  };
}

function withBoundaries(roads: Road[], truth: number[], junctionCount: number): TrafficNetwork {
  const balances = Array<number>(junctionCount).fill(0);
  roads.forEach((road, index) => {
    balances[Number(road.sourceId)] += truth[index];
    balances[Number(road.targetId)] -= truth[index];
  });
  return {
    id: 'seeded', roads, junctions: balances.map((value, index) => ({
      id: String(index), name: 'Junction', externalInflow: Math.max(0, value), externalOutflow: Math.max(0, -value),
    })),
  };
}

function components(count: number, roads: readonly Road[]) {
  const groups: Set<string>[] = Array.from({ length: count }, (_, index) => new Set([String(index)]));
  for (const road of roads) {
    const left = groups.find(group => group.has(road.sourceId))!;
    const right = groups.find(group => group.has(road.targetId))!;
    if (left === right) continue;
    right.forEach(id => left.add(id));
    groups.splice(groups.indexOf(right), 1);
  }
  return groups;
}

/** Incidence rank is |V| − components; a column is determined iff deletion creates a component. */
function graphOracle(network: TrafficNetwork) {
  const unknown = network.roads.filter(road => road.measuredFlow === null);
  const groups = components(network.junctions.length, unknown);
  const rank = network.junctions.length - groups.length;
  const balance = new Map(network.junctions.map(j => [j.id, j.externalInflow - j.externalOutflow]));
  for (const { measuredFlow, sourceId, targetId } of network.roads) {
    if (measuredFlow === null) continue;
    balance.set(sourceId, balance.get(sourceId)! - measuredFlow);
    balance.set(targetId, balance.get(targetId)! + measuredFlow);
  }
  const consistent = groups.every(group => [...group].reduce((sum, id) => sum + balance.get(id)!, 0) === 0);
  const bridges = unknown.filter(road => components(network.junctions.length,
    unknown.filter(other => other !== road)).length > groups.length);
  return { unknown, bridges, rank, consistent };
}

function enumerateDAG(network: TrafficNetwork) {
  const limit = network.junctions.reduce((sum, junction) => sum + junction.externalInflow, 0);
  const positive = new Set<string>();
  let feasible = false;
  const flow: number[] = [];

  // In a DAG, a road cannot carry more than all external supply. Integer
  // supplies and readings admit integral extreme points by incidence integrality.
  function enumerate(index: number) {
    if (index === network.roads.length) {
      const balanced = network.junctions.every(junction => network.roads.reduce((net, road, column) =>
        net + flow[column] * (Number(road.sourceId === junction.id) - Number(road.targetId === junction.id)), 0,
      ) === junction.externalInflow - junction.externalOutflow);
      if (balanced) {
        feasible = true;
        network.roads.forEach((road, column) => { if (flow[column] > 0) positive.add(road.id); });
      }
      return;
    }
    const fixed = network.roads[index].measuredFlow;
    for (let value = fixed ?? 0; value <= (fixed ?? limit); value++) {
      flow[index] = value;
      enumerate(index + 1);
    }
  }
  enumerate(0);
  return { feasible, positive };
}

describe('independent seeded reference', () => {
  it('checks 240 rank, consistency and determinacy cases against graph connectivity and known witnesses', () => {
    const random = seeded(0x5a10);
    for (let trial = 0; trial < 240; trial++) {
      const junctionCount = 2 + random(5);
      const truth = Array.from({ length: 1 + random(9) }, () => random(13));
      const roads = truth.map((value, index) => {
        const source = random(junctionCount);
        const target = (source + 1 + random(junctionCount - 1)) % junctionCount;
        return { id: `r${index}`, sourceId: String(source), targetId: String(target),
          measuredFlow: random(3) === 0 ? value : null };
      });
      let network = withBoundaries(roads, truth, junctionCount);
      if (trial % 4 === 0) {
        const selected = random(junctionCount);
        network = { ...network, junctions: network.junctions.map((junction, index) =>
          index === selected ? { ...junction, externalInflow: junction.externalInflow + 1 } : junction) };
      }
      const expected = graphOracle(network);
      const result = solveNetwork(network);
      expect(result.valid, `trial ${trial}`).toBe(true);
      expect(result.rank, `trial ${trial}`).toBe(expected.rank);
      expect(result.augmentedRank, `trial ${trial}`).toBe(expected.rank + Number(!expected.consistent));
      expect(result.algebraicStatus, `trial ${trial}`).toBe(
        !expected.consistent ? 'inconsistent' : expected.rank === expected.unknown.length ? 'unique' : 'infinite',
      );
      expect(Object.keys(result.roads).filter(id => result.roads[id].status === 'inferred')).toEqual(
        expected.consistent ? expected.bridges.map(road => road.id) : [],
      );
      if (!expected.consistent) continue;
      for (const [index, road] of roads.entries()) {
        const solved = result.roads[road.id];
        if (solved.status !== 'unresolved') expect(solved.value, `trial ${trial}, ${road.id}`).toBe(truth[index]);
      }
      expect(result.maxResidual).toBe(0);
      for (const candidate of measurementCandidates(result)) {
        const nextRoads = roads.map((road, index) => road.id === candidate.roadId ? { ...road, measuredFlow: truth[index] } : road);
        const next = graphOracle({ ...network, roads: nextRoads });
        const determined = roads.length - next.unknown.length + next.bridges.length;
        expect(candidate.coverageAfterIfConsistent.determined, `trial ${trial}, ${candidate.roadId}`).toBe(determined);
      }
    }
  });

  it('checks non-negativity violations and forced zeros on 96 DAGs by enumerating integer assignments', () => {
    const random = seeded(0x915e);
    for (let trial = 0; trial < 96; trial++) {
      const candidates = [[0, 1], [0, 2], [0, 3], [1, 3], [2, 3], [1, 2]];
      const edges = candidates.filter(() => random(5) > 0);
      const truth = edges.map(() => random(2));
      const roads = edges.map(([source, target], index) => ({
        id: `r${index}`, sourceId: String(source), targetId: String(target),
        measuredFlow: random(4) === 0 ? truth[index] + (trial % 3 === 0 ? 1 : 0) : null,
      }));
      const network = withBoundaries(roads, truth, 4);
      const expected = enumerateDAG(network);
      const result = solveNetwork(network);
      if (result.algebraicStatus === 'inconsistent') {
        expect(expected.feasible).toBe(false);
        continue;
      }
      expect(result.feasibility.status === 'violated', `trial ${trial}`).toBe(!expected.feasible);
      if (expected.feasible) {
        const forced = roads.filter(road => result.roads[road.id].status === 'unresolved' && !expected.positive.has(road.id));
        expect(Object.keys(result.feasibility.forcedByNonNegativity).toSorted(), `trial ${trial}`)
          .toEqual(forced.map(road => road.id));
      }
    }
  });
});
