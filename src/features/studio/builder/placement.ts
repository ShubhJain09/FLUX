import type { JunctionId, Road } from '../../../core/index';
import { SCHEMATIC_SIZE, type SchematicPoint } from '../model/document';

const GRID = 40;
const NODE_CLEARANCE = 130;
const ROAD_CLEARANCE = 60;
const MARGIN = 80;

const distance = (a: SchematicPoint, b: SchematicPoint) => Math.hypot(a.x - b.x, a.y - b.y);

function distanceToSegment(point: SchematicPoint, a: SchematicPoint, b: SchematicPoint) {
  const length = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const t = length === 0 ? 0
    : Math.max(0, Math.min(1, ((point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y)) / length));
  return distance(point, { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
}

/**
 * A schematic position for a junction added without a pointer: the grid point nearest the centre
 * that keeps clear of every junction and road. Falls back to the centre when nothing is free.
 */
export function freeSchematicPoint(
  positions: Readonly<Record<JunctionId, SchematicPoint>>, roads: readonly Road[],
): SchematicPoint {
  const centre = { x: SCHEMATIC_SIZE.width / 2, y: SCHEMATIC_SIZE.height / 2 };
  const nodes = Object.values(positions);
  const segments = roads.flatMap(road => {
    const a = positions[road.sourceId];
    const b = positions[road.targetId];
    return a && b ? [[a, b] as const] : [];
  });
  const points: SchematicPoint[] = [];
  for (let y = MARGIN; y <= SCHEMATIC_SIZE.height - MARGIN; y += GRID) {
    for (let x = MARGIN; x <= SCHEMATIC_SIZE.width - MARGIN; x += GRID) points.push({ x, y });
  }
  points.sort((a, b) => distance(a, centre) - distance(b, centre));
  return points.find(point => nodes.every(node => distance(point, node) >= NODE_CLEARANCE)
    && segments.every(([a, b]) => distanceToSegment(point, a, b) >= ROAD_CLEARANCE)) ?? centre;
}
