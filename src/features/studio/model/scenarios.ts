import geography from '../../../../fixtures/geo/bengaluru-cbd.json';
import type { Junction, Road, Sensor } from '../../../core/index';
import { measurementSensorId, type LngLat, type StudioDocument } from './document';
import { harbourside } from './harbourside';

/**
 * Demonstration scenarios on a curated Bengaluru CBD network. Geometry comes from OpenStreetMap
 * (see scripts/build-bengaluru-network.py); every traffic reading here is synthetic.
 */
export type ScenarioId = 'unique' | 'multiple' | 'no-solution' | 'infeasible' | 'harbourside' | 'blank';

export interface Scenario {
  id: ScenarioId;
  name: string;
  summary: string;
  build: () => StudioDocument;
}

const TOTAL_FLOW = 900;
const PROVENANCE = `Street geometry © OpenStreetMap contributors (ODbL), ${geography.area}, ${geography.city}. `
  + 'Topology from shared OSM vertices; directions respect OSM oneway tags. All traffic readings are synthetic.';

const corridorName: Record<string, string> = {
  n1: 'North · Cubbon Road', n2: "North · Queen's Road return",
  c1: 'Central · Cubbon to Dickenson Road', c2: 'Central · MG Road',
  s1: 'South · Brigade Road', s2: 'South · Residency Road',
};

// A hand-tuned schematic: source left, three corridors stacked by latitude, sink right.
const schematic = {
  A: { x: 140, y: 320 }, N: { x: 500, y: 130 }, C: { x: 500, y: 320 }, S: { x: 500, y: 510 }, B: { x: 860, y: 320 },
};

function corridorDocument(
  title: string,
  readings: { roadId: string; value: number; enabled?: boolean }[],
  { sinkOutflow = TOTAL_FLOW } = {},
): StudioDocument {
  const junctions: Junction[] = geography.junctions.map(({ id, label }) => ({
    id, name: label,
    externalInflow: id === 'A' ? TOTAL_FLOW : 0,
    externalOutflow: id === 'B' ? sinkOutflow : 0,
  }));
  const roads: Road[] = geography.roads.map(({ id, sourceId, targetId }) => ({ id, sourceId, targetId, measuredFlow: null }));
  const sensors: Sensor[] = readings.map(({ roadId, value, enabled = true }) => ({
    id: measurementSensorId(roadId), roadId, enabled, reading: value, synthetic: true,
  }));
  return {
    version: 1, title,
    network: { id: 'bengaluru-cbd', junctions, roads, sensors },
    layout: {
      geo: Object.fromEntries(geography.junctions.map(({ id, lngLat }) => [id, lngLat as unknown as LngLat])),
      schematic,
    },
    roadGeometry: Object.fromEntries(geography.roads.map(({ id, path }) => [id, path as unknown as LngLat[]])),
    roadLabels: corridorName,
    provenance: PROVENANCE,
    place: { region: 'Bengaluru · MG Road', name: 'Central Business District' },
  };
}

export const scenarios: readonly Scenario[] = [
  {
    id: 'unique', name: 'Exactly one solution',
    summary: '900 veh/h enter at Cubbon Road. North 260 and central 340 are measured; FLUX infers south = 300.',
    build: () => corridorDocument('Unique solution', [{ roadId: 'n1', value: 260 }, { roadId: 'c1', value: 340 }]),
  },
  {
    id: 'multiple', name: 'Multiple solutions',
    summary: 'The central sensor is switched off. North stays 260; central and south only satisfy c + s = 640.',
    build: () => corridorDocument('Multiple solutions', [
      { roadId: 'n1', value: 260 }, { roadId: 'c1', value: 340, enabled: false },
    ]),
  },
  {
    id: 'no-solution', name: 'No solution',
    summary: '900 veh/h enter but the exit is set to 950. Conservation cannot hold at every junction.',
    build: () => corridorDocument('No solution', [{ roadId: 'n1', value: 260 }, { roadId: 'c1', value: 340 }],
      { sinkOutflow: 950 }),
  },
  {
    id: 'infeasible', name: 'Physically infeasible',
    summary: 'North 260 and central 700 force south to −60 veh/h: algebraically unique, physically impossible.',
    build: () => corridorDocument('Physically infeasible', [{ roadId: 'n1', value: 260 }, { roadId: 'c1', value: 700 }]),
  },
  {
    id: 'harbourside', name: 'Harbourside (fictional)',
    summary: 'The approved 17-junction teaching network. Fictional streets, schematic only; 4 synthetic sensors.',
    build: harbourside,
  },
  {
    id: 'blank', name: 'Blank network',
    summary: 'Start from nothing. Add junctions, connect directed roads and enter readings.',
    build: () => ({
      version: 1, title: 'Untitled network',
      network: { id: 'user-network', junctions: [], roads: [], sensors: [] },
      layout: { geo: {}, schematic: {} }, roadGeometry: {}, roadLabels: {},
      provenance: 'User-created network. Positions are for display only; readings are user-entered.',
      place: { region: 'Bengaluru · MG Road', name: 'Your network' },
    }),
  },
];

export function scenario(id: ScenarioId) {
  return scenarios.find(entry => entry.id === id)!;
}

export const MAP_CENTER: LngLat = [77.6055, 12.9765];
export const MAP_PROVENANCE = geography.source;
