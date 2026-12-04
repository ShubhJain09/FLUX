// Layout of the approved three-corridor illustration (FLUX Landing.dc.html, ROADS / NODES / SENS / CTRL).
// Pure geometry only: no flows, counts or statuses. Those always come from the engine view models.
// Road and junction ids match fixtures/landing-page.json ('landing-three-corridors').

export type CorridorKey = 'n' | 'c' | 's';

export interface RoadGeometry {
  id: 'n1' | 'n2' | 'c1' | 'c2' | 's1' | 's2';
  corridor: CorridorKey;
  segment: 1 | 2;
  /** SVG path in the 800 × 420 network space. */
  d: string;
  /** Value label anchor (2D diagrams). */
  label: { x: number; y: number };
  /** Road midpoint, used for billboards, inspect cards and "Look at" targets. */
  mid: { x: number; y: number };
  from: 'A' | 'N' | 'C' | 'S';
  to: 'N' | 'C' | 'S' | 'B';
  /** Cubic Bézier control points, for hit-testing and dot sampling. */
  control: readonly [readonly [number, number], readonly [number, number], readonly [number, number], readonly [number, number]];
}

export const NETWORK_VIEWBOX = { width: 800, height: 420 } as const;

export const ROADS: readonly RoadGeometry[] = [
  { id: 'n1', corridor: 'n', segment: 1, d: 'M90 210 C220 210 270 80 400 80', label: { x: 205, y: 118 }, mid: { x: 245, y: 145 }, from: 'A', to: 'N', control: [[90, 210], [220, 210], [270, 80], [400, 80]] },
  { id: 'n2', corridor: 'n', segment: 2, d: 'M400 80 C530 80 580 210 710 210', label: { x: 595, y: 118 }, mid: { x: 555, y: 145 }, from: 'N', to: 'B', control: [[400, 80], [530, 80], [580, 210], [710, 210]] },
  { id: 'c1', corridor: 'c', segment: 1, d: 'M90 210 L400 210', label: { x: 322, y: 196 }, mid: { x: 245, y: 210 }, from: 'A', to: 'C', control: [[90, 210], [90, 210], [400, 210], [400, 210]] },
  { id: 'c2', corridor: 'c', segment: 2, d: 'M400 210 L710 210', label: { x: 478, y: 196 }, mid: { x: 555, y: 210 }, from: 'C', to: 'B', control: [[400, 210], [400, 210], [710, 210], [710, 210]] },
  { id: 's1', corridor: 's', segment: 1, d: 'M90 210 C220 210 270 340 400 340', label: { x: 205, y: 316 }, mid: { x: 245, y: 275 }, from: 'A', to: 'S', control: [[90, 210], [220, 210], [270, 340], [400, 340]] },
  { id: 's2', corridor: 's', segment: 2, d: 'M400 340 C530 340 580 210 710 210', label: { x: 595, y: 316 }, mid: { x: 555, y: 275 }, from: 'S', to: 'B', control: [[400, 340], [530, 340], [580, 210], [710, 210]] },
];

export const ROAD_BY_ID = Object.fromEntries(ROADS.map(road => [road.id, road])) as Record<RoadGeometry['id'], RoadGeometry>;

export const JUNCTIONS = [
  { id: 'A', x: 90, y: 210 }, { id: 'N', x: 400, y: 80 }, { id: 'C', x: 400, y: 210 }, { id: 'S', x: 400, y: 340 }, { id: 'B', x: 710, y: 210 },
] as const;

/** Sensor positions on the first segment of each corridor. */
export const SENSOR_ANCHORS: Record<'n1' | 'c1' | 's1', { x: number; y: number }> = {
  n1: { x: 245, y: 145 }, c1: { x: 245, y: 210 }, s1: { x: 245, y: 275 },
};

/** Entry and exit stubs outside the junction graph. */
export const BOUNDARY_STUBS = 'M10 210 L90 210 M710 210 L790 210';

export const CORRIDOR_NAMES: Record<CorridorKey, string> = { n: 'North', c: 'Central', s: 'South' };

/** Vehicle-dot loop duration: speed encodes relative volume, never vehicle speed (MOTION_SPEC §1). */
export function flowDuration(volume: number): number {
  return (1.8 * 300) / Math.max(60, volume);
}

/** Point on a road's cubic Bézier at t ∈ [0, 1]. */
export function pointOnRoad(road: RoadGeometry, t: number): { x: number; y: number } {
  const [a, b, c, d] = road.control;
  const u = 1 - t;
  return {
    x: u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
    y: u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1],
  };
}
