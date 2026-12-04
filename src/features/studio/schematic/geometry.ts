import type { JunctionId, Road, RoadId } from '../../../core/index';
import { SCHEMATIC_SIZE, type SchematicPoint } from '../model/document';

/** Separation between parallel roads joining the same two junctions, in viewBox units. */
const PARALLEL_GAP = 40;
const LABEL_OFFSET = 24;

export interface RoadShape {
  id: RoadId;
  /** SVG path from source to target: a straight line, or a gentle curve when roads are parallel. */
  d: string;
  mid: SchematicPoint;
  /** Direction of travel at the midpoint, in degrees. */
  angle: number;
  /** Position for the sensor glyph, clear of the midpoint arrow and the junction names. */
  sensorAt: SchematicPoint;
  labelAt: SchematicPoint;
}

const pairKey = (a: JunctionId, b: JunctionId) => (a < b ? `${a}|${b}` : `${b}|${a}`);

function quadraticPoint(p0: SchematicPoint, c: SchematicPoint, p1: SchematicPoint, t: number): SchematicPoint {
  const u = 1 - t;
  return { x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x, y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y };
}

/**
 * Lays out every road with both endpoints placed. Roads sharing a junction pair (in either
 * direction) are bowed apart symmetrically around the straight segment so each stays visible.
 * The normal is taken from the pair's canonical order, so opposite directions bow to opposite sides.
 */
export function layoutRoads(roads: readonly Road[], positions: Readonly<Record<JunctionId, SchematicPoint>>) {
  const groups = new Map<string, Road[]>();
  for (const road of roads) {
    const key = pairKey(road.sourceId, road.targetId);
    groups.set(key, [...groups.get(key) ?? [], road]);
  }
  const shapes: RoadShape[] = [];
  for (const group of groups.values()) {
    group.forEach((road, index) => {
      const p0 = positions[road.sourceId];
      const p1 = positions[road.targetId];
      if (!p0 || !p1) return;
      const [first, second] = road.sourceId < road.targetId ? [p0, p1] : [p1, p0];
      const length = Math.hypot(second.x - first.x, second.y - first.y) || 1;
      // Unit normal to the canonical direction; pick the one pointing up-screen for single roads.
      let normal = { x: -(second.y - first.y) / length, y: (second.x - first.x) / length };
      if (normal.y > 0 || (normal.y === 0 && normal.x > 0)) normal = { x: -normal.x, y: -normal.y };
      const offset = (index - (group.length - 1) / 2) * PARALLEL_GAP;
      const straightMid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
      // A quadratic curve passes through mid + offset·n when its control sits at mid + 2·offset·n.
      const control = { x: straightMid.x + 2 * offset * normal.x, y: straightMid.y + 2 * offset * normal.y };
      const mid = quadraticPoint(p0, control, p1, .5);
      const d = offset === 0
        ? `M${p0.x} ${p0.y}L${p1.x} ${p1.y}`
        : `M${p0.x} ${p0.y}Q${control.x} ${control.y} ${p1.x} ${p1.y}`;
      // Labels sit on the outer side of a bowed road, or above a single one.
      const side = offset === 0 ? 1 : Math.sign(offset);
      shapes.push({
        id: road.id, d, mid,
        angle: (Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180) / Math.PI,
        sensorAt: quadraticPoint(p0, control, p1, .36),
        labelAt: { x: mid.x + side * normal.x * LABEL_OFFSET, y: mid.y + side * normal.y * LABEL_OFFSET },
      });
    });
  }
  return shapes;
}

/**
 * Direction pointing away from a junction's roads, where boundary inflow/outflow arrows can sit
 * without crossing the network. Defaults to the left edge for isolated junctions.
 */
export function outwardDirection(id: JunctionId, roads: readonly Road[], positions: Readonly<Record<JunctionId, SchematicPoint>>) {
  const here = positions[id];
  let x = 0;
  let y = 0;
  for (const road of roads) {
    const other = road.sourceId === id ? road.targetId : road.targetId === id ? road.sourceId : null;
    const there = other ? positions[other] : undefined;
    if (!here || !there) continue;
    const length = Math.hypot(there.x - here.x, there.y - here.y) || 1;
    x -= (there.x - here.x) / length;
    y -= (there.y - here.y) / length;
  }
  const length = Math.hypot(x, y);
  return length < 1e-6 ? { x: -1, y: 0 } : { x: x / length, y: y / length };
}

export function clampToCanvas({ x, y }: SchematicPoint, margin = 20): SchematicPoint {
  return {
    x: Math.round(Math.min(SCHEMATIC_SIZE.width - margin, Math.max(margin, x))),
    y: Math.round(Math.min(SCHEMATIC_SIZE.height - margin, Math.max(margin, y))),
  };
}
