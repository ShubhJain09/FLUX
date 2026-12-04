import type { InvariantSum, JunctionId, RoadId, SolveResult, TrafficNetwork, ValidationIssue } from '../../../core/index';

/**
 * Verification by substitution. Values are put back into each ORIGINAL junction conservation
 * equation (incoming = outgoing) and the residual is recomputed here, independently of the
 * solver's own elimination, so the check is a genuine second opinion.
 */
export interface SubstitutedTerm {
  /** Road ID, or null for an external boundary flow. */
  roadId: RoadId | null;
  /** Symbol shown in the original equation, e.g. "n1" or "in 900". */
  symbol: string;
  value: number | null;
}

export interface JunctionCheck {
  junctionId: JunctionId;
  name: string;
  incoming: SubstitutedTerm[];
  outgoing: SubstitutedTerm[];
  incomingTotal: number | null;
  outgoingTotal: number | null;
  /** outgoing − incoming; null when a term is unknown. */
  residual: number | null;
  pass: boolean | null;
}

export interface MeasurementCheck { roadId: RoadId; reading: number; used: number | null; pass: boolean | null }

interface Checked {
  tolerance: number;
  checks: JunctionCheck[];
  measurementChecks: MeasurementCheck[];
  values: Record<RoadId, number>;
  maxResidual: number;
  allPass: boolean;
}

export type Verification =
  | { kind: 'empty' }
  | { kind: 'invalid'; issues: ValidationIssue[] }
  | (Checked & { kind: 'unique' })
  | (Checked & {
    kind: 'representative';
    /** Roads given the value 0 to pick one member of the solution family. Not observations. */
    freeRoadIds: RoadId[];
    relations: InvariantSum[];
    nonNegative: boolean;
  })
  | {
    kind: 'contradiction';
    tolerance: number;
    /** Junction equations with only measured values substituted; unknown roads stay unknown. */
    checks: JunctionCheck[];
    /** Summing every junction equation cancels every road: total in must equal total out. */
    balance: { inflow: number; outflow: number; gap: number };
    /** Rows that reduce to 0 = k with k ≠ 0 after elimination. */
    eliminatedRows: number[];
    measurementConflicts: { roadIds: RoadId[]; detail: string }[];
  };

function substitute(network: TrafficNetwork, values: Readonly<Record<RoadId, number | null>>, tolerance: number) {
  return network.junctions.map((junction): JunctionCheck => {
    const incoming: SubstitutedTerm[] = [];
    const outgoing: SubstitutedTerm[] = [];
    if (junction.externalInflow) incoming.push({ roadId: null, symbol: 'in', value: junction.externalInflow });
    for (const road of network.roads) {
      if (road.targetId === junction.id) incoming.push({ roadId: road.id, symbol: road.id, value: values[road.id] ?? null });
      if (road.sourceId === junction.id) outgoing.push({ roadId: road.id, symbol: road.id, value: values[road.id] ?? null });
    }
    if (junction.externalOutflow) outgoing.push({ roadId: null, symbol: 'out', value: junction.externalOutflow });
    const sum = (terms: SubstitutedTerm[]) =>
      terms.every(term => term.value !== null) ? terms.reduce((total, term) => total + term.value!, 0) : null;
    const incomingTotal = sum(incoming);
    const outgoingTotal = sum(outgoing);
    const residual = incomingTotal === null || outgoingTotal === null ? null : outgoingTotal - incomingTotal;
    return {
      junctionId: junction.id, name: junction.name, incoming, outgoing, incomingTotal, outgoingTotal, residual,
      pass: residual === null ? null : Math.abs(residual) <= tolerance,
    };
  });
}

function measurementChecks(result: Extract<SolveResult, { valid: true }>, values: Record<RoadId, number | null>, tolerance: number) {
  return result.equationSystem.measurements.map(({ roadId, value }): MeasurementCheck => {
    const used = values[roadId] ?? null;
    return { roadId, reading: value, used, pass: used === null ? null : Math.abs(used - value) <= tolerance };
  });
}

function checked(result: Extract<SolveResult, { valid: true }>, values: Record<RoadId, number>): Checked {
  const { tolerance, equationSystem } = result;
  const checks = substitute(equationSystem.network, values, tolerance);
  const readings = measurementChecks(result, values, tolerance);
  const maxResidual = Math.max(0, ...checks.map(check => Math.abs(check.residual ?? Infinity)));
  return {
    tolerance, checks, measurementChecks: readings, values, maxResidual,
    allPass: checks.every(check => check.pass === true) && readings.every(check => check.pass === true),
  };
}

export function buildVerification(result: SolveResult): Verification {
  if (!result.valid) return { kind: 'invalid', issues: result.issues };
  const system = result.equationSystem;
  if (!system.network.junctions.length) return { kind: 'empty' };

  if (result.algebraicStatus === 'inconsistent') {
    const known: Record<RoadId, number | null> = Object.fromEntries(system.measurements.map(m => [m.roadId, m.value]));
    const inflow = system.network.junctions.reduce((total, junction) => total + junction.externalInflow, 0);
    const outflow = system.network.junctions.reduce((total, junction) => total + junction.externalOutflow, 0);
    const unknownCount = system.unknownRoadIds.length;
    const eliminatedRows = result.reducedMatrix.slice(result.rank)
      .map(row => row[unknownCount]).filter(rhs => Math.abs(rhs) > result.tolerance);
    // Two active readings on one road that disagree are a direct contradiction.
    const byRoad = new Map<RoadId, number[]>();
    for (const { roadId, value } of system.measurements) byRoad.set(roadId, [...byRoad.get(roadId) ?? [], value]);
    const measurementConflicts = [...byRoad].filter(([, readings]) =>
      readings.some(value => Math.abs(value - readings[0]) > result.tolerance))
      .map(([roadId, readings]) => ({ roadIds: [roadId], detail: `${roadId} has readings ${readings.join(' and ')}` }));
    return {
      kind: 'contradiction', tolerance: result.tolerance,
      checks: substitute(system.network, known, result.tolerance),
      balance: { inflow, outflow, gap: outflow - inflow }, eliminatedRows, measurementConflicts,
    };
  }

  const values: Record<RoadId, number> = {};
  for (const id of system.columnRoadIds) {
    const value = result.roads[id].value;
    if (value !== null) values[id] = value;
  }
  if (result.algebraicStatus === 'unique') return { kind: 'unique', ...checked(result, values) };

  // Representative member of the family: the solver's particular solution, free roads = 0.
  const { particular } = result.solutionSpace!;
  system.unknownRoadIds.forEach((id, index) => { values[id] = particular[index] + 0; });
  return {
    kind: 'representative', ...checked(result, values),
    freeRoadIds: result.freeRoadIds, relations: result.invariantSums,
    nonNegative: Object.values(values).every(value => value >= -result.tolerance),
  };
}

export function formatFlow(value: number | null, tolerance = 1e-9) {
  if (value === null) return '?';
  const shown = Math.abs(value) <= tolerance ? 0 : value;
  return Number.isInteger(shown) ? String(shown) : shown.toFixed(2);
}
