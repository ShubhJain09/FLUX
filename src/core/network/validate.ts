import type { TrafficNetwork } from './types';

export type ValidationCode =
  | 'invalid-id' | 'duplicate-id' | 'missing-endpoint' | 'self-loop'
  | 'missing-sensor-road' | 'invalid-sensor-state'
  | 'non-finite' | 'negative-boundary-flow' | 'negative-measurement' | 'negative-capacity'
  | 'invalid-tolerance' | 'numeric-range';

export interface ValidationIssue {
  code: ValidationCode;
  entity: 'network' | 'junction' | 'road' | 'sensor';
  id: string;
  field: string;
}

export function validateNetwork(network: TrafficNetwork): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const junctionIds = new Set(network.junctions.map(({ id }) => id));
  const roadIds = new Set(network.roads.map(({ id }) => id));

  function checkIds(entities: readonly { id: string }[], entity: ValidationIssue['entity']) {
    const seen = new Set<string>();
    for (const { id } of entities) {
      if (typeof id !== 'string' || !id.trim()) issues.push({ code: 'invalid-id', entity, id, field: 'id' });
      if (seen.has(id)) issues.push({ code: 'duplicate-id', entity, id, field: 'id' });
      seen.add(id);
    }
  }

  function checkNumber(
    entity: ValidationIssue['entity'], id: string, field: string, value: number, negative: ValidationCode,
  ) {
    if (!Number.isFinite(value)) issues.push({ code: 'non-finite', entity, id, field });
    else if (value < 0) issues.push({ code: negative, entity, id, field });
  }

  checkIds([network], 'network');
  checkIds(network.junctions, 'junction');
  checkIds(network.roads, 'road');
  checkIds(network.sensors ?? [], 'sensor');
  for (const junction of network.junctions) {
    checkNumber('junction', junction.id, 'externalInflow', junction.externalInflow, 'negative-boundary-flow');
    checkNumber('junction', junction.id, 'externalOutflow', junction.externalOutflow, 'negative-boundary-flow');
  }
  for (const road of network.roads) {
    for (const field of ['sourceId', 'targetId'] as const) {
      if (!junctionIds.has(road[field])) issues.push({ code: 'missing-endpoint', entity: 'road', id: road.id, field });
    }
    if (road.sourceId === road.targetId) {
      issues.push({ code: 'self-loop', entity: 'road', id: road.id, field: 'targetId' });
    }
    if (road.measuredFlow !== null) checkNumber('road', road.id, 'measuredFlow', road.measuredFlow, 'negative-measurement');
    if (road.capacity != null) checkNumber('road', road.id, 'capacity', road.capacity, 'negative-capacity');
  }
  for (const sensor of network.sensors ?? []) {
    if (!roadIds.has(sensor.roadId)) issues.push({ code: 'missing-sensor-road', entity: 'sensor', id: sensor.id, field: 'roadId' });
    if (typeof sensor.enabled !== 'boolean') {
      issues.push({ code: 'invalid-sensor-state', entity: 'sensor', id: sensor.id, field: 'enabled' });
    }
    if (sensor.reading !== null) checkNumber('sensor', sensor.id, 'reading', sensor.reading, 'negative-measurement');
  }
  return issues;
}
