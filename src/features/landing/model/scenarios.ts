import fixtures from '../../../../fixtures/landing-page.json';
import type { Sensor, TrafficNetwork } from '../../../core/index';

export const corridors = fixtures.networks['landing-three-corridors'].corridors;
export type Corridor = keyof typeof corridors;
export const corridorOrder: readonly Corridor[] = ['north', 'central', 'south'];

export const southRoad = corridors.south[0];
export const northRoad = corridors.north[0];
export const centralRoad = corridors.central[0];

function fixtureNetwork(id: string): TrafficNetwork {
  const fixture = fixtures.cases.find(entry => entry.id === id);
  if (!fixture) throw new Error(`Missing landing fixture: ${id}`);
  return { ...fixture.network, id: fixture.networkId };
}

export interface ExperimentInput {
  northEnabled: boolean;
  centralEnabled: boolean;
  southPlaced: boolean;
  southReading: number | null;
}

export const baselineExperiment: ExperimentInput = {
  northEnabled: true, centralEnabled: true, southPlaced: false, southReading: null,
};

export function experimentNetwork(input: ExperimentInput): TrafficNetwork {
  const baseline = fixtureNetwork('landing-baseline');
  const sensors: Sensor[] = baseline.roads.flatMap(road => {
    if (road.id !== northRoad && road.id !== centralRoad) return [];
    return [{ id: road.id === northRoad ? 'north' : 'central', roadId: road.id,
      enabled: road.id === northRoad ? input.northEnabled : input.centralEnabled, reading: road.measuredFlow }];
  });
  if (input.southPlaced) {
    sensors.push({ id: 'south', roadId: southRoad, enabled: true, reading: input.southReading, synthetic: true });
  }
  return { ...baseline, roads: baseline.roads.map(road => ({ ...road, measuredFlow: null })), sensors };
}

export function blindSpotsNetwork() {
  return fixtureNetwork('blind-spots-unresolved-stage');
}

export function corridorForRoad(id: string): Corridor | undefined {
  return corridorOrder.find(name => corridors[name].includes(id));
}
