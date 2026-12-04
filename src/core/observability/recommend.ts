import { coefficientTolerance } from '../algebra/rref';
import { byId, type RoadId, type TrafficNetwork } from '../network/types';
import type { SolveResult } from '../solver/result';
import { solveNetwork } from '../solver/solve';

function inputKey(network: TrafficNetwork) {
  return JSON.stringify([
    network.id,
    byId(network.junctions).map(j => [j.id, j.externalInflow, j.externalOutflow]),
    byId(network.roads).map(r => [r.id, r.sourceId, r.targetId, r.capacity ?? null, r.measuredFlow]),
    byId(network.sensors ?? []).map(s => [s.id, s.roadId, s.enabled, s.reading]),
  ], (_, value: unknown) => typeof value === 'number' && !Number.isFinite(value) ? String(value) : value);
}

/** Free coordinates are independent by construction: their rows in the null basis form the identity. */
export function recommendMeasurements(network: TrafficNetwork, result?: SolveResult): RoadId[] {
  const snapshot = result?.equationSystem?.network;
  const current = snapshot && inputKey(snapshot) === inputKey(network) ? result! : solveNetwork(network);
  return current.algebraicStatus === 'infinite' ? [...current.freeRoadIds] : [];
}

export function measurementCandidates(result: SolveResult) {
  const { equationSystem, solutionSpace } = result;
  if (!solutionSpace || !equationSystem) return [];
  const { nullSpace } = solutionSpace;
  const total = equationSystem.columnRoadIds.length;
  const signatures = equationSystem.unknownRoadIds.flatMap((id, column) =>
    result.roads[id].status === 'unresolved' ? [{ id, vector: nullSpace.map(direction => direction[column]) }] : [],
  );
  return signatures.map(({ id, vector }) => {
    const pivot = vector.findIndex(value => Math.abs(value) > coefficientTolerance);
    // A second road becomes determined iff its null-space row is proportional to
    // the measured road's row. No particular or synthetic reading is needed.
    const resolvesRoadIds = signatures.filter(other => other.vector.every((value, index) =>
      Math.abs(value * vector[pivot] - other.vector[pivot] * vector[index]) <= coefficientTolerance,
    )).map(other => other.id);
    return {
      roadId: id, rankGain: 1,
      resolvesRoadIds, coverageAfterIfConsistent: {
        determined: total - signatures.length + resolvesRoadIds.length,
        total,
      },
    };
  });
}
