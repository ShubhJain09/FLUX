// Pure presentation for "Movement, understood" (FLUX Landing.dc.html, stage view model lines 977–1026).
// Every flow value, relation, count and status comes from the engine through buildMovementView.
// This module only arranges those results on the approved scene: no React, no DOM.

import type { DisplayEquation, RoadId } from '../../../core/index';
import { ROAD_STATUS_STYLE, type RoadStyle } from '../../../components/network-svg/statusStyles';
import type { buildMovementView } from '../model/views';
import {
  CORRIDOR_NAMES, JUNCTIONS, NETWORK_VIEWBOX, ROADS, ROAD_BY_ID, SENSOR_ANCHORS, flowDuration, type RoadGeometry,
} from '../networkGeometry';

export type MovementStage = 'model' | 'solve' | 'inspect' | 'discover';
export type MovementView = ReturnType<typeof buildMovementView>;
type RoadKey = RoadGeometry['id'];

/** Approved stage copy (prototype `stepData`), verbatim. */
export const MOVEMENT_STAGES: readonly { id: MovementStage; title: string; body: string }[] = [
  { id: 'model', title: 'Model', body: 'Draw junctions and roads, or load a network. Every road becomes an unknown and every junction an equation.' },
  { id: 'solve', title: 'Solve', body: 'Measured flows are substituted and the system is solved exactly, then classified as unique, underdetermined or inconsistent.' },
  { id: 'inspect', title: 'Inspect', body: 'Select any road to see the equations and elimination steps behind its value.' },
  { id: 'discover', title: 'Discover', body: 'Where flows stay unresolved, FLUX shows which additional measurement would pin them down.' },
];

/** The approved Inspect stage explains the central exit road until the visitor picks another one. */
export const DEFAULT_INSPECT_ROAD: RoadKey = 'c2';

// ---------- Camera (MOTION_SPEC §4.2, §4.3) ----------

export const STAGE_CAMERA: Record<MovementStage, { rx: number; rz: number; scale: number }> = {
  model: { rx: 58, rz: -32, scale: 0.9 },
  solve: { rx: 54, rz: -22, scale: 0.94 },
  inspect: { rx: 50, rz: -16, scale: 1.2 },
  discover: { rx: 60, rz: -40, scale: 0.9 },
};

export const DRAG = {
  threshold: 5, rzPerPixel: 0.3, rxPerPixel: 0.18, rzLimit: 55, rxMin: -20, rxMax: 16, buttonStep: 15,
} as const;

export interface ViewOffset { rx: number; rz: number }

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** Scene scale for the measured viewport width (the scene is 800 units wide with 20 units of margin each side). */
export function stageFit(viewportWidth: number): number {
  return clamp((viewportWidth - 24) / 760, 0.42, 1.15);
}

/** Drag offsets relative to the offsets at pointer-down. Touch rotates horizontally only (touch-action: pan-y). */
export function draggedOffset(start: ViewOffset, dx: number, dy: number, touch: boolean): ViewOffset {
  return {
    rz: clamp(start.rz + dx * DRAG.rzPerPixel, -DRAG.rzLimit, DRAG.rzLimit),
    rx: touch ? start.rx : clamp(start.rx - dy * DRAG.rxPerPixel, DRAG.rxMin, DRAG.rxMax),
  };
}

export function rotatedOffset(offset: ViewOffset, direction: -1 | 1): ViewOffset {
  return { ...offset, rz: clamp(offset.rz + direction * DRAG.buttonStep, -DRAG.rzLimit, DRAG.rzLimit) };
}

/** Scene transform and the inverse rotation that keeps billboards facing the viewer. */
export function cameraTransforms(stage: MovementStage, fit: number, offset: ViewOffset, pan: { x: number; y: number }) {
  const base = STAGE_CAMERA[stage];
  const rx = base.rx + offset.rx;
  const rz = base.rz + offset.rz;
  return {
    scene: `scale(${(base.scale * fit).toFixed(3)}) rotateX(${rx}deg) rotateZ(${rz}deg) translate3d(${pan.x}px, ${pan.y}px, 0)`,
    billboard: `rotateZ(${-rz}deg) rotateX(${-rx}deg)`,
  };
}

// ---------- Scene ----------

/**
 * Entry and exit asphalt on the 3D plate. The plate extends 40 units past the network, so the approved stage
 * runs these stubs further out (−20…820) than the 2D diagrams' BOUNDARY_STUBS (10…790).
 */
export const STAGE_BOUNDARY_STUBS = 'M-20 210 L90 210 M710 210 L820 210';

export type Tone = 'ink' | 'ink2' | 'ink3' | 'green' | 'amber' | 'coral';
export const TONE_COLOR: Record<Tone, string> = {
  ink: 'var(--ink-1)', ink2: 'var(--ink-2)', ink3: 'var(--ink-3)', green: 'var(--green)', amber: 'var(--amber)', coral: 'var(--coral)',
};

export interface SceneRoad {
  id: RoadKey; d: string; style: RoadStyle;
  stroke: string; width: number; opacity: number; dash: string | undefined;
  dots: boolean; dotSeconds: number;
}
export interface SceneLabel { key: string; x: number; y: number; z: number; text: string; tone: Tone; visible: boolean; callout: boolean }
export interface SceneJunction { id: string; x: number; y: number; height: number; related: boolean }
export type SensorPresentation = 'hidden' | 'online' | 'offline' | 'recording';
export interface SceneSensor { roadId: RoadKey; x: number; y: number; state: SensorPresentation }
export interface InspectCard { x: number; y: number; kicker: string; title: string; body: string; value: string; tone: Tone }
export interface StageLine { text: string; tone: Tone }

export interface StagePresentation {
  roads: SceneRoad[];
  labels: SceneLabel[];
  junctions: SceneJunction[];
  sensors: SceneSensor[];
  card: InspectCard | null;
  lines: StageLine[];
  tag: string;
  /** Inspect pans so the selected road's midpoint sits at the scene centre. */
  pan: { x: number; y: number };
}

export interface PresentationOptions {
  /** Road id the scene highlights (a visitor pick or the automatic Inspect road). */
  selectedRoadId: RoadKey | null;
  /** True once the build-in has played, or immediately under reduced motion. */
  revealed: boolean;
  /** Vehicle dots animate only when motion is allowed. */
  animate: boolean;
}

const roadOrder = (id: RoadId) => ROADS.findIndex(road => road.id === id);
const byRoadOrder = <T>(key: (item: T) => RoadId) => (left: T, right: T) => roadOrder(key(left)) - roadOrder(key(right));
function isRoadKey(id: RoadId | null | undefined): id is RoadKey {
  return id !== null && id !== undefined && Object.hasOwn(ROAD_BY_ID, id);
}
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
const formatNumber = (value: number) => String(value === 0 ? 0 : value).replace('-', '−');

function presentationTone(style: RoadStyle): Tone {
  if (style === 'unresolved') return 'amber';
  if (style === 'conflict') return 'coral';
  if (style === 'measured' || style === 'inferred' || style === 'synthetic') return 'green';
  return 'ink';
}

/** "n1 − n2 = 0": terms in corridor order, the first term positive. */
function formatEquation(equation: DisplayEquation): string {
  const terms = equation.terms.toSorted(byRoadOrder(term => term.roadId));
  const sign = terms[0]?.coefficient ?? 1;
  const body = terms.map((term, index) => {
    const coefficient = term.coefficient * sign;
    return index === 0 ? term.roadId : `${coefficient > 0 ? ' + ' : ' − '}${term.roadId}`;
  }).join('');
  return `${body} = ${formatNumber(equation.boundary * sign)}`;
}

/** "A  s1 = 900 − 260 − 340 = 300": the single unknown term solved from the known ones. */
function substitutionLine(equation: DisplayEquation, roadId: RoadId, value: number): string {
  const sign = equation.terms.find(term => term.roadId === roadId)?.coefficient ?? 1;
  const known = equation.terms.filter(term => term.roadId !== roadId).toSorted(byRoadOrder(term => term.roadId));
  const sum = known.map(term => `${term.coefficient * sign > 0 ? ' − ' : ' + '}${formatNumber(term.knownValue ?? 0)}`).join('');
  return `${equation.junctionId}  ${roadId} = ${formatNumber(equation.boundary * sign)}${sum} = ${formatNumber(value)}`;
}

const unknownTerms = (equation: DisplayEquation) => equation.terms.filter(term => term.knownValue === null);

function algebraicWord(view: MovementView) {
  switch (view.result.algebraicStatus) {
    case 'unique': return { tag: 'unique', line: 'unique solution' };
    case 'infinite': return { tag: 'underdetermined', line: 'underdetermined' };
    case 'inconsistent': return { tag: 'inconsistent', line: 'inconsistent' };
    default: return { tag: 'invalid input', line: 'not solved' };
  }
}

/** The relation to show for unresolved roads: prefer the one across first segments (e.g. c1 + s1). */
function preferredRelation(relations: MovementView['result']['invariantSums']) {
  return relations.find(relation => relation.roadIds.every(id => isRoadKey(id) && ROAD_BY_ID[id].segment === 1)) ?? relations[0] ?? null;
}

function relationLine(view: MovementView, relation: { roadIds: RoadId[]; sum: number }) {
  const roads = relation.roadIds.toSorted(byRoadOrder(id => id));
  // Name the junction whose unknown terms are exactly the related roads (the entry junction here).
  const source = view.result.equations.find(equation => {
    const unknown = unknownTerms(equation).map(term => term.roadId);
    return unknown.length === roads.length && roads.every(id => unknown.includes(id));
  });
  return `${source ? `${source.junctionId}  ` : ''}${roads.join(' + ')} = ${formatNumber(relation.sum)}`;
}

function modelLines(view: MovementView): StageLine[] {
  const equations = view.result.equations;
  const firstRoad = (equation: DisplayEquation) => Math.min(...equation.terms.map(term => roadOrder(term.roadId)));
  const entries = equations.filter(equation => equation.boundary > 0);
  // Pass-through junctions, in corridor order. The exit equation is the redundant one (rank = junctions − 1).
  const internal = equations.filter(equation => equation.boundary === 0).toSorted((a, b) => firstRoad(a) - firstRoad(b));
  return [
    { text: entries.map(equation => `${equation.junctionId}  ${formatEquation(equation)}`).join(' · '), tone: 'ink' },
    { text: internal.map(equation => `${equation.junctionId}  ${formatEquation(equation)}`).join(' · '), tone: 'ink2' },
    { text: `${equations.length} junctions · ${view.evidence.unknownCount} unknown roads`, tone: 'ink3' },
  ];
}

function solveLines(view: MovementView): StageLine[] {
  const measurements = (view.result.equationSystem?.measurements ?? []).toSorted(byRoadOrder(item => item.roadId));
  // The approved line solves the corridor nobody measures: the equation with one unknown and the most readings.
  const derivation = view.result.equations
    .filter(equation => unknownTerms(equation).length === 1)
    .toSorted((a, b) => b.terms.length - a.terms.length)
    .flatMap(equation => {
      const roadId = unknownTerms(equation)[0]!.roadId;
      const value = view.result.roads[roadId]?.value ?? null;
      return value === null ? [] : [substitutionLine(equation, roadId, value)];
    })[0];
  const counts = view.observability.counts;
  return [
    { text: `measured  ${measurements.map(item => `${item.roadId} = ${formatNumber(item.value)}`).join(' · ')}`, tone: 'green' },
    { text: derivation ?? '', tone: 'ink2' },
    { text: `→ ${algebraicWord(view).line} · ${counts?.determined ?? 0} / ${counts?.total ?? 0} determined`, tone: 'ink' },
  ];
}

/** Why the selected road has its value. A measured road says so instead of showing a derivation (AUDIT D-M6). */
function inspectLines(view: MovementView, roadId: RoadKey): StageLine[] {
  const road = view.selectedRoad;
  const lines: StageLine[] = [{ text: `selected  ${roadId}`, tone: 'ink' }];
  if (!road || road.value === null) {
    const relation = preferredRelation(view.evidence.relations);
    lines.push({ text: relation ? relationLine(view, relation) : 'no equation determines this road', tone: 'amber' });
    lines.push({ text: `→ ${roadId} = ?`, tone: 'amber' });
    return lines;
  }
  if (view.selectedExplanation) {
    lines.push({ text: view.selectedExplanation, tone: 'ink2' });
  } else {
    // Conservation at the road's upstream junction, as in the approved copy.
    const upstream = view.evidence.equations.find(equation => equation.junctionId === ROAD_BY_ID[roadId].from);
    const passThrough = upstream && upstream.boundary === 0 && upstream.terms.length === 2;
    const other = upstream?.terms.find(term => term.roadId !== roadId)?.roadId;
    const solvable = upstream && unknownTerms(upstream).length === 1;
    lines.push({
      text: passThrough && other ? `${upstream.junctionId}  ${formatEquation(upstream)}  ⇒  ${roadId} = ${other}`
        : solvable ? substitutionLine(upstream, roadId, road.value)
          : `${roadId} follows from ${plural(view.evidence.equations.length, 'junction equation')}`,
      tone: 'ink2',
    });
  }
  lines.push({ text: `→ ${roadId} = ${road.label} veh/h`, tone: 'green' });
  return lines;
}

function discoverLines(view: MovementView): StageLine[] {
  const offline = view.sensors.filter(sensor => sensor.state === 'offline').toSorted(byRoadOrder(sensor => sensor.roadId));
  const relation = preferredRelation(view.result.invariantSums);
  const nullity = view.result.nullity ?? 0;
  const suggested = view.suggestedRoad;
  const corridor = isRoadKey(suggested?.roadId) ? ROAD_BY_ID[suggested.roadId].corridor : null;
  const options = view.candidates
    .filter(candidate => isRoadKey(candidate.roadId) && ROAD_BY_ID[candidate.roadId].corridor === corridor)
    .map(candidate => candidate.roadId)
    .toSorted(byRoadOrder(id => id));
  return [
    { text: offline.map(sensor => `sensor ${sensor.roadId} offline`).join(' · '), tone: 'coral' },
    { text: relation ? `${relationLine(view, relation)} · ${plural(nullity, 'degree')} of freedom` : '', tone: 'amber' },
    { text: options.length ? `→ measure ${options.join(' or ')} to resolve` : '', tone: 'ink' },
  ];
}

function roadStyleFor(view: MovementView, stage: MovementStage, id: RoadKey, selected: RoadKey | null): RoadStyle {
  if (selected === id) return 'selected';
  if (selected && stage === 'inspect' && ROAD_BY_ID[id].corridor !== ROAD_BY_ID[selected].corridor) return 'dim';
  return view.displayRoads.find(road => road.id === id)?.presentation ?? 'neutral';
}

function inspectCard(view: MovementView, stage: MovementStage, roadId: RoadKey): InspectCard {
  const geometry = ROAD_BY_ID[roadId];
  const road = view.selectedRoad;
  const upstreamRoad = ROADS.find(candidate => candidate.corridor === geometry.corridor && candidate.to === geometry.from);
  const body = upstreamRoad
    ? `Leaves junction ${geometry.from}, enters ${geometry.to}. Equal to ${upstreamRoad.id} by conservation at ${geometry.from}.`
    : `Leaves junction ${geometry.from}, enters ${geometry.to}. What enters ${geometry.to} must leave it.`;
  let value: string;
  let tone: Tone;
  if (stage === 'model') {
    value = 'flow unknown until solved';
    tone = 'ink2';
  } else if (!road || road.value === null) {
    const relation = preferredRelation(view.evidence.relations);
    const partner = relation?.roadIds.find(id => id !== roadId);
    value = relation && isRoadKey(partner)
      ? `${road?.label ?? '?'} · shares ${formatNumber(relation.sum)} veh/h with ${CORRIDOR_NAMES[ROAD_BY_ID[partner].corridor].toLowerCase()}`
      : `${road?.label ?? '?'} · not determined`;
    tone = 'amber';
  } else {
    value = `${road.label} veh/h · ${road.presentation}`;
    tone = presentationTone(road.presentation);
  }
  return {
    x: geometry.mid.x, y: geometry.mid.y,
    kicker: `Road ${roadId} · ${CORRIDOR_NAMES[geometry.corridor]} corridor`,
    title: stage === 'inspect' ? 'Why this value' : 'Selected road',
    body, value, tone,
  };
}

function sceneSensors(view: MovementView, stage: MovementStage): SceneSensor[] {
  return (Object.keys(SENSOR_ANCHORS) as (keyof typeof SENSOR_ANCHORS)[]).map(roadId => {
    const anchor = SENSOR_ANCHORS[roadId];
    const sensor = view.sensors.find(item => item.roadId === roadId);
    let state: SensorPresentation = 'hidden';
    // The Model stage shows only the network's structure, so no sensors (approved stage 01).
    if (stage !== 'model') {
      if (sensor) state = sensor.state === 'offline' ? 'offline' : sensor.state === 'waiting' ? 'recording' : 'online';
      else if (view.suggestedRoad?.roadId === roadId) state = 'recording';
    }
    return { roadId, x: anchor.x, y: anchor.y, state };
  });
}

/** Height of the "Add a sensor here" billboard. Raised above the sensor head (z 44) and clear of the road label (AUDIT D-C4). */
const CALLOUT_Z = 76;

export function presentStage(view: MovementView, stage: MovementStage, options: PresentationOptions): StagePresentation {
  const selected = options.selectedRoadId;
  const roads: SceneRoad[] = ROADS.map(geometry => {
    const style = roadStyleFor(view, stage, geometry.id, selected);
    const look = ROAD_STATUS_STYLE[style];
    const display = view.displayRoads.find(road => road.id === geometry.id);
    const volume = display && 'value' in display ? display.value : null;
    // Dots only where the engine determined a flow; their loop speed encodes that flow.
    const dots = options.animate && look.dots && volume !== null;
    return {
      id: geometry.id, d: geometry.d, style, stroke: look.color, width: look.width, opacity: look.opacity,
      dash: look.dash, dots, dotSeconds: volume !== null ? flowDuration(volume) : 0,
    };
  });

  const focusCorridor = selected ? ROAD_BY_ID[selected].corridor : null;
  const labels: SceneLabel[] = ROADS.map(geometry => {
    const display = view.displayRoads.find(road => road.id === geometry.id);
    const shown = stage !== 'inspect' || geometry.corridor === focusCorridor;
    return {
      key: geometry.id, x: geometry.mid.x, y: geometry.mid.y, z: 22,
      text: stage === 'model' ? geometry.id : `${geometry.id} · ${display?.label ?? '?'}`,
      tone: presentationTone(display?.presentation ?? 'neutral'),
      visible: options.revealed && shown && geometry.id !== selected,
      callout: false,
    };
  });
  const suggested = view.suggestedRoad?.roadId;
  if (stage === 'discover' && suggested && Object.hasOwn(SENSOR_ANCHORS, suggested)) {
    const anchor = SENSOR_ANCHORS[suggested as keyof typeof SENSOR_ANCHORS];
    labels.push({ key: 'callout', x: anchor.x, y: anchor.y, z: CALLOUT_Z, text: 'Add a sensor here', tone: 'ink', visible: true, callout: true });
  }

  const related = selected ? [ROAD_BY_ID[selected].from, ROAD_BY_ID[selected].to] as string[] : [];
  const junctions: SceneJunction[] = JUNCTIONS.map(junction => {
    const hot = related.includes(junction.id);
    return {
      id: junction.id, x: junction.x, y: junction.y, related: hot,
      height: options.revealed ? (hot && stage === 'inspect' ? 40 : 26) : 2,
    };
  });

  const focus = selected && stage === 'inspect' ? ROAD_BY_ID[selected].mid : null;
  const lines = stage === 'model' ? modelLines(view)
    : stage === 'solve' ? solveLines(view)
      : stage === 'inspect' ? inspectLines(view, selected ?? DEFAULT_INSPECT_ROAD)
        : discoverLines(view);
  const nullity = view.result.nullity ?? 0;
  const tag = stage === 'model' ? plural(view.evidence.unknownCount, 'unknown')
    : stage === 'solve' ? algebraicWord(view).tag
      : stage === 'inspect' ? `road ${selected ?? DEFAULT_INSPECT_ROAD}`
        : nullity > 0 ? plural(nullity, 'free variable') : algebraicWord(view).tag;

  return {
    roads, labels, junctions, sensors: sceneSensors(view, stage),
    card: selected ? inspectCard(view, stage, selected) : null,
    lines, tag,
    pan: focus ? { x: NETWORK_VIEWBOX.width / 2 - focus.x, y: NETWORK_VIEWBOX.height / 2 - focus.y } : { x: 0, y: 0 },
  };
}
