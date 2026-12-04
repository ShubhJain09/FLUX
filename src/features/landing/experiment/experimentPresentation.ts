// Pure presentation helpers for the Blind City Experiment. Every number they print comes from the engine
// view (buildExperimentView); this module only orders, words and colours it, following the approved prototype.
import type { buildExperimentView } from '../model/experiment';
import { corridorForRoad, corridorOrder, corridors } from '../model/scenarios';
import { JUNCTIONS, ROADS, SENSOR_ANCHORS } from '../networkGeometry';
import type { ExperimentPhase } from '../landingStore';

export type ExperimentView = ReturnType<typeof buildExperimentView>;
export type RoadView = ExperimentView['roads'][number];
export type SensorView = ExperimentView['sensors'][number];
export type Tone = 'ink' | 'ink2' | 'ink3' | 'green' | 'amber' | 'coral';

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const numberWord = (count: number) => NUMBER_WORDS[count] ?? String(count);
export const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Corridor display name ("North"), or the raw id when a road is outside the three corridors. */
export function corridorName(roadId: string) {
  const corridor = corridorForRoad(roadId);
  return corridor ? capitalise(corridor) : roadId;
}

/** Prototype order: north, central, south, first segment before second (ROADS order). */
const roadOrder = (id: string) => {
  const index = ROADS.findIndex(road => road.id === id);
  return index === -1 ? ROADS.length : index;
};
const byRoadOrder = (left: string, right: string) => roadOrder(left) - roadOrder(right);
const junctionOrder = (id: string) => {
  const index = JUNCTIONS.findIndex(junction => junction.id === id);
  return index === -1 ? JUNCTIONS.length : index;
};

export function orderedRoads(view: ExperimentView): RoadView[] {
  return view.roads.toSorted((left, right) => byRoadOrder(left.id, right.id));
}

export function sensorAnchor(roadId: string) {
  return Object.hasOwn(SENSOR_ANCHORS, roadId) ? SENSOR_ANCHORS[roadId as keyof typeof SENSOR_ANCHORS] : null;
}

/* ---------- status tones (DESIGN_SYSTEM §2, DECISIONS D3.1) ---------- */

/** Visibility count: ink when fully determined and feasible, amber when unresolved, coral for any conflict. */
export function countTone(view: ExperimentView): Tone {
  return view.severity === 'determined' ? 'ink' : view.severity === 'unresolved' ? 'amber' : 'coral';
}

/** Headline, explanation status line and math status: green replaces ink for the healthy state. */
export function statusTone(view: ExperimentView): Tone {
  return view.severity === 'determined' ? 'green' : countTone(view);
}

export function barTones(view: ExperimentView): ('green' | 'blind' | 'empty')[] {
  return Array.from({ length: view.total }, (_, index) =>
    index < view.determined ? 'green' : view.severity === 'determined' ? 'empty' : 'blind');
}

/** Diagram label colour per road presentation. */
export function roadLabelTone(road: RoadView): Tone {
  return road.presentation === 'unresolved' ? 'amber' : road.presentation === 'conflict' ? 'coral' : 'green';
}

/** Evidence-table colour: measured and synthetic readings stay ink, inferred values are green. */
export function roadTableTone(road: RoadView): Tone {
  switch (road.presentation) {
    case 'unresolved': return 'amber';
    case 'conflict': return 'coral';
    case 'inferred': return 'green';
    default: return 'ink';
  }
}

export function roadStatusWord(road: RoadView) {
  switch (road.presentation) {
    case 'measured': return 'Measured';
    case 'inferred': return 'Inferred';
    case 'synthetic': return 'Synthetic';
    case 'conflict': return 'Conflicting';
    case 'unresolved': return road.forcedValue === null ? 'Unresolved' : `Forced to ${road.label} (flows can't be negative)`;
  }
}

export const hasDots = (road: RoadView) =>
  road.presentation === 'measured' || road.presentation === 'inferred' || road.presentation === 'synthetic';

/* ---------- step tracker ---------- */

export const EXPERIMENT_STEPS: readonly { phase: ExperimentPhase; title: string }[] = [
  { phase: 'full-picture', title: 'Full picture' },
  { phase: 'go-blind', title: 'Go blind' },
  { phase: 'add-sensor', title: 'Add a sensor' },
  { phase: 'see-again', title: 'See again' },
];

/** The view types its phase as a plain string; narrow it to the shared store's union. */
export function experimentPhase(view: ExperimentView): ExperimentPhase {
  return EXPERIMENT_STEPS.find(step => step.phase === view.phase)?.phase ?? 'full-picture';
}

/* ---------- copy derived from the view ---------- */

export function boundaryFlows(view: ExperimentView) {
  const entering = view.evidence.equations.reduce((sum, equation) => sum + Math.max(0, equation.boundary), 0);
  const leaving = view.evidence.equations.reduce((sum, equation) => sum + Math.max(0, -equation.boundary), 0);
  return { entering, leaving };
}

export function sectionLede(view: ExperimentView) {
  const sensors = view.sensors.filter(sensor => sensor.state === 'online').length;
  return `${capitalise(numberWord(corridorOrder.length))} corridors carry ${view.readingLimit} vehicles per hour from west to east. `
    + `${capitalise(numberWord(sensors))} sensors are enough to see all ${numberWord(view.total)} roads. Switch one off and watch what the city loses.`;
}

export function diagramLabel(view: ExperimentView) {
  return `Three-corridor network. ${view.headline} ${view.determined} of ${view.total} roads visible.`;
}

/** Prototype suggestText, worded from the engine's candidate instead of the prototype's own solver. */
export function suggestionText(view: ExperimentView) {
  const suggestion = view.suggestedRoad;
  if (!suggestion) return '';
  const road = corridorName(suggestion.roadId).toLowerCase();
  const nullity = view.evidence.nullity ?? 0;
  return suggestion.coverageAfterIfConsistent.determined >= view.total
    ? `One new reading on the ${road} road is independent of the sensor still working, so it is enough to see again.`
    : `${capitalise(numberWord(nullity))} pieces are missing. Switch a sensor back on, then add one on the ${road} road.`;
}

/** Suggestion and slot appear only while the network is blind and the engine recommends the slot. */
export function showSuggestion(view: ExperimentView) {
  return view.suggestedRoad !== null && view.severity === 'unresolved';
}

export function sensorLabel(sensor: SensorView, corridor: string) {
  const name = capitalise(corridor);
  switch (sensor.state) {
    case 'online': return `${name} sensor, online. Press to switch it off`;
    case 'offline': return `${name} sensor, offline. Press to switch it back on`;
    case 'waiting': return `New ${corridor} sensor, waiting for a reading`;
    case 'synthetic': return `New ${corridor} sensor, synthetic reading ${sensor.reading} vehicles per hour. Press to edit`;
  }
}

export const suggestedSlotLabel = (corridor: string) => `Suggested location on the ${corridor} road. Press to add a sensor`;

/* ---------- mathematical evidence ---------- */

export interface EvidenceLine { text: string; tone: Tone; tag: string; struck: boolean }

const sumText = (roadIds: readonly string[]) => roadIds.toSorted(byRoadOrder).join(' + ');

/** Junction balance written as the prototype does: roads first ("n1 + c1 + s1 = 900", "n1 = n2"). */
function balanceText(equation: ExperimentView['evidence']['equations'][number]) {
  const entering = equation.terms.filter(term => term.coefficient === -1).map(term => term.roadId);
  const leaving = equation.terms.filter(term => term.coefficient === 1).map(term => term.roadId);
  const inSide = [sumText(entering), equation.boundary > 0 ? String(equation.boundary) : ''].filter(Boolean).join(' + ');
  const outSide = [sumText(leaving), equation.boundary < 0 ? String(-equation.boundary) : ''].filter(Boolean).join(' + ');
  return entering.length === 0 ? `${outSide} = ${inSide}` : `${inSide} = ${outSide}`;
}

/** The boundary equation whose unmeasured road is worked out from the others (the network entry). */
const entryEquation = (view: ExperimentView) => view.evidence.equations.find(equation => equation.boundary > 0) ?? null;

const relationRoads = (view: ExperimentView) =>
  view.relation ? view.relation.corridors.map(name => corridors[name][0]) : [];

export function evidenceLines(view: ExperimentView): EvidenceLine[] {
  const junctionLines = view.evidence.equations
    .toSorted((left, right) => junctionOrder(left.junctionId) - junctionOrder(right.junctionId))
    .map((equation): EvidenceLine => ({
      text: `${equation.junctionId}  ${balanceText(equation)}`, tone: equation.boundary === 0 ? 'ink2' : 'ink',
      tag: equation.boundary === 0 ? '' : 'junction', struck: false,
    }));

  // D-M7: an offline sensor's value is its last reading, shown struck through and never as current knowledge.
  const sensorLines = view.sensors
    .filter(sensor => sensor.reading !== null)
    .toSorted((left, right) => byRoadOrder(left.roadId, right.roadId))
    .map((sensor): EvidenceLine => {
      const text = `${sensor.roadId} = ${sensor.reading}`;
      if (sensor.state === 'offline') return { text, tone: 'coral', tag: sensor.evidenceLabel ?? 'offline', struck: true };
      if (sensor.state === 'synthetic') return { text, tone: 'ink', tag: 'synthetic', struck: false };
      return { text, tone: 'green', tag: 'sensor', struck: false };
    });

  const derived: EvidenceLine[] = [];
  const status = view.result.algebraicStatus;
  if (status === 'inconsistent') {
    derived.push({ text: `→ residual ${view.evidence.maxResidual}`, tone: 'coral', tag: 'conflict', struck: false });
  } else if (status === 'infinite' && view.relation) {
    derived.push({ text: `→ ${relationRoads(view).join(' + ')} = ${view.relation.sum}`, tone: 'amber', tag: 'unresolved', struck: false });
  } else if (status === 'unique') {
    const unknown = entryEquation(view)?.terms.filter(term => term.knownValue === null) ?? [];
    for (const { roadId } of unknown) {
      const road = view.roads.find(candidate => candidate.id === roadId);
      if (!road) continue;
      const violated = road.presentation === 'conflict';
      derived.push({ text: `→ ${road.id} = ${road.label}`, tone: violated ? 'coral' : 'green', tag: violated ? 'violated' : 'inferred', struck: false });
    }
  }
  return [...junctionLines, ...sensorLines, ...derived];
}

function violationText(view: ExperimentView) {
  const parts = view.evidence.feasibility.violations.map(violation => {
    switch (violation.kind) {
      case 'negative': return `${violation.roadId} = ${violation.value} < 0`;
      case 'over-capacity': return `${violation.roadId} = ${violation.value} > capacity ${violation.capacity}`;
      case 'negative-sum': return `${sumText(violation.roadIds)} = ${violation.sum} < 0`;
    }
  });
  return parts.length ? ` · violated: ${parts.join(', ')}` : '';
}

function forcedText(view: ExperimentView) {
  const forced = Object.keys(view.evidence.feasibility.forcedByNonNegativity).toSorted(byRoadOrder);
  return forced.length ? ` · ${forced.join(', ')} forced to 0 (flows can't be negative)` : '';
}

/** Tolerance only matters when it decides an outcome (DECISIONS D3.1), so it is printed for inconsistency. */
const formatTolerance = (tolerance: number | null) => tolerance === null ? '—' : tolerance.toExponential(1);

export function mathStatus(view: ExperimentView) {
  const { evidence } = view;
  switch (view.result.algebraicStatus) {
    case null:
      return 'Not solved · invalid input';
    case 'inconsistent':
      return `Inconsistent · residual ${evidence.maxResidual} veh/h · tolerance ${formatTolerance(evidence.tolerance)}`;
    case 'infinite': {
      const freedom = evidence.nullity ?? 0;
      const relation = view.relation ? ` · ${relationRoads(view).join(' + ')} = ${view.relation.sum}` : '';
      return `Underdetermined · ${freedom} degree${freedom === 1 ? '' : 's'} of freedom${relation}${forcedText(view)}${violationText(view)}`;
    }
    case 'unique': {
      const redundant = view.result.redundantMeasurementCount;
      if (redundant > 0) {
        return `Unique · ${numberWord(redundant)} redundant measurement${redundant === 1 ? '' : 's'} · residual ${evidence.maxResidual}${violationText(view)}`;
      }
      const entry = entryEquation(view);
      const unknown = entry?.terms.filter(term => term.knownValue === null) ?? [];
      const target = unknown.length === 1 ? view.roads.find(road => road.id === unknown[0]?.roadId) : undefined;
      if (!entry || !target) return `Unique solution${violationText(view)}`;
      const known = entry.terms.filter(term => term.knownValue !== null)
        .toSorted((left, right) => byRoadOrder(left.roadId, right.roadId))
        .map(term => ` − ${term.knownValue}`).join('');
      return `Unique solution · ${target.id} = ${entry.boundary}${known} = ${target.label}${violationText(view)}`;
    }
  }
}

/** Prototype "Why" paragraph; counts come from the network (junction rank = rank with no readings). */
export function whyText(total: number, junctionRank: number) {
  return `${capitalise(numberWord(total))} roads are unknown. Junction equations tie them together and fix ${numberWord(junctionRank)} of the ${numberWord(total)} degrees of freedom. `
    + `Each independent reading fixes one more. A unique answer needs rank ${total}.`;
}
