// FLUX Studio — "Harbourside, Port Arden": synthetic demonstration network.
// Plan coordinates in metres: x = east, z = south. Ground truth is conservation-consistent;
// the UI only ever shows values the solver can determine from the sensor readings below.
export const META = { city: 'Port Arden', district: 'Harbourside', note: 'Synthetic network · not live data' };

export const NODES = [
  { id: 'W1', name: 'Old Town West', x: -780, z: -60, inflow: 600 },
  { id: 'W2', name: 'Tannery Gate', x: -760, z: 290, inflow: 400 },
  { id: 'N1', name: 'North Hills Rd', x: -300, z: -340, inflow: 300 },
  { id: 'N2', name: 'Ridgeway', x: 0, z: -340, inflow: 700 },
  { id: 'N3', name: 'Hill & Kiln', x: 320, z: -340 },
  { id: 'N4', name: 'East Ramp', x: 640, z: -340, outflow: 450 },
  { id: 'C1', name: 'North Bridgehead', x: -330, z: -60 },
  { id: 'C2', name: 'Foundry & Station', x: 0, z: -60 },
  { id: 'C3', name: 'Foundry & Kiln', x: 320, z: -60 },
  { id: 'C4', name: 'Meridian Circus', x: 640, z: -60, outflow: 300 },
  { id: 'M1', name: 'Market & Station', x: 0, z: 110 },
  { id: 'M2', name: 'Market & Kiln', x: 320, z: 110 },
  { id: 'M3', name: 'Market & Meridian', x: 640, z: 110 },
  { id: 'S1', name: 'South Bridgehead', x: -360, z: 290 },
  { id: 'S2', name: 'Quay & Station', x: 0, z: 290 },
  { id: 'S3', name: 'Quay & Kiln', x: 320, z: 290 },
  { id: 'S4', name: 'Port Gate', x: 640, z: 290, outflow: 1250 }
];

// truth = synthetic ground truth used ONLY to generate sensor readings. Never displayed.
export const EDGES = [
  { id: 'NB', name: 'North Bridge', from: 'W1', to: 'C1', lanes: 4, truth: 600 },
  { id: 'SB', name: 'South Bridge', from: 'W2', to: 'S1', lanes: 4, truth: 400 },
  { id: 'RB1', name: 'Riverside Blvd', from: 'N1', to: 'C1', lanes: 2, truth: 300 },
  { id: 'RB2', name: 'Riverside Blvd', from: 'C1', to: 'S1', lanes: 2, truth: 200 },
  { id: 'FA1', name: 'Foundry Ave', from: 'C1', to: 'C2', lanes: 4, truth: 700 },
  { id: 'FA2', name: 'Foundry Ave', from: 'C2', to: 'C3', lanes: 4, truth: 550 },
  { id: 'FA3', name: 'Foundry Ave', from: 'C3', to: 'C4', lanes: 4, truth: 450 },
  { id: 'HR1', name: 'Hill Rd', from: 'N2', to: 'N3', lanes: 2, truth: 450 },
  { id: 'HR2', name: 'Hill Rd', from: 'N3', to: 'N4', lanes: 2, truth: 300 },
  { id: 'SR1', name: 'Station Rd', from: 'N2', to: 'C2', lanes: 2, truth: 250 },
  { id: 'SR2', name: 'Station Rd', from: 'C2', to: 'M1', lanes: 2, truth: 400 },
  { id: 'SR3', name: 'Station Rd', from: 'M1', to: 'S2', lanes: 2, truth: 250 },
  { id: 'KS1', name: 'Kiln St', from: 'N3', to: 'C3', lanes: 2, truth: 150 },
  { id: 'KS2', name: 'Kiln St', from: 'C3', to: 'M2', lanes: 2, truth: 250 },
  { id: 'KS3', name: 'Kiln St', from: 'M2', to: 'S3', lanes: 2, truth: 200 },
  { id: 'MA1', name: 'Meridian Ave', from: 'C4', to: 'N4', lanes: 3, truth: 150 },
  { id: 'MA2', name: 'Meridian Ave', from: 'M3', to: 'S4', lanes: 3, truth: 200 },
  { id: 'MS1', name: 'Market St', from: 'M1', to: 'M2', lanes: 2, truth: 150 },
  { id: 'MS2', name: 'Market St', from: 'M2', to: 'M3', lanes: 2, truth: 200 },
  { id: 'QS1', name: 'Quay St', from: 'S1', to: 'S2', lanes: 3, truth: 600 },
  { id: 'QS2', name: 'Quay St', from: 'S2', to: 'S3', lanes: 3, truth: 850 },
  { id: 'HB', name: 'Harbour Rd', from: 'S3', to: 'S4', lanes: 4, truth: 1050 }
];

// Sensors: synthetic readings taken from ground truth.
export const SENSORS = [
  { id: 'S-01', road: 'FA2', t: 0.36 },
  { id: 'S-02', road: 'FA3', t: 0.62 },
  { id: 'S-03', road: 'SR2', t: 0.5 },
  { id: 'S-04', road: 'KS1', t: 0.45 }
];

export function buildNetwork(activeSensors) {
  const on = activeSensors || new Set(SENSORS.map(s => s.id));
  const measurements = {};
  SENSORS.forEach(s => { const e = EDGES.find(x => x.id === s.road); measurements[s.road] = { value: e.truth, active: on.has(s.id), synthetic: true, sensor: s.id }; });
  return {
    nodes: NODES.map(n => ({ id: n.id, x: n.x, y: n.z, inflow: n.inflow || 0, outflow: n.outflow || 0 })),
    edges: EDGES.map(e => ({ id: e.id, from: e.from, to: e.to })),
    measurements
  };
}

export const DISTRICTS = [
  { t: 'OLD TOWN', x: -820, z: 120 },
  { t: 'RIVER ARDEN', x: -560, z: -260, water: true },
  { t: 'NORTH HILLS', x: 120, z: -760 },
  { t: 'FOUNDRY QUARTER', x: 160, z: -200 },
  { t: 'HARBOURSIDE', x: 470, z: 200 },
  { t: 'OUTER HARBOUR', x: 120, z: 700, water: true }
];
