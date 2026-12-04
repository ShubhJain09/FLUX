import { solveNetwork, type RoadId, type SolveResult, type TrafficNetwork } from '../../../core/index';

export interface Derivation {
  roadId: RoadId;
  /** Contribution of the boundary flows (external inflows and outflows). */
  constant: number;
  /** value = constant + Σ coefficient × reading. Only readings with a nonzero effect are listed. */
  terms: { roadId: RoadId; sensorId: string; coefficient: number; reading: number }[];
  value: number;
}

const epsilon = 1e-9;

/**
 * Expresses an inferred road as a linear function of the active readings, e.g.
 * s1 = 900 − n1 − c1. Inferred values are linear in the readings, so the coefficient of each
 * reading is found exactly by re-solving with that reading increased by one. These are the
 * road's mathematical dependencies; nothing here is estimated.
 */
export function deriveRoad(network: TrafficNetwork, result: SolveResult, roadId: RoadId): Derivation | null {
  if (!result.valid || result.algebraicStatus === 'inconsistent') return null;
  const road = result.roads[roadId];
  if (!road || road.status !== 'inferred' || road.value === null) return null;
  const terms: Derivation['terms'] = [];
  for (const sensor of network.sensors ?? []) {
    if (!sensor.enabled || sensor.reading === null) continue;
    const nudged = solveNetwork({ ...network, sensors: (network.sensors ?? []).map(other =>
      other.id === sensor.id ? { ...other, reading: sensor.reading! + 1 } : other) });
    const after = nudged.valid && nudged.algebraicStatus !== 'inconsistent' ? nudged.roads[roadId]?.value ?? null : null;
    // A redundant reading cannot move alone without breaking consistency; it adds no dependency.
    if (after === null) continue;
    const coefficient = after - road.value;
    if (Math.abs(coefficient) > epsilon) terms.push({ roadId: sensor.roadId, sensorId: sensor.id, coefficient, reading: sensor.reading });
  }
  const constant = terms.reduce((total, term) => total - term.coefficient * term.reading, road.value);
  return { roadId, constant: Math.abs(constant) <= epsilon ? 0 : constant, terms, value: road.value };
}

/** Roads whose value changes when the given road's reading changes: the reading's downstream reach. */
export function dependentRoads(network: TrafficNetwork, result: SolveResult, roadId: RoadId): RoadId[] {
  if (!result.valid || result.algebraicStatus === 'inconsistent') return [];
  return result.equationSystem.columnRoadIds.filter(id =>
    deriveRoad(network, result, id)?.terms.some(term => term.roadId === roadId) ?? false);
}
