import { coefficientTolerance, reduceRows } from '../algebra/rref';
import type { TrafficNetwork } from '../network/types';
import type { ValidationIssue } from '../network/validate';
import { invariantRelations } from '../observability/relations';
import { buildEquations, NetworkValidationError, type EquationSystem } from './equations';
import { checkFeasibility } from './feasibility';
import type { Feasibility, JunctionFlows, RoadResult, SolveResult } from './result';

const relativeFlowTolerance = 1e-9;

function invalid(issues: ValidationIssue[]): SolveResult {
  return {
    valid: false, issues, algebraicStatus: null, rank: 0, augmentedRank: 0, unknownCount: 0, nullity: null,
    systemRank: 0, systemAugmentedRank: 0, redundantMeasurementCount: 0, roads: {}, residuals: {}, junctionFlows: {}, measurementResiduals: [],
    maxResidual: null, tolerance: null, equations: [], steps: [], equationSystem: null, invariantSums: [],
    feasibility: { status: 'not-applicable', violations: [], forcedByNonNegativity: {} }, reducedMatrix: [],
    pivotRoadIds: [], freeRoadIds: [], solutionSpace: null,
  };
}

function junctionTotals(
  system: EquationSystem, roads: ReadonlyMap<string, RoadResult>, consistent: boolean,
): Record<string, JunctionFlows> {
  return Object.fromEntries(system.equations.map((equation, index) => {
    const junction = system.network.junctions[index];

    function total(coefficient: 1 | -1, boundary: number) {
      if (!consistent) return null;
      let amount = boundary;
      for (const term of equation.terms) {
        if (term.coefficient !== coefficient) continue;
        const flow = roads.get(term.roadId)!.value;
        if (flow === null) return null;
        amount += flow;
      }
      return Number.isFinite(amount) ? amount : null;
    }

    return [junction.id, { incoming: total(-1, junction.externalInflow), outgoing: total(1, junction.externalOutflow) }];
  }));
}

function flowTolerance(system: EquationSystem) {
  let scale = 1;
  for (const { externalInflow, externalOutflow } of system.network.junctions) {
    scale = Math.max(scale, externalInflow, externalOutflow);
  }
  for (const { value } of system.measurements) scale = Math.max(scale, value);
  for (const rhs of system.b) scale = Math.max(scale, Math.abs(rhs));
  return relativeFlowTolerance * scale;
}

/** tolerance overrides the absolute flow tolerance in vehicles/hour. */
export function solveNetwork(network: TrafficNetwork, { tolerance }: { tolerance?: number } = {}): SolveResult {
  let system: EquationSystem;
  try {
    system = buildEquations(network);
  } catch (error) {
    if (error instanceof NetworkValidationError) return invalid(error.issues);
    throw error;
  }
  if (tolerance !== undefined && (!Number.isFinite(tolerance) || tolerance <= 0)) {
    return invalid([{ code: 'invalid-tolerance', entity: 'network', id: network.id, field: 'tolerance' }]);
  }
  tolerance ??= flowTolerance(system);

  const { A, b, B, unknownRoadIds, measuredRoadIds, columnRoadIds, rowJunctionIds, measurements, known } = system;
  const unknownCount = unknownRoadIds.length;
  const { matrix, pivots, free, steps } = reduceRows(A, unknownCount, b);
  const rank = pivots.length;
  const particular = unknownRoadIds.map(() => 0);
  pivots.forEach((column, row) => { particular[column] = matrix[row][unknownCount] + 0; });
  const residualValues = A.map((row, index) =>
    row.reduce((sum, coefficient, column) => sum + coefficient * particular[column], -b[index]));
  const measurementResiduals = measurements.map(measurement => ({
    measurement, residual: known.get(measurement.roadId)!.value - measurement.value,
  }));

  const dependentRhs = matrix.slice(rank).map(row => row[unknownCount]);
  const residuals = Object.fromEntries(rowJunctionIds.map((id, index) => [id, residualValues[index]]));
  const partitionResidual = [...residualValues, ...dependentRhs].reduce(
    (max, residual) => Math.max(max, Math.abs(residual)), 0,
  );
  const maxResidual = measurementResiduals.reduce(
    (max, { residual }) => Math.max(max, Math.abs(residual)), partitionResidual,
  );
  if (!Number.isFinite(maxResidual) || !particular.every(Number.isFinite)) {
    return invalid([{ code: 'numeric-range', entity: 'network', id: network.id, field: 'residuals' }]);
  }

  const algebraicStatus = maxResidual > tolerance ? 'inconsistent' : free.length ? 'infinite' : 'unique';
  const nullSpace = algebraicStatus === 'inconsistent' ? [] : free.map(freeColumn => {
    const vector = unknownRoadIds.map(() => 0);
    vector[freeColumn] = 1;
    pivots.forEach((column, row) => { vector[column] = 0 - matrix[row][freeColumn]; });
    return vector;
  });
  const roadResults = new Map<string, RoadResult>(
    measuredRoadIds.map(id => [id, { status: 'measured', value: known.get(id)!.value }]),
  );
  for (const [index, id] of unknownRoadIds.entries()) {
    const determined = algebraicStatus !== 'inconsistent' &&
      nullSpace.every(vector => Math.abs(vector[index]) <= coefficientTolerance);
    roadResults.set(id, determined ? { status: 'inferred', value: particular[index] }
      : { status: 'unresolved', value: null });
  }

  const systemRank = rank + measuredRoadIds.length;
  const incidenceRank = reduceRows(B, columnRoadIds.length).pivots.length;
  const feasibility: Feasibility = { status: 'not-applicable', violations: [], forcedByNonNegativity: {} };
  const result: Extract<SolveResult, { valid: true }> = {
    valid: true, issues: [], algebraicStatus, rank,
    augmentedRank: rank + Number(partitionResidual > tolerance),
    systemAugmentedRank: systemRank + Number(algebraicStatus === 'inconsistent'),
    unknownCount, nullity: algebraicStatus === 'inconsistent' ? null : free.length, systemRank,
    redundantMeasurementCount: measurements.length - (systemRank - incidenceRank),
    roads: Object.fromEntries(columnRoadIds.map(id => [id, roadResults.get(id)!])),
    invariantSums: [], residuals, measurementResiduals, maxResidual, tolerance, feasibility,
    junctionFlows: junctionTotals(system, roadResults, algebraicStatus !== 'inconsistent'),
    equations: system.equations, steps, equationSystem: system, reducedMatrix: matrix,
    pivotRoadIds: pivots.map(column => unknownRoadIds[column]), freeRoadIds: free.map(column => unknownRoadIds[column]),
    solutionSpace: algebraicStatus === 'inconsistent' ? null : { particular, nullSpace },
  };
  const relations = invariantRelations(result);
  const physical = checkFeasibility({ ...result, invariantSums: relations });
  if (!physical) return invalid([{ code: 'numeric-range', entity: 'network', id: network.id, field: 'feasibility' }]);
  return { ...result, invariantSums: [...relations, ...physical.boundEvidence], feasibility: physical.feasibility };
}
