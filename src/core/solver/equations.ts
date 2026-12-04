import { activeMeasurements, type Measurement } from '../network/measurements';
import { byId, type JunctionId, type RoadId, type TrafficNetwork } from '../network/types';
import { validateNetwork, type ValidationIssue } from '../network/validate';

export interface DisplayEquation {
  junctionId: JunctionId;
  boundary: number;
  rhs: number;
  knownNetFlow: number;
  terms: { roadId: RoadId; coefficient: 1 | -1; knownValue: number | null }[];
}

export interface EquationSystem {
  network: TrafficNetwork;
  rowJunctionIds: JunctionId[];
  columnRoadIds: RoadId[];
  unknownRoadIds: RoadId[];
  measuredRoadIds: RoadId[];
  B: number[][];
  d: number[];
  A: number[][];
  b: number[];
  /** One row per active reading, aligned with columnRoadIds. */
  measurementMatrix: number[][];
  measurements: Measurement[];
  known: ReadonlyMap<RoadId, Measurement>;
  equations: DisplayEquation[];
}

export class NetworkValidationError extends Error {
  constructor(readonly issues: ValidationIssue[]) {
    super('Cannot construct equations for invalid network inputs.');
    this.name = 'NetworkValidationError';
  }
}

/** Columns and rows are sorted by ID, independent of layout and input array order. */
export function buildEquations(input: TrafficNetwork): EquationSystem {
  const issues = validateNetwork(input);
  if (issues.length) throw new NetworkValidationError(issues);
  const junctions = byId(input.junctions).map(junction => ({ ...junction }));
  const roads = byId(input.roads).map(road => ({ ...road }));
  const sensors = byId(input.sensors ?? []).map(sensor => ({ ...sensor }));
  const network = { id: input.id, junctions, roads, sensors };
  const measurements = activeMeasurements(network);
  const known = new Map<RoadId, Measurement>();
  for (const measurement of measurements) {
    if (!known.has(measurement.roadId)) known.set(measurement.roadId, measurement);
  }

  const equations = junctions.map(junction => {
    const boundary = junction.externalInflow - junction.externalOutflow;
    const terms = roads.flatMap(({ id, sourceId, targetId }): DisplayEquation['terms'] => {
      if (sourceId !== junction.id && targetId !== junction.id) return [];
      return [{ roadId: id, coefficient: sourceId === junction.id ? 1 : -1, knownValue: known.get(id)?.value ?? null }];
    });
    const rhs = terms.reduce((value, term) => value - term.coefficient * (term.knownValue ?? 0), boundary);
    return { junctionId: junction.id, boundary, rhs, knownNetFlow: boundary - rhs, terms };
  });
  const B = equations.map(({ terms }) => {
    const coefficients = new Map(terms.map(term => [term.roadId, term.coefficient]));
    return roads.map(({ id }) => coefficients.get(id) ?? 0);
  });
  const columnRoadIds = roads.map(({ id }) => id);
  const unknownRoadIds = columnRoadIds.filter(id => !known.has(id));
  const unknownColumns = columnRoadIds.flatMap((id, index) => known.has(id) ? [] : [index]);
  const b = equations.map(({ rhs }) => rhs);
  if (equations.some(equation => !Number.isFinite(equation.rhs) || !Number.isFinite(equation.knownNetFlow))) {
    throw new NetworkValidationError([{ code: 'numeric-range', entity: 'network', id: input.id, field: 'b' }]);
  }
  return {
    network, rowJunctionIds: junctions.map(({ id }) => id), columnRoadIds, unknownRoadIds,
    measuredRoadIds: columnRoadIds.filter(id => known.has(id)),
    B, d: equations.map(({ boundary }) => boundary), A: B.map(row => unknownColumns.map(index => row[index])),
    b, measurementMatrix: measurements.map(({ roadId }) => columnRoadIds.map(id => Number(id === roadId))),
    measurements, known, equations,
  };
}
