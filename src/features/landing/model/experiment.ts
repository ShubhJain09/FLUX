import { buildEvidenceView, buildNetworkView } from '../../../view-models/network';
import {
  corridorForRoad, corridorOrder, corridors, experimentNetwork, southRoad, type ExperimentInput,
} from './scenarios';

export function parseSyntheticReading(draft: string, max: number) {
  const value = Number(draft);
  return /^\d+$/.test(draft) && value <= max ? { value, error: null }
    : { value: null, error: `Enter a whole number from 0 to ${max}.` }; // digits only: '1e2', '12.5' and '-5' are rejected
}

export function buildExperimentView(input: ExperimentInput) {
  const network = experimentNetwork(input);
  const view = buildNetworkView(network);
  const { result } = view;
  const evidence = buildEvidenceView(result);
  const { counts } = view.observability;
  const total = result.equationSystem?.columnRoadIds.length ?? 0;
  const determined = counts?.determined ?? 0;
  // The canonical experiment has one entry. Its equation carries all measured corridor terms.
  const entry = result.equations.find(equation => equation.boundary > 0);
  const inflow = entry?.boundary ?? network.junctions.find(junction => junction.externalInflow > 0)?.externalInflow ?? 0;
  const preferredRelation = result.invariantSums.find(({ roadIds }) =>
    roadIds.every(id => corridorOrder.some(name => corridors[name][0] === id)),
  );
  const relation = preferredRelation ? {
    ...preferredRelation, corridors: corridorOrder.filter(name => preferredRelation.roadIds.includes(corridors[name][0])),
  } : null;
  const negative = result.feasibility.violations.find(issue => issue.kind === 'negative');
  const negativeSum = result.feasibility.violations.find(issue => issue.kind === 'negative-sum');
  const capacity = result.feasibility.violations.find(issue => issue.kind === 'over-capacity');
  const forcedCorridors = corridorOrder.filter(name => corridors[name].some(
    id => Object.hasOwn(result.feasibility.forcedByNonNegativity, id),
  ));
  const waiting = input.southPlaced && input.southReading === null;
  const restored = input.southPlaced && input.southReading !== null && result.feasibility.status === 'feasible';
  const phase = restored ? 'see-again' : input.southPlaced ? 'add-sensor'
    : result.algebraicStatus === 'infinite' ? 'go-blind' : 'full-picture';
  const suggestedRoad = !input.southPlaced ? view.candidates.find(candidate => candidate.roadId === southRoad) ?? null : null;

  let headline = '';
  let explanation = '';
  let caption = '';
  if (result.algebraicStatus === 'inconsistent') {
    const gap = Math.abs(result.maxResidual ?? 0);
    const measuredTotal = entry?.knownNetFlow ?? 0;
    headline = "These readings don't agree.";
    explanation = `Together they account for ${measuredTotal} vehicles per hour, but ${inflow} enter. FLUX flags the ${gap}-vehicle ${measuredTotal > inflow ? 'excess' : 'gap'} instead of hiding it.`;
  } else if (negative || negativeSum) {
    headline = "That reading can't be right.";
    explanation = negative
      ? `It would leave ${negative.value} vehicles per hour on the ${corridorForRoad(negative.roadId)} corridor. Flows can't be negative.`
      : `It leaves less than nothing for the other roads: they would need ${negativeSum!.sum} vehicles per hour between them.`;
  } else if (capacity) {
    headline = 'More than the road can carry.';
    const corridor = corridorForRoad(capacity.roadId);
    explanation = result.roads[capacity.roadId].status === 'measured'
      ? `The ${corridor} reading (${capacity.value}) is above that road's configured capacity of ${capacity.capacity}.`
      : `It would put ${capacity.value} vehicles per hour on the ${corridor} corridor, above its configured capacity of ${capacity.capacity}.`;
  } else if (forcedCorridors.length) {
    headline = 'No room left on the other roads.';
    explanation = `The readings already account for all ${inflow} vehicles per hour. Flows can't be negative, so the ${forcedCorridors.join(' and ')} roads carry 0, though the equations alone can't show it.`;
  } else if (result.algebraicStatus === 'infinite' && relation) {
    headline = `The city lost sight of ${total - determined} roads.`;
    explanation = waiting ? 'A sensor only helps once it reports. Send it a reading to see what changes.'
      : relation.corridors.length === corridorOrder.length
        ? `We know ${inflow} vehicles per hour enter, but nothing about how they spread across the three corridors.`
        : `We still know the ${relation.corridors.join(' and ')} corridors carry ${relation.sum} vehicles per hour together, but not how they split. FLUX won't guess.`;
    caption = `${relation.corridors.join(' + ')} = ${relation.sum} veh/h${relation.corridors.length === corridorOrder.length ? '' : ' together'} · split unknown`;
  } else if (result.feasibility.status === 'feasible') {
    const inferredCorridor = corridorOrder.find(name => result.roads[corridors[name][0]].status === 'inferred');
    if (result.redundantMeasurementCount > 0) {
      headline = 'Fully visible, with a reading to spare.';
      explanation = 'Every corridor is measured and the readings agree with each other. One of them adds no new information.';
    } else if (restored && inferredCorridor) {
      const value = result.roads[corridors[inferredCorridor][0]].value;
      headline = 'Visibility restored.';
      explanation = `The ${inferredCorridor} corridor is visible again. It is worked out from the others: ${value} vehicles per hour. The southern reading is synthetic.`;
      caption = `${inferredCorridor} inferred: ${value} veh/h`;
    } else {
      headline = 'The whole network is visible.';
      explanation = `Two sensors, on the north and central corridors, are enough. Whatever remains of the ${inflow} vehicles per hour must be using the south.`;
    }
  }

  const severity = !result.valid ? 'invalid' : result.algebraicStatus === 'inconsistent' ? 'inconsistent'
    : negative || negativeSum ? 'negative' : capacity ? 'over-capacity'
      : result.algebraicStatus === 'infinite' ? 'unresolved' : 'determined';

  return {
    ...view, phase, evidence, determined, total, severity, headline, explanation, caption, suggestedRoad,
    readingLimit: inflow, relation,
  };
}
