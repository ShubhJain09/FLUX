import { buildEquations, type RoadId } from '../../../core/index';
import { buildEvidenceView, buildMatrixView, buildNetworkView } from '../../../view-models/network';
import {
  baselineExperiment, blindSpotsNetwork, experimentNetwork, southRoad,
} from './scenarios';

export function buildBlindSpotsView() {
  const view = buildNetworkView(blindSpotsNetwork());
  const total = view.observability.counts?.total;
  return {
    ...view,
    measuredCaption: `${view.observability.measured.length} of ${total} roads measured`,
    connectedCaption: `${view.result.equations.length} junctions · in = out`,
  };
}

export function buildMovementView(stage: 'model' | 'solve' | 'inspect' | 'discover', selectedRoadId?: RoadId) {
  const network = experimentNetwork({
    ...baselineExperiment, northEnabled: stage !== 'model',
    centralEnabled: stage === 'solve' || stage === 'inspect',
  });
  const view = buildNetworkView(network);
  const evidence = buildEvidenceView(view.result, selectedRoadId);
  return {
    ...view, stage, evidence,
    displayRoads: stage === 'model' ? view.roads.map(({ id }) => ({ id, presentation: 'neutral' as const, label: id })) : view.roads,
    selectedRoad: evidence.road,
    selectedExplanation: evidence.road?.status === 'measured' ? 'Measured by a sensor' : null,
    suggestedRoad: stage === 'discover' ? view.candidates.find(candidate => candidate.roadId === southRoad) ?? null : null,
  };
}

export function buildLensView(centralEnabled: boolean) {
  const view = buildNetworkView(experimentNetwork({ ...baselineExperiment, centralEnabled }));
  const junctions = (view.result.equationSystem?.rowJunctionIds ?? []).map(id => ({
    // Boundary junctions have no incoming roads; their throughput is the known outgoing (or incoming) total.
    id, throughput: view.result.junctionFlows[id].incoming ?? view.result.junctionFlows[id].outgoing,
  }));
  return { ...view, junctions };
}

export function buildLandingMatrixView() {
  return buildMatrixView(buildEquations(experimentNetwork(baselineExperiment)));
}
