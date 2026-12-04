// Pure mapping from the engine's lens view (buildLensView) to what the Lens shows.
// No analytical literals: values, statuses, relations and junction totals all come from the solver result.
import type { buildLensView } from '../model/views';
import { CORRIDOR_NAMES, ROAD_BY_ID, ROADS, SENSOR_ANCHORS } from '../networkGeometry';
import { ROAD_STATUS_STYLE } from '../../../components/network-svg/statusStyles';
import { isJunctionLock, type JunctionKey, type LensLock, type RoadKey } from './lensGeometry';

export type LensView = ReturnType<typeof buildLensView>;
type EngineRoad = LensView['roads'][number];

export type ReadoutTone = 'ink' | 'green' | 'amber' | 'coral';

export interface LensReadout {
  kicker: string;
  value: string;
  detail: string;
  tone: ReadoutTone;
}

export const IDLE_READOUT: LensReadout = { kicker: 'THE LENS', value: 'Find a road', detail: 'Move over the city', tone: 'ink' };

function toneFor(road: EngineRoad): ReadoutTone {
  if (road.presentation === 'unresolved') return 'amber';
  if (road.presentation === 'conflict') return 'coral';
  return 'green';
}

function engineRoad(view: LensView, id: RoadKey): EngineRoad | undefined {
  return view.roads.find(road => road.id === id);
}

/**
 * "Shares {sum} veh/h with the {corridor}": the first engine invariant sum that ties this unresolved road
 * to roads on other corridors. Returns null when the solver reports no such relation.
 */
export function sharedRelation(view: LensView, id: RoadKey): { sum: number; partners: string[] } | null {
  const corridor = ROAD_BY_ID[id].corridor;
  for (const relation of view.result.invariantSums) {
    if (!relation.roadIds.includes(id)) continue;
    const partners = [...new Set(relation.roadIds.flatMap(other => {
      const geometry = ROAD_BY_ID[other as RoadKey] as (typeof ROAD_BY_ID)[RoadKey] | undefined;
      return geometry && geometry.corridor !== corridor ? [CORRIDOR_NAMES[geometry.corridor].toLowerCase()] : [];
    }))];
    if (partners.length > 0) return { sum: relation.sum, partners };
  }
  return null;
}

/** Junction throughput from the lens view (which already uses the known outgoing total for boundary junctions). */
export function junctionThroughput(view: LensView, id: JunctionKey): number | null {
  return view.junctions.find(junction => junction.id === id)?.throughput ?? null;
}

function roadReadout(view: LensView, id: RoadKey): LensReadout {
  const geometry = ROAD_BY_ID[id];
  const kicker = `${CORRIDOR_NAMES[geometry.corridor].toUpperCase()} CORRIDOR · ${id}`;
  const road = engineRoad(view, id);
  if (!road) return { kicker, value: '? veh/h', detail: 'Not part of this network', tone: 'amber' };
  const value = `${road.label} veh/h`;
  if (road.status === 'unresolved') {
    const relation = sharedRelation(view, id);
    const detail = relation
      ? `Shares ${relation.sum} veh/h with the ${relation.partners.join(' and ')}`
      : 'Cannot be determined from these sensors';
    return { kicker, value, detail, tone: toneFor(road) };
  }
  const detail = road.status === 'measured' ? 'Measured by a sensor' : 'Worked out, never measured';
  return { kicker, value, detail, tone: toneFor(road) };
}

function junctionReadout(view: LensView, id: JunctionKey): LensReadout {
  const throughput = junctionThroughput(view, id);
  return {
    kicker: `JUNCTION ${id}`,
    value: 'In = out',
    detail: throughput === null ? 'Balanced, but the amount is unknown' : `${throughput} enters · ${throughput} leaves`,
    tone: 'ink',
  };
}

export function lensReadout(view: LensView, lock: LensLock | null): LensReadout {
  if (lock === null) return IDLE_READOUT;
  return isJunctionLock(lock) ? junctionReadout(view, lock.slice(1) as JunctionKey) : roadReadout(view, lock);
}

/** Accessible sentence used for the SVG label and the polite live region. */
export function readoutSentence(readout: LensReadout): string {
  return readout !== IDLE_READOUT
    ? `${readout.kicker}: ${readout.value}. ${readout.detail}`
    : 'The lens is not over a road.';
}

export function lensCounter(view: LensView) {
  const counts = view.observability.counts ?? { determined: 0, total: ROADS.length };
  // Amber whenever any road is algebraically undetermined (DECISIONS D3.1).
  return { ...counts, tone: counts.determined === counts.total ? 'ink' as const : 'amber' as const };
}

const STATUS_STROKE: Record<EngineRoad['presentation'], string> = Object.fromEntries(
  Object.entries(ROAD_STATUS_STYLE).map(([status, style]) => [status, style.color]),
) as Record<EngineRoad['presentation'], string>;

/** Lens road styling: shared status colours, Lens-specific widths (5, 7 when locked) and dash `10 10`. */
export function lensRoads(view: LensView, lock: LensLock | null) {
  return ROADS.map(geometry => {
    const road = engineRoad(view, geometry.id);
    const presentation = road?.presentation ?? 'unresolved';
    const unresolved = presentation === 'unresolved';
    const locked = lock === geometry.id;
    const statusColor = STATUS_STROKE[presentation];
    return {
      id: geometry.id,
      d: geometry.d,
      stroke: locked && !unresolved ? 'var(--ink-1)' : statusColor,
      width: locked ? 7 : 5,
      dash: unresolved ? '10 10' : undefined,
      /** Vehicle dots only on determined roads; their loop time encodes the engine value. */
      flowVolume: road && road.value !== null && ROAD_STATUS_STYLE[presentation].dots ? road.value : null,
      label: `${geometry.id} · ${road?.label ?? '?'}`,
      labelX: geometry.label.x,
      // Prototype nudges: south labels sit 10 lower, central 4 higher, clear of the strokes.
      labelY: geometry.label.y + (geometry.corridor === 's' ? 10 : geometry.corridor === 'c' ? -4 : 0),
      labelColor: unresolved ? 'var(--amber)' : locked ? 'var(--ink-1)' : statusColor,
    };
  });
}

/** Sensors drawn on the reveal layer: 18-unit squares centred on their anchors. */
export function lensSensors(view: LensView) {
  return view.sensors.flatMap(sensor => {
    const anchor = (SENSOR_ANCHORS as Record<string, { x: number; y: number } | undefined>)[sensor.roadId];
    if (!anchor) return [];
    // The Lens only ever shows reporting or switched-off field sensors.
    const online = sensor.state === 'online';
    return [{
      id: sensor.id, x: anchor.x - 9, y: anchor.y - 9,
      fill: online ? 'var(--green)' : 'var(--bg-0)', stroke: online ? 'var(--green)' : 'var(--coral)',
    }];
  });
}
