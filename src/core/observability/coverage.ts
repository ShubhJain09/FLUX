import type { RoadId } from '../network/types';
import type { SolveResult } from '../solver/result';

export function coverage(result: SolveResult): { determined: number; total: number } | null {
  if (!result.valid || result.algebraicStatus === 'inconsistent') return null;
  const total = result.equationSystem.columnRoadIds.length;
  if (!total) return null;
  const determined = Object.values(result.roads).filter(road => road.status !== 'unresolved').length;
  return { determined, total };
}

export function observability(result: SolveResult) {
  const measured: RoadId[] = [];
  const inferred: RoadId[] = [];
  const unresolved: RoadId[] = [];
  const byStatus = { measured, inferred, unresolved };
  for (const id of result.equationSystem?.columnRoadIds ?? []) byStatus[result.roads[id].status].push(id);
  const counts = coverage(result);
  return {
    ...byStatus, counts, percentage: counts ? 100 * counts.determined / counts.total : null,
    independentReadingsNeeded: result.nullity, feasibility: result.feasibility,
  };
}
