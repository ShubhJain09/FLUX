// Pure FLUX Lens geometry (FLUX Landing.dc.html lines 747–759, 877–900, 1112–1138; MOTION_SPEC §6).
// Positions, hit-testing and motion maths only. Every traffic value comes from the engine view model.
import { JUNCTIONS, ROADS, pointOnRoad, type RoadGeometry } from '../networkGeometry';

export interface Point { x: number; y: number }

export type JunctionKey = (typeof JUNCTIONS)[number]['id'];
export type RoadKey = RoadGeometry['id'];
/** A road id, or `J` + a junction id (the prototype's lock encoding). */
export type LensLock = RoadKey | `J${JunctionKey}`;

export const STAGE = { width: 1200, height: 600 } as const;
export const STAGE_CENTER: Point = { x: STAGE.width / 2, y: STAGE.height / 2 };
/** The network (800 × 420) is drawn onto the stage with this transform. */
export const NETWORK_TRANSFORM = 'translate(100 37.5) scale(1.25)';
export const toStage = (x: number, y: number): Point => ({ x: 100 + 1.25 * x, y: 37.5 + 1.25 * y });

/** Entry and exit stubs, extended past the stage edges so the boulevard runs off-canvas (network space). */
export const LENS_BOUNDARY_STUBS = 'M-120 210 L90 210 M710 210 L930 210';

/** Lens radii for S / M / L, in stage units. Scaled by 0.8 below 700 px. */
export const LENS_RADII = [110, 150, 200] as const;
export const NARROW_RADIUS_SCALE = 0.8;
export const KEYBOARD_STEP = 30;
/** Counter-parallax of the reveal layer relative to the lens offset from centre. */
export const PARALLAX = 0.035;
const EASE_PER_FRAME = 0.16;
const FRAME_MS = 1000 / 60;
const SAMPLES_PER_ROAD = 32;

export const isJunctionLock = (lock: LensLock): lock is `J${JunctionKey}` => lock.startsWith('J');

const STAGE_JUNCTIONS = JUNCTIONS.map(junction => ({ id: junction.id, ...toStage(junction.x, junction.y) }));

/** 32 points per road along each cubic Bézier, in stage coordinates, for lock-on. */
export const ROAD_SAMPLES: readonly { id: RoadKey; points: readonly Point[] }[] = ROADS.map(road => ({
  id: road.id,
  points: Array.from({ length: SAMPLES_PER_ROAD }, (_, index) => {
    const point = pointOnRoad(road, index / (SAMPLES_PER_ROAD - 1));
    return toStage(point.x, point.y);
  }),
}));

/**
 * What the lens centre is locked on. Junctions win inside min(46, 0.35r) so they stay reachable where
 * three roads meet; otherwise the nearest road sample within max(56, 0.55r).
 */
export function lensHit(x: number, y: number, radius: number): LensLock | null {
  const junctionReach = Math.min(46, radius * 0.35);
  for (const junction of STAGE_JUNCTIONS) {
    if (Math.hypot(junction.x - x, junction.y - y) < junctionReach) return `J${junction.id}`;
  }
  let best: RoadKey | null = null;
  let bestDistance = Math.max(56, radius * 0.55);
  for (const { id, points } of ROAD_SAMPLES) {
    for (const point of points) {
      const distance = Math.hypot(point.x - x, point.y - y);
      if (distance < bestDistance) { bestDistance = distance; best = id; }
    }
  }
  return best;
}

/** Stage point for a "Look at" target: a road midpoint or a junction. */
export function lockTarget(lock: LensLock): Point {
  if (isJunctionLock(lock)) {
    const junction = STAGE_JUNCTIONS.find(entry => `J${entry.id}` === lock)!;
    return { x: junction.x, y: junction.y };
  }
  const road = ROADS.find(entry => entry.id === lock)!;
  return toStage(road.mid.x, road.mid.y);
}

export const clampToStage = ({ x, y }: Point): Point => ({
  x: Math.max(0, Math.min(STAGE.width, x)),
  y: Math.max(0, Math.min(STAGE.height, y)),
});

export function lensRadius(sizeIndex: number, narrow: boolean): number {
  return LENS_RADII[sizeIndex]! * (narrow ? NARROW_RADIUS_SCALE : 1);
}

/** Frame-rate-independent form of the prototype's 0.16-per-frame easing; reduced motion jumps. */
export function easingFactor(dtMs: number, reducedMotion: boolean): number {
  if (reducedMotion) return 1;
  return 1 - Math.pow(1 - EASE_PER_FRAME, dtMs / FRAME_MS);
}

/** Idle Lissajous drift target at `seconds` (MOTION_SPEC §6). */
export const idleDriftTarget = (seconds: number): Point => ({
  x: 600 + 330 * Math.sin(seconds * 0.42),
  y: 300 + 130 * Math.sin(seconds * 0.71 + 0.6),
});

/** The readout tag flips left near the right edge and below near the top edge. */
export const tagSide = ({ x, y }: Point) => ({ tagLeft: x > 820, tagBelow: y < 240 });

export const parallaxOffset = ({ x, y }: Point): Point => ({
  x: (STAGE_CENTER.x - x) * PARALLAX,
  y: (STAGE_CENTER.y - y) * PARALLAX,
});

/** Four ring ticks, ±10 units around the radius. */
export function ringTicks(radius: number) {
  return ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const).map(([a, b]) => ({
    x1: a * (radius - 10), y1: b * (radius - 10), x2: a * (radius + 10), y2: b * (radius + 10),
  }));
}

export const TAG = { width: 236, height: 88, textInset: 16 } as const;

/** Readout tag placement on a 45° leader from the ring, relative to the lens centre. */
export function tagLayout(radius: number, tagLeft: boolean, tagBelow: boolean) {
  const diagonal = radius * Math.SQRT1_2;
  return {
    x: tagLeft ? -diagonal - 20 : diagonal + 20,
    y: tagBelow ? diagonal + 20 : -diagonal - 20,
    leaderX: tagLeft ? 20 : -20,
    leaderY: tagBelow ? -20 : 20,
    rectX: tagLeft ? -TAG.width : 0,
    textX: tagLeft ? -TAG.width + TAG.textInset : TAG.textInset,
  };
}

export type BlockShade = 0 | 1 | 2;

/** Deterministic 21 × 11 city-block grid (DESIGN_SYSTEM §5.8). */
export const CITY_BLOCKS: readonly { x: number; y: number; width: number; height: number; shade: BlockShade }[] =
  Array.from({ length: 21 * 11 }, (_, index) => {
    const gx = Math.floor(index / 11);
    const gy = index % 11;
    const hash = (gx * 13 + gy * 7) % 5;
    return {
      x: gx * 58 - 8, y: gy * 56 - 6,
      width: 44 + (hash % 3) * 4, height: 40 + ((gx + gy) % 3) * 4,
      shade: hash === 0 ? 0 : hash === 1 ? 1 : 2,
    };
  });
