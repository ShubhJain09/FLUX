import { measurementCandidates, solveNetwork, type RoadId, type SolveResult, type TrafficNetwork } from '../../../core/index';

export interface CandidateGroup {
  /** Any one of these roads gives the same gain; the first is shown on the map. */
  roadIds: RoadId[];
  resolvesRoadIds: RoadId[];
}

export interface DiscoverPlan {
  groups: CandidateGroup[];
  /** Fewest extra readings (greedy) that would determine every road, or null if not reachable. */
  readingsToResolveAll: number | null;
  /** Roads the greedy plan would measure, in order. Locations only, never values. */
  greedyRoadIds: RoadId[];
}

/**
 * Sensor placement is structural: whether a road becomes determined depends only on which roads
 * are measured, never on the reading's value. The greedy loop therefore adds a placeholder
 * reading purely to re-run the rank analysis. Placeholders are never displayed as values.
 */
export function discoverPlan(network: TrafficNetwork, result: SolveResult, maxSteps = 12): DiscoverPlan {
  const groups = groupCandidates(result);
  if (!result.valid || result.algebraicStatus !== 'infinite') {
    return { groups, readingsToResolveAll: result.algebraicStatus === 'unique' ? 0 : null, greedyRoadIds: [] };
  }
  const greedyRoadIds: RoadId[] = [];
  let current = network;
  let currentResult: SolveResult = result;
  for (let step = 0; step < maxSteps; step++) {
    const best = groupCandidates(currentResult)[0];
    if (!best) break;
    const roadId = best.roadIds[0];
    greedyRoadIds.push(roadId);
    current = { ...current, sensors: [...current.sensors ?? [], {
      id: `placeholder:${roadId}`, roadId, enabled: true, reading: 0, synthetic: true,
    }] };
    currentResult = solveNetwork(current);
    if (!currentResult.valid) break;
    if (currentResult.algebraicStatus !== 'infinite') {
      return { groups, readingsToResolveAll: greedyRoadIds.length, greedyRoadIds };
    }
  }
  return { groups, readingsToResolveAll: null, greedyRoadIds };
}

function groupCandidates(result: SolveResult): CandidateGroup[] {
  const groups = new Map<string, CandidateGroup>();
  for (const candidate of measurementCandidates(result)) {
    const key = candidate.resolvesRoadIds.toSorted().join('|');
    const group = groups.get(key);
    if (group) group.roadIds.push(candidate.roadId);
    else groups.set(key, { roadIds: [candidate.roadId], resolvesRoadIds: candidate.resolvesRoadIds.toSorted() });
  }
  return [...groups.values()].sort((left, right) =>
    right.resolvesRoadIds.length - left.resolvesRoadIds.length || (left.roadIds[0] < right.roadIds[0] ? -1 : 1));
}
