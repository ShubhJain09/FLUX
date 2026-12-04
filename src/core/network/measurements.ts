import { byId, type RoadId, type Sensor, type SensorId, type TrafficNetwork } from './types';

export type MeasurementSource =
  | { kind: 'road'; id: RoadId }
  | { kind: 'sensor'; id: SensorId };

export interface Measurement {
  source: MeasurementSource;
  roadId: RoadId;
  value: number;
  synthetic: boolean;
}

export function sensorState(sensor: Sensor): 'offline' | 'waiting' | 'online' | 'synthetic' {
  if (!sensor.enabled) return 'offline';
  if (sensor.reading === null) return 'waiting';
  return sensor.synthetic ? 'synthetic' : 'online';
}

export function activeMeasurements(network: TrafficNetwork): Measurement[] {
  const readings: Measurement[] = [];
  for (const road of byId(network.roads)) {
    if (road.measuredFlow !== null) {
      readings.push({ source: { kind: 'road', id: road.id }, roadId: road.id, value: road.measuredFlow, synthetic: false });
    }
  }
  for (const sensor of byId(network.sensors ?? [])) {
    if (sensor.enabled && sensor.reading !== null) {
      readings.push({ source: { kind: 'sensor', id: sensor.id }, roadId: sensor.roadId,
        value: sensor.reading, synthetic: sensor.synthetic ?? false });
    }
  }
  return readings;
}

export type MeasurementChange =
  | { kind: 'road-reading'; roadId: RoadId; value: number | null }
  | { kind: 'sensor-reading'; sensorId: SensorId; value: number | null }
  | { kind: 'sensor-enabled'; sensorId: SensorId; enabled: boolean }
  | { kind: 'add-sensor'; sensor: Sensor };

/** Returns new inputs. Clearing a reading removes it; switching off retains it for restoration. */
export function changeMeasurement(network: TrafficNetwork, change: MeasurementChange): TrafficNetwork {
  if (change.kind === 'road-reading') {
    if (!network.roads.some(({ id }) => id === change.roadId)) throw new RangeError('Unknown road ID');
    return { ...network, roads: network.roads.map(road =>
      road.id === change.roadId ? { ...road, measuredFlow: change.value } : road) };
  }
  const sensors = network.sensors ?? [];
  if (change.kind === 'add-sensor') return { ...network, sensors: [...sensors, { ...change.sensor }] };
  if (!sensors.some(({ id }) => id === change.sensorId)) throw new RangeError('Unknown sensor ID');
  return { ...network, sensors: sensors.map(sensor => {
    if (sensor.id !== change.sensorId) return sensor;
    return change.kind === 'sensor-enabled'
      ? { ...sensor, enabled: change.enabled }
      : { ...sensor, reading: change.value };
  }) };
}
