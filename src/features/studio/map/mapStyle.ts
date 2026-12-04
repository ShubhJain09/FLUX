import type { ExpressionSpecification, FilterSpecification, Map as MapLibreMap } from 'maplibre-gl';
import { QUALITY, type QualityTier } from './quality';

type PaintProperty = Parameters<MapLibreMap['setPaintProperty']>[1];
type PaintValue = Parameters<MapLibreMap['setPaintProperty']>[2];

/** Free, keyless OpenFreeMap vector style (OpenMapTiles schema). Re-painted to the FLUX scene palette on load. */
export const BASE_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';

export const BUILDINGS_LAYER_ID = 'flux-buildings';
const ROOF_CAPS_ID = 'flux-building-roofs';
const FOOTPRINTS_ID = 'flux-building-footprints';
const BUILDING_OPACITY = 0.94;
const ROOF_OPACITY = 0.96;
/** Fallback when a footprint carries no height at all. OpenMapTiles already folds OSM height/levels into render_height. */
const DEFAULT_BUILDING_HEIGHT_M = 9;
/** Roof cap thickness: thick enough to show a lighter rim from a pitched view, thin enough to read as a roof edge. */
const ROOF_CAP_M = 0.7;

/** Provenance for the legend or attribution: massing is not survey data. */
export const BUILDING_HEIGHT_NOTE =
  'Building heights from OpenStreetMap height/levels where tagged; otherwise estimated. Massing is illustrative.';
const ROAD_CASING_ID = 'flux-road-curb';
const ROAD_SURFACE_ID = 'flux-road-asphalt';
const ROAD_CENTRE_ID = 'flux-road-centre';
const WATER_EDGE_ID = 'flux-water-edge';

/** Scene palette (handoff §2). */
const SCENE = {
  bg: '#0B0B0D',
  landLow: '#131315',
  landHigh: '#1A1A1D',
  park: '#151618',
  water: '#0B0D0F',
  shoreline: 'rgba(244, 240, 235, 0.22)',
  asphalt: '#1E1E22',
  curb: 'rgba(244, 240, 235, 0.16)',
  centreLine: 'rgba(244, 240, 235, 0.12)',
  label: 'rgba(184, 178, 170, 0.26)',
  footprint: 'rgba(244, 240, 235, 0.10)',
  labelHalo: 'rgba(11, 11, 13, 0.92)',
} as const;

// Everything that competes with the analytic overlay. Place names come from FLUX's own DOM labels.
const HIDDEN_LAYERS = [
  'building', 'water_name', 'road_oneway', 'road_oneway_opposite', 'highway_name_motorway',
  'highway_path', 'highway_minor', 'highway_major_casing', 'highway_major_inner', 'highway_major_subtle',
  'highway_motorway_casing', 'highway_motorway_inner', 'highway_motorway_subtle', 'road_pier', 'road_area_pier',
  'aeroway-taxiway', 'aeroway-runway-casing', 'aeroway-area', 'aeroway-runway',
  'railway_transit_dashline', 'railway_minor_dashline', 'railway_dashline',
  'boundary_state', 'boundary_country_z0-4', 'boundary_country_z5-',
  'place_other', 'place_suburb', 'place_city', 'place_city_large', 'place_village', 'place_town', 'place_state',
  'place_country_other', 'place_country_minor', 'place_country_major',
];

const PAINT: Record<string, Partial<Record<PaintProperty, PaintValue>>> = {
  background: { 'background-color': SCENE.landLow },
  water: { 'fill-color': SCENE.water },
  waterway: { 'line-color': SCENE.water },
  // Residential blocks sit a touch lighter than bare land so asphalt (lighter still) and blocks separate.
  landuse_residential: { 'fill-color': SCENE.landHigh, 'fill-opacity': 0.55 },
  landcover_wood: { 'fill-color': SCENE.park },
  landuse_park: { 'fill-color': SCENE.park },
  railway_transit: { 'line-color': '#1a1a1d' },
  railway_minor: { 'line-color': '#1a1a1d' },
  railway: { 'line-color': '#1a1a1d' },
  highway_name_other: { 'text-color': SCENE.label, 'text-halo-color': SCENE.labelHalo, 'text-halo-width': 1.2 },
};

/**
 * Real carriageway widths in metres by OpenMapTiles road class (handoff §6.1: arterial ≈ 17 m,
 * 3 lanes ≈ 13.5 m, 2 lanes ≈ 10 m, local 8 m, old town 6.5 m).
 */
const CLASS_WIDTH_M: ExpressionSpecification = ['match', ['get', 'class'],
  ['motorway', 'trunk', 'primary'], 17,
  'secondary', 13.5,
  'tertiary', 10,
  ['minor', 'residential'], 8,
  'service', 6.5,
  ['path', 'track'], 2.5,
  6.5,
];

/**
 * Line width that stays a constant ground width: pixels per metre double with each zoom level, so
 * an exponential base-2 interpolation between z12 and z20 is exact. 76,238 m is one 512-px tile's
 * width per pixel at zoom 0 and Bengaluru's latitude (~13°).
 */
function groundWidth(extraMeters: number): ExpressionSpecification {
  const perPixel = (zoom: number) => 2 ** zoom / 76_238;
  return ['interpolate', ['exponential', 2], ['zoom'],
    12, ['*', ['+', CLASS_WIDTH_M, extraMeters], perPixel(12)],
    20, ['*', ['+', CLASS_WIDTH_M, extraMeters], perPixel(20)],
  ];
}

const ROAD_FILTER: ExpressionSpecification = ['all',
  ['==', ['geometry-type'], 'LineString'],
  ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'residential', 'service', 'path', 'track'], true, false],
  ['!=', ['get', 'brunnel'], 'tunnel'],
];

function addRoadSurfaces(map: MapLibreMap, beforeId: string | undefined) {
  if (!map.getSource('openmaptiles') || map.getLayer(ROAD_SURFACE_ID)) return;
  const base = { source: 'openmaptiles', 'source-layer': 'transportation', filter: ROAD_FILTER, minzoom: 12 } as const;
  const layout = { 'line-cap': 'round', 'line-join': 'round' } as const;
  // Curb hairline: a casing 1 m wider than the asphalt, painted first.
  map.addLayer({ ...base, id: ROAD_CASING_ID, type: 'line', layout,
    paint: { 'line-color': SCENE.curb, 'line-width': groundWidth(1.1) } }, beforeId);
  map.addLayer({ ...base, id: ROAD_SURFACE_ID, type: 'line', layout,
    paint: { 'line-color': SCENE.asphalt, 'line-width': groundWidth(0) } }, beforeId);
  // Centre line on wider roads only, from z16, faded in by zoom.
  map.addLayer({ ...base, id: ROAD_CENTRE_ID, type: 'line', minzoom: 16,
    filter: ['all', ROAD_FILTER, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'], true, false]],
    paint: { 'line-color': SCENE.centreLine, 'line-width': 1, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 16, 0, 17, 1] } }, beforeId);
}

/**
 * Re-paints the hosted style to the FLUX scene palette, adds real road surfaces, lit 3D massing and
 * fog. Layers are looked up defensively: the hosted style can change, and a missing layer must never
 * break the map.
 */
export function applyFluxBaseStyle(map: MapLibreMap) {
  for (const id of HIDDEN_LAYERS) {
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none');
  }
  for (const [id, paint] of Object.entries(PAINT)) {
    if (!map.getLayer(id)) continue;
    for (const [property, value] of Object.entries(paint)) map.setPaintProperty(id, property as PaintProperty, value);
  }
  if (map.getLayer('highway_name_other')) {
    // Background street names compete with FLUX's own labels: keep only major roads, sparsely, from z15.
    const existing = map.getFilter('highway_name_other');
    const majorOnly: FilterSpecification = ['match', ['get', 'class'], ['trunk', 'primary', 'secondary'], true, false];
    map.setFilter('highway_name_other', existing ? ['all', existing as ExpressionSpecification, majorOnly] : majorOnly);
    map.setLayerZoomRange('highway_name_other', 15, 24);
    map.setLayoutProperty('highway_name_other', 'text-size', 10);
    map.setLayoutProperty('highway_name_other', 'text-transform', 'uppercase');
    map.setLayoutProperty('highway_name_other', 'text-letter-spacing', 0.14);
    map.setLayoutProperty('highway_name_other', 'symbol-spacing', 640);
    map.setLayoutProperty('highway_name_other', 'text-padding', 24);
  }

  const firstLabel = map.getStyle().layers.find(layer => layer.type === 'symbol')?.id;
  if (map.getSource('openmaptiles') && !map.getLayer(WATER_EDGE_ID)) {
    map.addLayer({
      id: WATER_EDGE_ID, type: 'line', source: 'openmaptiles', 'source-layer': 'water',
      paint: { 'line-color': SCENE.shoreline, 'line-width': 0.8 },
    }, firstLabel);
  }
  addRoadSurfaces(map, firstLabel);

  // One directional light (handoff dir ≈ [-0.45, 0.62, 0.64]).
  // Azimuth 315° = from the north-west; polar 50° ≈ the handoff's 40° elevation, so lit and shaded
  // walls differ clearly. Map anchor keeps façade shading stable as the camera orbits.
  map.setLight({ anchor: 'map', color: '#f4f0eb', intensity: 0.62, position: [1.3, 315, 50] });
  map.setSky({
    'sky-color': SCENE.bg, 'horizon-color': SCENE.bg, 'fog-color': SCENE.bg,
    'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.5, 'atmosphere-blend': 0,
  });
  addBuildings(map, firstLabel);
}

/**
 * Building massing from the OpenMapTiles `building` layer. `render_height` already includes OSM
 * `height` and `building:levels`; when a footprint has none we use DEFAULT_BUILDING_HEIGHT_M, so the
 * massing is illustrative (BUILDING_HEIGHT_NOTE). Nothing here names or verifies a building.
 */
function addBuildings(map: MapLibreMap, beforeId: string | undefined) {
  if (map.getLayer(BUILDINGS_LAYER_ID) || !map.getSource('openmaptiles')) return;
  const height: ExpressionSpecification = ['max', ['coalesce', ['get', 'render_height'], DEFAULT_BUILDING_HEIGHT_M], 3];
  const base: ExpressionSpecification = ['coalesce', ['get', 'render_min_height'], 0];
  const source = { source: 'openmaptiles', 'source-layer': 'building', minzoom: 13 } as const;
  // Ground hairline round each footprint, under the walls: gives the base of every block a crisp edge.
  map.addLayer({ ...source, id: FOOTPRINTS_ID, type: 'line', minzoom: 15,
    paint: { 'line-color': SCENE.footprint, 'line-width': 0.8 } }, beforeId);
  map.addLayer({
    ...source, id: BUILDINGS_LAYER_ID, type: 'fill-extrusion',
    paint: {
      // Graphite ramp by height: low blocks recede, towers step up a shade.
      'fill-extrusion-color': ['interpolate', ['linear'], height, 0, '#16161A', 12, '#1B1B20', 30, '#222228', 80, '#2C2C33'],
      'fill-extrusion-height': height,
      'fill-extrusion-base': base,
      'fill-extrusion-opacity': BUILDING_OPACITY,
      'fill-extrusion-vertical-gradient': true,
    },
  }, beforeId);
  // Roof cap: a 0.7 m slab on top of each building, a step lighter, so roofs and roof rims read crisply.
  map.addLayer({
    ...source, id: ROOF_CAPS_ID, type: 'fill-extrusion', minzoom: 14,
    paint: {
      'fill-extrusion-color': ['interpolate', ['linear'], height, 0, '#232328', 30, '#2A2A30', 80, '#33333A'],
      'fill-extrusion-base': height,
      'fill-extrusion-height': ['+', height, ROOF_CAP_M],
      'fill-extrusion-opacity': ROOF_OPACITY,
      'fill-extrusion-vertical-gradient': false,
    },
  }, beforeId);
}

/** Shows or hides the optional building detail for a quality tier. */
export function applyQualityToStyle(map: MapLibreMap, tier: QualityTier, buildingsVisible: boolean) {
  const settings = QUALITY[tier];
  const show = (id: string, on: boolean) => {
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on && buildingsVisible ? 'visible' : 'none');
  };
  show(ROOF_CAPS_ID, settings.roofCaps);
  show(FOOTPRINTS_ID, settings.footprintOutlines);
}

/** Buildings toggle (Layers menu) and dimming while a focus set is active (handoff §6.2: 62 %). */
export function applyBuildingState(map: MapLibreMap, { visible, dimmed, tier }: { visible: boolean; dimmed: boolean; tier: QualityTier }) {
  if (!map.getLayer(BUILDINGS_LAYER_ID)) return;
  map.setLayoutProperty(BUILDINGS_LAYER_ID, 'visibility', visible ? 'visible' : 'none');
  map.setPaintProperty(BUILDINGS_LAYER_ID, 'fill-extrusion-opacity', dimmed ? BUILDING_OPACITY * 0.62 : BUILDING_OPACITY);
  if (map.getLayer(ROOF_CAPS_ID)) map.setPaintProperty(ROOF_CAPS_ID, 'fill-extrusion-opacity', dimmed ? ROOF_OPACITY * 0.62 : ROOF_OPACITY);
  applyQualityToStyle(map, tier, visible);
}
