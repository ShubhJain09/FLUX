import type { RoadId } from '../../../core/index';
import type { LngLat, StudioDocument } from '../model/document';
import { roadPath } from '../model/document';
import type { LedgerFocus, StudioMode } from '../state/StudioStore';
import type { Selection, StudioDerived } from '../state/studioView';
import { selectionFocus } from '../state/focus';
import { roadLook, type LookStatus } from '../state/look';
import {
  boundsOf, crossLines, localFrame, offsetPath, offsetPoint, orientedGrid, pathLength, pointAlong, pointsEvery,
  type GridLine, type PathPoint, type Position,
} from './geometry';

/**
 * Everything the map draws, derived from the document and the single engine result. Status comes
 * only from `roadLook`, so the map can never disagree with the ledger, labels or panel. The map
 * never computes or invents traffic values.
 */
export type PickTarget =
  | { kind: 'road'; id: string }
  | { kind: 'junction'; id: string }
  | { kind: 'sensor'; id: string; roadId: string; enabled: boolean };

/** Half the drawn street surface, in metres: a typical two-lane-each-way Bengaluru arterial. */
export const ROAD_HALF_WIDTH = 6;
const SENSOR_KERB_OFFSET = 5;
const SENSOR_ALONG = 0.36;
const CHEVRON_SPACING = 58;
const STUB_METERS = 70;

export interface MapRoad {
  pick: PickTarget;
  id: string;
  path: Position[];
  status: LookStatus;
  /** Determined value; null means unknown and is never replaced by a guess. */
  value: number | null;
  lost: boolean;
  selected: boolean;
  hovered: boolean;
  /** Opacity multiplier from selection and focus (1 = full). */
  strength: number;
}

export interface MapJunction {
  pick: PickTarget;
  id: string;
  position: Position;
  role: 'source' | 'sink' | 'through';
  selected: boolean;
  pending: boolean;
  strength: number;
}

export interface MapSensor {
  pick: PickTarget;
  roadId: string;
  position: Position;
  kind: 'online' | 'offline' | 'candidate';
  strength: number;
}

export interface MapChevron extends PathPoint { status: LookStatus; strength: number }

export interface MapScene {
  roads: MapRoad[];
  chevrons: MapChevron[];
  stubs: Position[][];
  junctions: MapJunction[];
  sensors: MapSensor[];
  /** Selected road surface: footprint, cross/lane lines and bright edges. */
  surface: { status: LookStatus; footprint: Position[]; lines: Position[][]; edges: Position[][] } | null;
  /** Localized analytic grid around the selected road. */
  selectionGrid: { lines: GridLine[]; brackets: Position[][] } | null;
  /** Amber grid over the focus set (ledger filter or Discover). */
  focusGrid: { lines: GridLine[]; brackets: Position[][] } | null;
  focusActive: boolean;
}

export interface SceneInput {
  mode: StudioMode;
  selection: Selection;
  hover: RoadId | null;
  focus: LedgerFocus;
  pendingRoadSource: string | null;
}

const FOCUS_GROUP: Record<NonNullable<LedgerFocus>, LookStatus[]> = {
  measured: ['measured'],
  inferred: ['inferred', 'forced'],
  unresolved: ['unresolved'],
};

const toPosition = ([lng, lat]: LngLat): Position => [lng, lat];

/** Roads the focus set covers: the ledger filter, or every unresolved road in Discover. */
function focusRoadIds(document: StudioDocument, derived: StudioDerived, input: SceneInput): Set<string> | null {
  const statuses = input.focus ? FOCUS_GROUP[input.focus] : input.mode === 'discover' ? FOCUS_GROUP.unresolved : null;
  if (!statuses) return null;
  return new Set(document.network.roads
    .filter(road => statuses.includes(roadLook(derived, input.mode, road.id).status))
    .map(road => road.id));
}

function gridAround(points: LngLat[], margin: number) {
  const bounds = boundsOf(points);
  if (!bounds) return null;
  const centre: LngLat = [(bounds.west + bounds.east) / 2, (bounds.south + bounds.north) / 2];
  const { toLocal } = localFrame(centre);
  const [east, north] = toLocal([bounds.east, bounds.north]);
  return orientedGrid(centre, 0, east + margin, north + margin, 12, 26);
}

export function buildMapScene(document: StudioDocument, derived: StudioDerived, input: SceneInput): MapScene {
  const { mode, selection, hover, pendingRoadSource } = input;
  const related = selectionFocus(document, derived, selection);
  const focusSet = focusRoadIds(document, derived, input);
  const strengthOf = (roadId: string) => {
    if (focusSet) return focusSet.has(roadId) || related.selected === roadId ? 1 : 0.22;
    if (!selection) return 1;
    return related.selected === roadId || related.related.has(roadId) ? 1 : 0.55;
  };

  const roads: MapRoad[] = [];
  const chevrons: MapChevron[] = [];
  const stubs: Position[][] = [];
  const sensors: MapSensor[] = [];
  const paths = new Map<string, LngLat[]>();
  const junctionById = new Map(document.network.junctions.map(junction => [junction.id, junction]));

  for (const network of document.network.roads) {
    const path = roadPath(document, network.id);
    if (!path || path.length < 2) continue;
    paths.set(network.id, path);
    const look = roadLook(derived, mode, network.id);
    const strength = strengthOf(network.id);
    roads.push({
      pick: { kind: 'road', id: network.id }, id: network.id, path: path.map(toPosition),
      status: look.status, value: look.value, lost: look.lost && mode === 'blackout',
      selected: related.selected === network.id, hovered: hover === network.id, strength,
    });
    for (const point of pointsEvery(path, CHEVRON_SPACING, 24)) chevrons.push({ ...point, status: look.status, strength });

    // Boundary stubs: a short lead-in before roads leaving an inflow junction and a lead-out after
    // roads entering an outflow junction, so the network's in/out edges read at a glance.
    const source = junctionById.get(network.sourceId);
    const target = junctionById.get(network.targetId);
    if (source && source.externalInflow > 0) {
      const start = pointAlong(path, 0);
      stubs.push([offsetPoint(start.position, start.angle, -STUB_METERS), start.position]);
    }
    if (target && target.externalOutflow > 0) {
      const end = pointAlong(path, 1);
      stubs.push([end.position, offsetPoint(end.position, end.angle, STUB_METERS)]);
    }
  }

  // Sensors sit 5 m beyond the kerb on the right-hand normal, about a third of the way along.
  const sensorPosition = (roadId: string) => {
    const path = paths.get(roadId);
    if (!path) return null;
    const { position, angle } = pointAlong(path, SENSOR_ALONG);
    return offsetPoint(position, angle - 90, ROAD_HALF_WIDTH + SENSOR_KERB_OFFSET);
  };
  const sensorRoads = new Set<string>();
  for (const sensor of derived.sensors) {
    const position = sensorPosition(sensor.roadId);
    if (!position) continue;
    sensorRoads.add(sensor.roadId);
    sensors.push({
      pick: { kind: 'sensor', id: sensor.id, roadId: sensor.roadId, enabled: sensor.enabled },
      roadId: sensor.roadId, position, strength: strengthOf(sensor.roadId),
      kind: sensor.state === 'online' || sensor.state === 'synthetic' ? 'online' : 'offline',
    });
  }
  // Discover candidates mark where to measure next; they carry no value.
  if (mode === 'discover') {
    for (const group of derived.discover.groups) {
      const roadId = group.roadIds[0];
      const position = roadId && !sensorRoads.has(roadId) ? sensorPosition(roadId) : null;
      if (roadId && position) {
        sensors.push({ pick: { kind: 'road', id: roadId }, roadId, position, kind: 'candidate', strength: 1 });
      }
    }
  }

  const selectedJunction = selection?.kind === 'junction' ? selection.id : null;
  const junctions: MapJunction[] = document.network.junctions.flatMap(junction => {
    const geo = document.layout.geo[junction.id];
    if (!geo) return [];
    const touches = document.network.roads.some(road =>
      (road.sourceId === junction.id || road.targetId === junction.id) && strengthOf(road.id) === 1);
    return [{
      pick: { kind: 'junction' as const, id: junction.id }, id: junction.id, position: toPosition(geo),
      role: junction.externalInflow > 0 ? 'source' as const : junction.externalOutflow > 0 ? 'sink' as const : 'through' as const,
      selected: selectedJunction === junction.id, pending: pendingRoadSource === junction.id,
      strength: touches ? 1 : 0.4,
    }];
  });

  let surface: MapScene['surface'] = null;
  let selectionGrid: MapScene['selectionGrid'] = null;
  const selectedPath = related.selected ? paths.get(related.selected) : undefined;
  if (related.selected && selectedPath) {
    const status = roadLook(derived, mode, related.selected).status;
    const left = offsetPath(selectedPath, -ROAD_HALF_WIDTH);
    const right = offsetPath(selectedPath, ROAD_HALF_WIDTH);
    surface = {
      status,
      footprint: [...right, ...left.reverse()],
      lines: [
        ...crossLines(selectedPath, 7, ROAD_HALF_WIDTH),
        offsetPath(selectedPath, -ROAD_HALF_WIDTH / 3), offsetPath(selectedPath, ROAD_HALF_WIDTH / 3),
      ],
      edges: [offsetPath(selectedPath, -ROAD_HALF_WIDTH), offsetPath(selectedPath, ROAD_HALF_WIDTH)],
    };
    // Road-aligned rectangle: road length + 150 m by 190 m, oriented along the chord.
    const start = selectedPath[0];
    const end = selectedPath[selectedPath.length - 1];
    const { toLocal } = localFrame(start);
    const [dx, dy] = toLocal(end);
    const middle = pointAlong(selectedPath, 0.5).position;
    selectionGrid = orientedGrid(middle, (Math.atan2(dy, dx) * 180) / Math.PI, (pathLength(selectedPath) + 150) / 2, 95, 12, 26);
  }

  const focusPoints = focusSet ? [...focusSet].flatMap(id => paths.get(id) ?? []) : [];
  const focusGrid = focusPoints.length ? gridAround(focusPoints, 60) : null;

  return {
    roads, chevrons, stubs, junctions, sensors, surface, selectionGrid, focusGrid,
    focusActive: focusSet !== null,
  };
}

/** All drawn coordinates, for fitting the camera to the network. */
export function networkBounds(document: StudioDocument) {
  const points: LngLat[] = [...Object.values(document.layout.geo)];
  for (const road of document.network.roads) points.push(...(roadPath(document, road.id) ?? []));
  return boundsOf(points);
}

export function selectionPath(document: StudioDocument, selection: Selection): LngLat[] | null {
  if (!selection) return null;
  if (selection.kind === 'junction') {
    const geo = document.layout.geo[selection.id];
    return geo ? [geo] : null;
  }
  return roadPath(document, selection.id) ?? null;
}
