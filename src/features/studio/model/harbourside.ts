import type { Junction, Road, Sensor } from '../../../core/index';
import type { SchematicPoint, StudioDocument } from './document';

/**
 * "Harbourside, Port Arden": the approved Studio design's teaching network
 * (docs/design/studio-v2-approved/studio/harbourside.js). It is FICTIONAL: the place and street
 * names are invented, so it has no map geometry and is shown in the schematic only. Sensor
 * readings are the prototype's synthetic values; its other ground-truth values are not copied.
 */
const NODES: [id: string, name: string, x: number, z: number, inflow?: number, outflow?: number][] = [
  ['W1', 'Old Town West', -780, -60, 600], ['W2', 'Tannery Gate', -760, 290, 400],
  ['N1', 'North Hills Rd', -300, -340, 300], ['N2', 'Ridgeway', 0, -340, 700],
  ['N3', 'Hill & Kiln', 320, -340], ['N4', 'East Ramp', 640, -340, 0, 450],
  ['C1', 'North Bridgehead', -330, -60], ['C2', 'Foundry & Station', 0, -60],
  ['C3', 'Foundry & Kiln', 320, -60], ['C4', 'Meridian Circus', 640, -60, 0, 300],
  ['M1', 'Market & Station', 0, 110], ['M2', 'Market & Kiln', 320, 110], ['M3', 'Market & Meridian', 640, 110],
  ['S1', 'South Bridgehead', -360, 290], ['S2', 'Quay & Station', 0, 290],
  ['S3', 'Quay & Kiln', 320, 290], ['S4', 'Port Gate', 640, 290, 0, 1250],
];

const EDGES: [id: string, name: string, from: string, to: string][] = [
  ['NB', 'North Bridge', 'W1', 'C1'], ['SB', 'South Bridge', 'W2', 'S1'],
  ['RB1', 'Riverside Blvd', 'N1', 'C1'], ['RB2', 'Riverside Blvd', 'C1', 'S1'],
  ['FA1', 'Foundry Ave', 'C1', 'C2'], ['FA2', 'Foundry Ave', 'C2', 'C3'], ['FA3', 'Foundry Ave', 'C3', 'C4'],
  ['HR1', 'Hill Rd', 'N2', 'N3'], ['HR2', 'Hill Rd', 'N3', 'N4'],
  ['SR1', 'Station Rd', 'N2', 'C2'], ['SR2', 'Station Rd', 'C2', 'M1'], ['SR3', 'Station Rd', 'M1', 'S2'],
  ['KS1', 'Kiln St', 'N3', 'C3'], ['KS2', 'Kiln St', 'C3', 'M2'], ['KS3', 'Kiln St', 'M2', 'S3'],
  ['MA1', 'Meridian Ave', 'C4', 'N4'], ['MA2', 'Meridian Ave', 'M3', 'S4'],
  ['MS1', 'Market St', 'M1', 'M2'], ['MS2', 'Market St', 'M2', 'M3'],
  ['QS1', 'Quay St', 'S1', 'S2'], ['QS2', 'Quay St', 'S2', 'S3'], ['HB', 'Harbour Rd', 'S3', 'S4'],
];

const SENSORS: [id: string, roadId: string, reading: number][] = [
  ['S-01', 'FA2', 550], ['S-02', 'FA3', 450], ['S-03', 'SR2', 400], ['S-04', 'KS1', 150],
];

// Plan metres → schematic units: uniform scale, centred in the 1000 × 640 frame.
function toSchematic(x: number, z: number): SchematicPoint {
  const scale = 0.62;
  return { x: Math.round(60 + (x + 780) * scale), y: Math.round(125 + (z + 340) * scale) };
}

export function harbourside(): StudioDocument {
  const junctions: Junction[] = NODES.map(([id, name, , , inflow = 0, outflow = 0]) =>
    ({ id, name, externalInflow: inflow, externalOutflow: outflow }));
  const roads: Road[] = EDGES.map(([id, , sourceId, targetId]) => ({ id, sourceId, targetId, measuredFlow: null }));
  const sensors: Sensor[] = SENSORS.map(([id, roadId, reading]) => ({ id, roadId, enabled: true, reading, synthetic: true }));
  return {
    version: 1, title: 'Harbourside',
    network: { id: 'harbourside', junctions, roads, sensors },
    layout: { geo: {}, schematic: Object.fromEntries(NODES.map(([id, , x, z]) => [id, toSchematic(x, z)])) },
    roadGeometry: {},
    roadLabels: Object.fromEntries(EDGES.map(([id, name]) => [id, name])),
    provenance: 'Fictional synthetic network from the approved Studio design (Port Arden is not a real place). '
      + 'Schematic only; all four sensor readings are synthetic.',
    place: { region: 'Port Arden · fictional', name: 'Harbourside', fictional: true },
  };
}
