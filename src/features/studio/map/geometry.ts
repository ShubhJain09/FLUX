import type { LngLat } from '../model/document';

/**
 * Small planar helpers for drawing on the map. Distances use a local equirectangular projection,
 * which is accurate to well under 1% across a city-scale network and keeps this module dependency-free.
 */
export type Position = [number, number];

const METERS_PER_DEGREE = 111_320;

function metersScale(latitude: number) {
  return { x: METERS_PER_DEGREE * Math.cos((latitude * Math.PI) / 180), y: METERS_PER_DEGREE };
}

function segmentMeters(a: LngLat, b: LngLat) {
  const scale = metersScale((a[1] + b[1]) / 2);
  return Math.hypot((b[0] - a[0]) * scale.x, (b[1] - a[1]) * scale.y);
}

/** Cumulative distance in metres at each vertex; the last entry is the path length. */
export function cumulativeMeters(path: readonly LngLat[]) {
  const distances = [0];
  for (let index = 1; index < path.length; index += 1) {
    distances.push(distances[index - 1] + segmentMeters(path[index - 1], path[index]));
  }
  return distances;
}

export interface PathPoint {
  position: Position;
  /** Heading in degrees, counter-clockwise from east, in ground metres (what deck.gl's getAngle expects). */
  angle: number;
}

function locate(path: readonly LngLat[], distances: number[], target: number): PathPoint {
  const total = distances.at(-1) ?? 0;
  const clamped = Math.min(Math.max(target, 0), total);
  let index = 1;
  while (index < path.length - 1 && distances[index] < clamped) index += 1;
  const a = path[index - 1];
  const b = path[index];
  const span = distances[index] - distances[index - 1];
  const t = span > 0 ? (clamped - distances[index - 1]) / span : 0;
  const scale = metersScale((a[1] + b[1]) / 2);
  const angle = (Math.atan2((b[1] - a[1]) * scale.y, (b[0] - a[0]) * scale.x) * 180) / Math.PI;
  return { position: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], angle };
}

/** Point at a fraction (0..1) of the way along a path. */
export function pointAlong(path: readonly LngLat[], fraction: number): PathPoint {
  const distances = cumulativeMeters(path);
  return locate(path, distances, fraction * (distances.at(-1) ?? 0));
}

/** Evenly spaced points along a path, skipping the ends so markers don't sit on junction rings. */
export function pointsEvery(path: readonly LngLat[], spacing: number, margin: number): PathPoint[] {
  const distances = cumulativeMeters(path);
  const total = distances.at(-1) ?? 0;
  const usable = total - 2 * margin;
  if (usable <= 0) return total > 0 ? [locate(path, distances, total / 2)] : [];
  const count = Math.max(1, Math.floor(usable / spacing));
  const step = usable / count;
  return Array.from({ length: count }, (_, index) => locate(path, distances, margin + step * (index + 0.5)));
}

/** Sub-path between two distances, keeping interior vertices so dashes follow street curves. */
function slice(path: readonly LngLat[], distances: number[], from: number, to: number): Position[] {
  const points: Position[] = [locate(path, distances, from).position];
  for (let index = 1; index < path.length - 1; index += 1) {
    if (distances[index] > from && distances[index] < to) points.push([path[index][0], path[index][1]]);
  }
  points.push(locate(path, distances, to).position);
  return points;
}

/**
 * Splits a path into dash segments of `dash` metres every `dash + gap` metres, starting `phase`
 * metres along. Used for the animated unresolved pattern: PathStyleExtension has no dash offset, so
 * the few unresolved roads are re-dashed per frame instead.
 */
export function dashSegments(path: readonly LngLat[], dash: number, gap: number, phase = 0): Position[][] {
  const distances = cumulativeMeters(path);
  const total = distances.at(-1) ?? 0;
  const period = dash + gap;
  const segments: Position[][] = [];
  for (let start = (phase % period) - period; start < total; start += period) {
    const from = Math.max(start, 0);
    const to = Math.min(start + dash, total);
    if (to - from > 0.5) segments.push(slice(path, distances, from, to));
  }
  return segments;
}

export function pathLength(path: readonly LngLat[]) {
  return cumulativeMeters(path).at(-1) ?? 0;
}

/** Local metric frame (x east, y north, metres) around an origin, for building ground geometry. */
export function localFrame(origin: LngLat) {
  const scale = metersScale(origin[1]);
  return {
    toLocal: ([lng, lat]: LngLat): Position => [(lng - origin[0]) * scale.x, (lat - origin[1]) * scale.y],
    toGeo: ([x, y]: readonly [number, number]): Position => [origin[0] + x / scale.x, origin[1] + y / scale.y],
  };
}

/** Moves a point `meters` along a heading (degrees counter-clockwise from east). */
export function offsetPoint(point: LngLat, angle: number, meters: number): Position {
  const { toGeo } = localFrame(point);
  const radians = (angle * Math.PI) / 180;
  return toGeo([Math.cos(radians) * meters, Math.sin(radians) * meters]);
}

/** Parallel path `meters` to the right of the travel direction (negative = left), mitred per vertex. */
export function offsetPath(path: readonly LngLat[], meters: number): Position[] {
  if (path.length < 2) return path.map(([lng, lat]): Position => [lng, lat]);
  const { toLocal, toGeo } = localFrame(path[0]);
  const local = path.map(toLocal);
  const normals = local.slice(1).map((point, index) => {
    const [dx, dy] = [point[0] - local[index][0], point[1] - local[index][1]];
    const length = Math.hypot(dx, dy) || 1;
    return [dy / length, -dx / length] as const;
  });
  return local.map((point, index) => {
    const before = normals[Math.max(0, index - 1)];
    const after = normals[Math.min(normals.length - 1, index)];
    const [nx, ny] = [before[0] + after[0], before[1] + after[1]];
    const length = Math.hypot(nx, ny) || 1;
    // Mitre: keep the parallel distance constant at bends, capped so sharp turns don't spike.
    const cos = Math.max(0.5, (nx / length) * after[0] + (ny / length) * after[1]);
    const reach = meters / cos;
    return toGeo([point[0] + (nx / length) * reach, point[1] + (ny / length) * reach]);
  });
}

/** Lines across a path every `spacing` metres, `halfWidth` metres either side of the centre. */
export function crossLines(path: readonly LngLat[], spacing: number, halfWidth: number): Position[][] {
  const distances = cumulativeMeters(path);
  const total = distances.at(-1) ?? 0;
  const lines: Position[][] = [];
  for (let at = spacing / 2; at < total; at += spacing) {
    const { position, angle } = locate(path, distances, at);
    lines.push([offsetPoint(position, angle - 90, halfWidth), offsetPoint(position, angle + 90, halfWidth)]);
  }
  return lines;
}

export interface GridLine { path: Position[]; fade: number }

/**
 * A square grid (pitch in metres) over a rectangle centred on `centre`, rotated so its x axis follows
 * `angle`. Each line carries a 0..1 fade so the grid dissolves towards its edges, plus corner brackets.
 */
export function orientedGrid(centre: LngLat, angle: number, halfLength: number, halfWidth: number, pitch: number, bracket: number) {
  const { toGeo } = localFrame(centre);
  const radians = (angle * Math.PI) / 180;
  const [ux, uy] = [Math.cos(radians), Math.sin(radians)];
  const at = (u: number, v: number) => toGeo([u * ux - v * uy, u * uy + v * ux]);
  const fade = (fraction: number) => 1 - Math.min(1, Math.max(0, (Math.abs(fraction) - 0.55) / 0.45)) ** 2;
  const lines: GridLine[] = [];
  for (let u = -Math.floor(halfLength / pitch) * pitch; u <= halfLength; u += pitch) {
    lines.push({ path: [at(u, -halfWidth), at(u, halfWidth)], fade: fade(u / halfLength) });
  }
  for (let v = -Math.floor(halfWidth / pitch) * pitch; v <= halfWidth; v += pitch) {
    lines.push({ path: [at(-halfLength, v), at(halfLength, v)], fade: fade(v / halfWidth) });
  }
  const brackets: Position[][] = [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([su, sv]) => [
    at(su * (halfLength - bracket), sv * halfWidth), at(su * halfLength, sv * halfWidth), at(su * halfLength, sv * (halfWidth - bracket)),
  ]);
  return { lines, brackets };
}

export interface Bounds { west: number; south: number; east: number; north: number }

export function boundsOf(points: Iterable<LngLat>): Bounds | null {
  let bounds: Bounds | null = null;
  for (const [lng, lat] of points) {
    bounds = bounds
      ? { west: Math.min(bounds.west, lng), south: Math.min(bounds.south, lat), east: Math.max(bounds.east, lng), north: Math.max(bounds.north, lat) }
      : { west: lng, south: lat, east: lng, north: lat };
  }
  return bounds;
}

export function toBoundsLike(bounds: Bounds): [[number, number], [number, number]] {
  return [[bounds.west, bounds.south], [bounds.east, bounds.north]];
}

export interface Trip {
  roadId: string;
  path: Position[];
  timestamps: number[];
}

/** Length of the shared animation loop, in seconds. Each road's own cycle repeats inside it. */
export const TRIP_LOOP_S = 240;

/**
 * Illustrative traffic dots. Each road gets `count` evenly phased dots travelling at its own speed,
 * repeated through one long shared loop so `currentTime` can simply wrap. Nothing here models
 * vehicles: density and speed only mirror the solved value.
 */
export function buildTrips(roads: readonly { id: string; path: readonly LngLat[]; count: number; speed: number }[], trailLength: number) {
  const trips: Trip[] = [];
  for (const road of roads) {
    const path = road.path.map(([lng, lat]): Position => [lng, lat]);
    const times = cumulativeMeters(road.path).map(meters => meters / road.speed);
    const cycle = (times.at(-1) ?? 0) + trailLength;
    const spacing = cycle / road.count;
    for (let start = -cycle; start < TRIP_LOOP_S; start += spacing) {
      trips.push({ roadId: road.id, path, timestamps: times.map(time => time + start) });
    }
  }
  return trips;
}

/**
 * Current head position of every trip that is on its road at `time` (seconds, same clock as the
 * TripsLayer). Used to draw a brighter point at the front of each illustrative trail.
 */
export function tripHeads(trips: readonly Trip[], time: number): { roadId: string; position: Position }[] {
  const heads: { roadId: string; position: Position }[] = [];
  for (const trip of trips) {
    const { timestamps, path } = trip;
    const first = timestamps[0];
    const last = timestamps.at(-1);
    if (first === undefined || last === undefined || time < first || time > last) continue;
    let index = 1;
    while (index < timestamps.length - 1 && (timestamps[index] ?? 0) < time) index += 1;
    const t0 = timestamps[index - 1] ?? first;
    const t1 = timestamps[index] ?? last;
    const a = path[index - 1];
    const b = path[index];
    if (!a || !b) continue;
    const f = t1 > t0 ? (time - t0) / (t1 - t0) : 0;
    heads.push({ roadId: trip.roadId, position: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] });
  }
  return heads;
}
