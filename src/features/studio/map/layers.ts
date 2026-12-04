import type { Layer } from '@deck.gl/core';
import { PathStyleExtension, type PathStyleExtensionProps } from '@deck.gl/extensions';
import { ColumnLayer, IconLayer, PathLayer, PolygonLayer, ScatterplotLayer } from '@deck.gl/layers';
import { TripsLayer } from '@deck.gl/geo-layers';
import type { LookStatus } from '../state/look';
import { dashSegments, tripHeads, type GridLine, type Trip, type Position } from './geometry';
import { BUILDINGS_LAYER_ID } from './mapStyle';
import type { MapChevron, MapJunction, MapRoad, MapScene, MapSensor } from './scene';

type RGB = [number, number, number];
type RGBA = [number, number, number, number];

// FLUX tokens (handoff §2) as deck.gl colours.
const GREEN: RGB = [134, 255, 154];
const AMBER: RGB = [255, 200, 87];
const CORAL: RGB = [255, 122, 100];
const INK: RGB = [244, 240, 235];
const INK_3: RGB = [140, 135, 127];
const BG: RGB = [11, 11, 13];

const mix = (a: RGB, b: RGB, t: number): RGB => [
  Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t),
];
const rgba = (rgb: RGB, alpha: number): RGBA => [rgb[0], rgb[1], rgb[2], Math.round(Math.max(0, Math.min(1, alpha)) * 255)];

const STATUS_COLOR: Record<LookStatus, RGB> = {
  measured: GREEN, inferred: GREEN, forced: GREEN, unresolved: AMBER,
  conflict: CORAL, infeasible: CORAL, unsolved: INK_3,
};

/** Metres. The core reads as a lane-wide band at z15; the halo makes it glow against asphalt. */
const CORE_WIDTH = 8;
const HALO_WIDTH = 15;
const UNSOLVED_WIDTH = 3;
const LONG_DASH: [number, number] = [14, 8];
const SHORT_DASH = { dash: 5.5, gap: 5.5 };
/** Unresolved dashes crawl along the road at 7 m/s (handoff §2). */
export const DASH_SPEED_MPS = 7;

/**
 * Depth ordering (investigated for Phase 04B).
 *
 * Depth-testing the ribbons against MapLibre's extrusions fragmented them: deck.gl's interleaved
 * depth range only approximately matches MapLibre's, and OSM footprints that overhang the carriageway
 * clip the ribbon in uneven bites. Painter's order is exact for ground-level geometry, so instead:
 *   1. every ground-level analytic layer is inserted with `beforeId` = the building layer, without
 *      depth testing. Buildings draw afterwards and correctly cover any street they stand in front of
 *      (nothing on the ground can be in front of a wall that the camera ray reaches first);
 *   2. a faint "x-ray" copy of each road (alpha 0.18, brighter for selected/hovered roads) draws above
 *      the buildings, so occluded stretches stay traceable without competing with the massing;
 *   3. truly 3D marks (sensor posts and heads) draw above the buildings with normal depth testing.
 */
const GROUND = { beforeId: BUILDINGS_LAYER_ID, parameters: { depthCompare: 'always', depthWriteEnabled: false } } as const;
const ON_TOP = { parameters: { depthCompare: 'always', depthWriteEnabled: false } } as const;

const dashed = new PathStyleExtension({ dash: true, dashMode: 'path' });

function svgIcon(svg: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
const CHEVRON_ICON = {
  url: svgIcon('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><path d="M9 6 L21 16 L9 26" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>'),
  id: 'chevron', width: 32, height: 32, mask: true,
};

const isDashedLong = (status: LookStatus) => status === 'inferred' || status === 'forced' || status === 'infeasible';
const isSolid = (status: LookStatus) => status === 'measured' || status === 'conflict';

function gridLayers(id: string, grid: { lines: GridLine[]; brackets: Position[][] } | null, color: RGB, alpha: number): Layer[] {
  if (!grid) return [];
  return [
    new PathLayer<GridLine>({
      id: `${id}-lines`, data: grid.lines, ...GROUND,
      getPath: line => line.path, getColor: line => rgba(color, alpha * line.fade),
      getWidth: 1, widthUnits: 'pixels',
    }),
    new PathLayer<Position[]>({
      id: `${id}-brackets`, data: grid.brackets, ...GROUND,
      getPath: path => path, getColor: rgba(color, 0.9), getWidth: 1.6, widthUnits: 'pixels', jointRounded: false,
    }),
  ];
}

function surfaceLayers(scene: MapScene): Layer[] {
  const { surface } = scene;
  if (!surface) return [];
  const color = STATUS_COLOR[surface.status];
  return [
    new PolygonLayer<{ polygon: Position[] }>({
      id: 'selected-surface', data: [{ polygon: surface.footprint }], ...GROUND,
      getPolygon: item => item.polygon, getFillColor: rgba(color, 0.14), stroked: false,
    }),
    new PathLayer<Position[]>({
      id: 'selected-surface-lines', data: surface.lines, ...GROUND,
      getPath: path => path, getColor: rgba(color, 0.42), getWidth: 1, widthUnits: 'pixels',
    }),
    new PathLayer<Position[]>({
      id: 'selected-surface-edges', data: surface.edges, ...GROUND,
      getPath: path => path, getColor: rgba(INK, 0.9), getWidth: 1.6, widthUnits: 'pixels',
    }),
  ];
}

function roadLayers(scene: MapScene): Layer[] {
  const roads = scene.roads;
  const analytic = roads.filter(road => road.status !== 'unsolved');
  const unsolved = roads.filter(road => road.status === 'unsolved');
  return [
    new PathLayer<Position[], PathStyleExtensionProps<Position[]>>({
      id: 'boundary-stubs', data: scene.stubs, ...GROUND,
      getPath: path => path, getColor: rgba(INK, 0.55), getWidth: 2, widthUnits: 'meters', widthMinPixels: 1.5,
      getDashArray: [6, 5], dashUnits: 'meters', extensions: [dashed],
    }),
    // Dark casing: a soft shadow band that lifts each ribbon off the asphalt and the street labels.
    new PathLayer<MapRoad>({
      id: 'road-casing', data: roads, ...GROUND,
      getPath: road => road.path, getColor: road => rgba(BG, 0.72 * road.strength),
      getWidth: road => road.status === 'unsolved' ? UNSOLVED_WIDTH + 5 : HALO_WIDTH + 7,
      widthUnits: 'meters', widthMinPixels: 4, capRounded: true, jointRounded: true,
    }),
    // Blackout: roads lost since every sensor was on get a coral outline beneath their ribbon.
    new PathLayer<MapRoad>({
      id: 'road-lost', data: roads.filter(road => road.lost), ...GROUND,
      getPath: road => road.path, getColor: road => rgba(CORAL, 0.85 * road.strength),
      getWidth: HALO_WIDTH + 4, widthUnits: 'meters', widthMinPixels: 9, capRounded: true, jointRounded: true,
    }),
    new PathLayer<MapRoad>({
      id: 'road-halo', data: analytic, ...GROUND, pickable: true,
      getPath: road => road.path,
      getColor: road => rgba(road.selected || road.hovered ? INK : STATUS_COLOR[road.status],
        (road.selected ? 0.5 : road.hovered ? 0.36 : 0.22) * road.strength),
      getWidth: road => road.selected || road.hovered ? HALO_WIDTH + 3 : HALO_WIDTH,
      widthUnits: 'meters', widthMinPixels: 7, capRounded: true, jointRounded: true,
    }),
    new PathLayer<MapRoad>({
      id: 'road-core-solid', data: analytic.filter(road => isSolid(road.status)), ...GROUND, pickable: true,
      getPath: road => road.path, getColor: road => rgba(STATUS_COLOR[road.status], 0.95 * road.strength),
      getWidth: CORE_WIDTH, widthUnits: 'meters', widthMinPixels: 3, capRounded: true, jointRounded: true,
    }),
    // Bright hairline down the core: a crisp centre edge so solid ribbons read sharply at any pitch.
    new PathLayer<MapRoad>({
      id: 'road-core-edge', data: analytic.filter(road => isSolid(road.status)), ...GROUND,
      getPath: road => road.path, getColor: road => rgba(mix(STATUS_COLOR[road.status], INK, 0.55), 0.9 * road.strength),
      getWidth: 1.4, widthUnits: 'pixels', capRounded: true, jointRounded: true,
    }),
    new PathLayer<MapRoad, PathStyleExtensionProps<MapRoad>>({
      id: 'road-core-long-dash', data: analytic.filter(road => isDashedLong(road.status)), ...GROUND, pickable: true,
      getPath: road => road.path, getColor: road => rgba(STATUS_COLOR[road.status], 0.92 * road.strength),
      getWidth: CORE_WIDTH, widthUnits: 'meters', widthMinPixels: 3,
      getDashArray: LONG_DASH, dashUnits: 'meters', dashJustified: true, dashGapPickable: true, extensions: [dashed],
    }),
    // Unresolved roads: a faint amber bed so the road stays pickable between animated dashes.
    new PathLayer<MapRoad>({
      id: 'road-unresolved-bed', data: analytic.filter(road => road.status === 'unresolved'), ...GROUND, pickable: true,
      getPath: road => road.path, getColor: road => rgba(AMBER, 0.12 * road.strength),
      getWidth: CORE_WIDTH, widthUnits: 'meters', widthMinPixels: 3,
    }),
    new PathLayer<MapRoad>({
      id: 'road-unsolved', data: unsolved, ...GROUND, pickable: true,
      getPath: road => road.path, getColor: road => rgba(INK_3, (road.selected || road.hovered ? 0.95 : 0.55) * road.strength),
      getWidth: UNSOLVED_WIDTH, widthUnits: 'meters', widthMinPixels: 1.5, capRounded: true, jointRounded: true,
    }),
  ];
}

/** Short amber dashes for unresolved roads, re-cut per frame so they crawl along the road. */
export function buildUnresolvedDashLayer(scene: MapScene, phase: number) {
  const data = scene.roads.filter(road => road.status === 'unresolved').flatMap(road =>
    dashSegments(road.path, SHORT_DASH.dash, SHORT_DASH.gap, phase).map(path => ({ path, road })));
  return new PathLayer<{ path: Position[]; road: MapRoad }>({
    id: 'road-unresolved-dashes', data, ...GROUND,
    getPath: item => item.path, getColor: item => rgba(AMBER, 0.95 * item.road.strength),
    getWidth: CORE_WIDTH, widthUnits: 'meters', widthMinPixels: 3,
  });
}

function markLayers(scene: MapScene): Layer[] {
  return [
    new IconLayer<MapChevron>({
      id: 'road-chevrons', data: scene.chevrons.filter(chevron => chevron.status !== 'unsolved'), ...GROUND,
      getPosition: chevron => chevron.position, getIcon: () => CHEVRON_ICON, getAngle: chevron => chevron.angle,
      billboard: false, sizeUnits: 'meters', getSize: 9, sizeMinPixels: 6, sizeMaxPixels: 22,
      getColor: chevron => isSolid(chevron.status) ? rgba(BG, 0.9 * chevron.strength) : rgba(INK, 0.8 * chevron.strength),
    }),
    new ScatterplotLayer<MapJunction>({
      id: 'junctions', data: scene.junctions, ...GROUND, pickable: true,
      getPosition: junction => junction.position, radiusUnits: 'meters', getRadius: junction => junction.selected || junction.pending ? 9 : 6.5,
      radiusMinPixels: 3.5, stroked: true, filled: true, lineWidthUnits: 'pixels',
      getLineWidth: junction => junction.selected || junction.pending ? 2 : 1.25,
      getFillColor: rgba(BG, 0.9),
      getLineColor: junction => junction.pending ? rgba(AMBER, 1)
        : junction.selected ? rgba(INK, 1) : rgba(junction.role === 'through' ? INK_3 : INK, 0.85 * junction.strength),
    }),
    new ScatterplotLayer<MapSensor>({
      id: 'sensor-rings', data: scene.sensors, ...GROUND, pickable: true,
      getPosition: sensor => sensor.position, radiusUnits: 'meters', getRadius: 8, radiusMinPixels: 4,
      stroked: true, filled: true, lineWidthUnits: 'pixels', getLineWidth: 1.4,
      getFillColor: sensor => sensor.kind === 'online' ? rgba(GREEN, 0.12 * sensor.strength) : rgba(BG, 0.6 * sensor.strength),
      getLineColor: sensor => rgba(sensor.kind === 'online' ? GREEN : sensor.kind === 'offline' ? CORAL : INK, 0.9 * sensor.strength),
    }),
  ];
}

function xrayLayers(scene: MapScene): Layer[] {
  return [
    new PathLayer<MapRoad>({
      id: 'road-xray', data: scene.roads.filter(road => road.status !== 'unsolved' || road.selected), ...ON_TOP,
      getPath: road => road.path,
      getColor: road => rgba(STATUS_COLOR[road.status], (road.selected || road.hovered ? 0.85 : 0.14) * road.strength),
      getWidth: road => road.selected || road.hovered ? CORE_WIDTH * 0.8 : CORE_WIDTH * 0.5,
      widthUnits: 'meters', widthMinPixels: 1.5, capRounded: true, jointRounded: true,
    }),
    // Selected/hovered roads also get a crisp ink hairline through the massing.
    new PathLayer<MapRoad>({
      id: 'road-xray-focus', data: scene.roads.filter(road => road.selected || road.hovered), ...ON_TOP,
      getPath: road => road.path, getColor: rgba(INK, 0.7), getWidth: 1.2, widthUnits: 'pixels',
      capRounded: true, jointRounded: true,
    }),
  ];
}

function sensorLayers(scene: MapScene): Layer[] {
  const head = (sensor: MapSensor) => sensor.kind === 'online' ? rgba(GREEN, sensor.strength) : rgba([24, 24, 28], 1);
  return [
    new ColumnLayer<MapSensor>({
      id: 'sensor-posts', data: scene.sensors, pickable: true,
      getPosition: sensor => sensor.position, radius: 0.8, diskResolution: 8, extruded: true,
      getElevation: 18, getFillColor: sensor => rgba(INK, 0.7 * sensor.strength), material: false,
    }),
    new ColumnLayer<MapSensor>({
      id: 'sensor-heads', data: scene.sensors, pickable: true,
      getPosition: sensor => [sensor.position[0], sensor.position[1], 18] as [number, number, number],
      radius: 4.2, diskResolution: 4, angle: 45, extruded: true, getElevation: 3.4,
      getFillColor: head, stroked: false, material: false,
    }),
    // A thin outline cap so offline (coral) and candidate (ink) heads read even when dark.
    new ScatterplotLayer<MapSensor>({
      id: 'sensor-head-outline', data: scene.sensors.filter(sensor => sensor.kind !== 'online'),
      getPosition: sensor => [sensor.position[0], sensor.position[1], 21.6] as [number, number, number],
      radiusUnits: 'meters', getRadius: 4.6, radiusMinPixels: 3, stroked: true, filled: false,
      lineWidthUnits: 'pixels', getLineWidth: 1.5,
      getLineColor: sensor => rgba(sensor.kind === 'offline' ? CORAL : INK, sensor.strength),
    }),
  ];
}

/** Layers that only change when the document, result, mode, selection or focus changes. */
export function buildStaticLayers(scene: MapScene, showGrid: boolean) {
  return {
    ground: [
      ...(showGrid ? gridLayers('focus-grid', scene.focusGrid, AMBER, 0.2) : []),
      ...(showGrid ? gridLayers('selection-grid', scene.selectionGrid, INK, 0.24) : []),
      ...surfaceLayers(scene),
      ...roadLayers(scene),
    ],
    marks: markLayers(scene),
    top: [...xrayLayers(scene), ...sensorLayers(scene)],
  };
}

/** Sensor pulse: a ring growing 1 → 4.2× while fading, every 1.67 s. */
export const PULSE_PERIOD_S = 1.67;
export function buildPulseLayer(scene: MapScene, time: number) {
  const t = (time % PULSE_PERIOD_S) / PULSE_PERIOD_S;
  return new ScatterplotLayer<MapSensor>({
    id: 'sensor-pulse', data: scene.sensors.filter(sensor => sensor.kind === 'online'), ...GROUND,
    getPosition: sensor => sensor.position, radiusUnits: 'meters', getRadius: 8 * (1 + 3.2 * t),
    stroked: true, filled: false, lineWidthUnits: 'pixels', getLineWidth: 1.2,
    getLineColor: sensor => rgba(GREEN, 0.7 * (1 - t) * sensor.strength),
    updateTriggers: { getRadius: t, getLineColor: t },
  });
}

export const TRAIL_LENGTH_S = 1.8;

const TRAIL_COLOR = mix(GREEN, INK, 0.45);

/**
 * Illustrative traffic: comet trails that fade behind a bright head, so direction reads at a glance.
 * Rebuilt per animation frame with a new `currentTime` only. Count and speed come from the solved
 * value (see MapCanvas); nothing here is a measurement.
 */
export function buildTrailLayers(trips: Trip[], currentTime: number, strength: ReadonlyMap<string, number>, heads: boolean): Layer[] {
  const layers: Layer[] = [new TripsLayer<Trip>({
    id: 'road-trails', data: trips, ...GROUND,
    getPath: trip => trip.path, getTimestamps: trip => trip.timestamps,
    getColor: trip => rgba(TRAIL_COLOR, 0.85 * (strength.get(trip.roadId) ?? 1)),
    getWidth: 3.5, widthUnits: 'meters', widthMinPixels: 2,
    capRounded: true, jointRounded: true,
    fadeTrail: true, trailLength: TRAIL_LENGTH_S, currentTime,
    updateTriggers: { getColor: [strength] },
  })];
  if (heads) {
    layers.push(new ScatterplotLayer<{ roadId: string; position: Position }>({
      id: 'road-trail-heads', data: tripHeads(trips, currentTime), ...GROUND,
      getPosition: head => head.position, radiusUnits: 'meters', getRadius: 2.6, radiusMinPixels: 1.8, radiusMaxPixels: 5,
      getFillColor: head => rgba(INK, strength.get(head.roadId) ?? 1),
    }));
  }
  return layers;
}
