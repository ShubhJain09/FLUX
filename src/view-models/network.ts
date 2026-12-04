import {
  measurementCandidates, observability, sensorState, solveNetwork,
  type EquationSystem, type RoadId, type RoadResult, type SolveResult, type TrafficNetwork,
} from '../core/index';

export type RoadPresentation = RoadResult['status'] | 'synthetic' | 'conflict';

export function roadView(result: SolveResult, id: RoadId) {
  if (!result.valid || !Object.hasOwn(result.roads, id)) return null;
  const road = result.roads[id];
  const forced = result.feasibility.forcedByNonNegativity;
  const forcedValue = Object.hasOwn(forced, id) ? forced[id] : null;
  const conflicts = result.algebraicStatus === 'inconsistent' && road.status === 'measured' ||
    result.feasibility.violations.some(violation => 'roadId' in violation && violation.roadId === id);
  const source = result.equationSystem.known.get(id);
  const presentation: RoadPresentation = conflicts ? 'conflict' : source?.synthetic ? 'synthetic' : road.status;
  const value = road.value ?? forcedValue;
  return {
    id, ...road, forcedValue, presentation, measurement: source ?? null,
    label: value === null ? '?' : String(Math.abs(value) <= result.tolerance ? 0 : value),
  };
}

export function buildNetworkView(network: TrafficNetwork) {
  const result = solveNetwork(network);
  const roads = result.equationSystem?.columnRoadIds.flatMap(id => {
    const view = roadView(result, id);
    return view ? [view] : [];
  }) ?? [];
  const sensors = (result.equationSystem?.network.sensors ?? []).map(sensor => ({
    ...sensor, state: sensorState(sensor),
    evidenceLabel: !sensor.enabled && sensor.reading !== null ? 'last reading, inactive' : null,
  }));
  return {
    result, roads, sensors, observability: observability(result), candidates: measurementCandidates(result),
  };
}

export function buildMatrixView(system: EquationSystem | null) {
  return system ? {
    incidence: system.B, boundary: system.d, reducedCoefficients: system.A, rhs: system.b,
    rowJunctionIds: system.rowJunctionIds, columnRoadIds: system.columnRoadIds, unknownRoadIds: system.unknownRoadIds,
    measurementMatrix: system.measurementMatrix, measurements: system.measurements,
  } : null;
}

export function buildEvidenceView(result: SolveResult, roadId?: RoadId) {
  const equations = result.equations.filter(equation =>
    roadId === undefined || equation.terms.some(term => term.roadId === roadId),
  );
  const system = result.equationSystem;
  const coefficients = system?.B.map(row => row[system.columnRoadIds.indexOf(roadId ?? '')] ?? 0) ?? [];
  const steps = roadId === undefined ? result.steps : result.steps.filter(step => {
    if (step.kind === 'swap') {
      const relevant = coefficients[step.row] !== 0 || coefficients[step.with] !== 0;
      [coefficients[step.row], coefficients[step.with]] = [coefficients[step.with], coefficients[step.row]];
      return relevant;
    }
    const before = coefficients[step.row];
    coefficients[step.row] = step.kind === 'scale' ? before * step.factor : before + coefficients[step.from] * step.factor;
    return before !== 0 || coefficients[step.row] !== 0;
  });
  return {
    equations, steps, road: roadId === undefined ? null : roadView(result, roadId), matrix: buildMatrixView(result.equationSystem),
    measurements: system?.measurements.filter(measurement => roadId === undefined || roadId === measurement.roadId) ?? [],
    relations: result.invariantSums.filter(relation => roadId === undefined || relation.roadIds.includes(roadId)),
    residuals: result.residuals, measurementResiduals: result.measurementResiduals, maxResidual: result.maxResidual,
    tolerance: result.tolerance, rank: result.rank, augmentedRank: result.augmentedRank, systemRank: result.systemRank,
    unknownCount: result.unknownCount, nullity: result.nullity, feasibility: result.feasibility, issues: result.issues,
  };
}

export function buildStudioView(network: TrafficNetwork, selectedRoadId?: RoadId) {
  const view = buildNetworkView(network);
  return { ...view, evidence: buildEvidenceView(view.result, selectedRoadId) };
}
