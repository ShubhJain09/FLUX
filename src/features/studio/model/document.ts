import type { JunctionId, RoadId, TrafficNetwork } from '../../../core/index';

/** Longitude, latitude in WGS84 degrees. */
export type LngLat = readonly [number, number];
export interface SchematicPoint { readonly x: number; readonly y: number }

/**
 * Everything the Studio edits. The network is the one canonical mathematical input; layout and
 * geometry are presentation only and never enter the solver.
 *
 * Measurements are stored as sensors (one per road, id `m:<roadId>`) so a reading can be switched
 * off without being forgotten. `road.measuredFlow` is always null in Studio documents.
 */
export interface StudioDocument {
  readonly version: 1;
  readonly title: string;
  readonly network: TrafficNetwork;
  readonly layout: {
    readonly geo: Readonly<Record<JunctionId, LngLat>>;
    readonly schematic: Readonly<Record<JunctionId, SchematicPoint>>;
  };
  /** Real street geometry from OpenStreetMap, oriented source → target. Absent for user-drawn roads. */
  readonly roadGeometry: Readonly<Record<RoadId, readonly LngLat[]>>;
  readonly roadLabels: Readonly<Record<RoadId, string>>;
  /** Where the geography came from. Traffic values are never sourced from here. */
  readonly provenance: string;
  /** Place shown in the title block, e.g. region "Bengaluru · MG Road" and name "Central Business District". */
  readonly place?: { readonly region: string; readonly name: string; readonly fictional?: boolean };
}

export const SCHEMATIC_SIZE = { width: 1000, height: 640 } as const;

export function measurementSensorId(roadId: RoadId) {
  return `m:${roadId}`;
}

export function roadMeasurement(document: StudioDocument, roadId: RoadId) {
  return document.network.sensors?.find(sensor => sensor.roadId === roadId) ?? null;
}

/** Path for drawing a road: the OSM geometry when present, otherwise a straight segment. */
export function roadPath(document: StudioDocument, roadId: RoadId): LngLat[] | null {
  const road = document.network.roads.find(({ id }) => id === roadId);
  if (!road) return null;
  const geometry = document.roadGeometry[roadId];
  if (geometry && geometry.length >= 2) return [...geometry];
  const source = document.layout.geo[road.sourceId];
  const target = document.layout.geo[road.targetId];
  return source && target ? [source, target] : null;
}

export function junctionName(document: StudioDocument, id: JunctionId) {
  return document.network.junctions.find(junction => junction.id === id)?.name ?? id;
}

export function roadLabel(document: StudioDocument, id: RoadId) {
  return document.roadLabels[id] ?? id;
}

/**
 * True when every junction has a real map position. Fictional demonstration networks have none,
 * so they are shown only in the schematic view and never drawn over real streets.
 */
export function hasGeography(document: StudioDocument) {
  return document.network.junctions.every(({ id }) => Boolean(document.layout.geo[id]));
}
