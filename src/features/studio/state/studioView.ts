import { solveNetwork, type JunctionId, type RoadId, type TrafficNetwork } from '../../../core/index';
import { buildNetworkView } from '../../../view-models/network';
import { discoverPlan } from '../model/discover';
import type { StudioDocument } from '../model/document';
import { buildVerification } from '../model/verification';

export type Selection =
  | { kind: 'road'; id: RoadId }
  | { kind: 'junction'; id: JunctionId }
  | null;

export type Headline = 'empty' | 'invalid' | 'unique' | 'infinite' | 'inconsistent' | 'infeasible';

/**
 * Everything derived from the document, computed once per edit. Every number shown anywhere in
 * Studio comes from here, which comes from the engine.
 */
export function buildStudioDerived(document: StudioDocument) {
  const view = buildNetworkView(document.network);
  const { result } = view;
  const headline: Headline = !result.valid ? 'invalid'
    : !document.network.junctions.length ? 'empty'
      : result.algebraicStatus === 'inconsistent' ? 'inconsistent'
        : result.feasibility.status === 'violated' ? 'infeasible'
          : result.algebraicStatus;
  const baseline = solveNetwork(withAllSensorsOn(document.network));
  const determinedWith = (solved: typeof result) => new Set(solved.valid && solved.algebraicStatus !== 'inconsistent'
    ? Object.keys(solved.roads).filter(id => solved.roads[id].value !== null) : []);
  const before = determinedWith(baseline);
  const now = determinedWith(result);
  return {
    ...view,
    headline,
    verification: buildVerification(result),
    roadById: Object.fromEntries(view.roads.map(road => [road.id, road])),
    discover: discoverPlan(document.network, result),
    /** Blackout: roads determined with every sensor on but not with the current set. */
    lostRoadIds: new Set([...before].filter(id => !now.has(id))),
    baselineDeterminedCount: before.size,
  };
}

function withAllSensorsOn(network: TrafficNetwork): TrafficNetwork {
  return { ...network, sensors: (network.sensors ?? []).map(sensor => ({ ...sensor, enabled: true })) };
}

export type StudioDerived = ReturnType<typeof buildStudioDerived>;
export type RoadView = StudioDerived['roads'][number];
