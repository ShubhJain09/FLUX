import type { RowOperation } from '../algebra/rref';
import type { Measurement } from '../network/measurements';
import type { JunctionId, RoadId } from '../network/types';
import type { ValidationIssue } from '../network/validate';
import type { DisplayEquation, EquationSystem } from './equations';

export type AlgebraicStatus = 'unique' | 'infinite' | 'inconsistent';
export type RoadStatus = 'measured' | 'inferred' | 'unresolved';
export interface RoadResult {
  status: RoadStatus;
  value: number | null;
}
export interface InvariantSum {
  roadIds: RoadId[];
  sum: number;
}
export type Violation =
  | { kind: 'negative'; roadId: RoadId; value: number }
  | { kind: 'over-capacity'; roadId: RoadId; value: number; capacity: number }
  | (InvariantSum & { kind: 'negative-sum' });

export interface Feasibility {
  status: 'feasible' | 'violated' | 'not-established' | 'not-applicable';
  violations: Violation[];
  forcedByNonNegativity: Record<RoadId, number>;
}

export interface SolutionSpace {
  /** Coordinates are aligned with unknownRoadIds. Free variables are set to zero in this witness. */
  particular: number[];
  /** One vector per free column. These are directions, never observed traffic. */
  nullSpace: number[][];
}

export interface JunctionFlows {
  incoming: number | null;
  outgoing: number | null;
}

interface SolveEvidence {
  algebraicStatus: AlgebraicStatus | null;
  rank: number;
  augmentedRank: number;
  unknownCount: number;
  nullity: number | null;
  systemRank: number;
  systemAugmentedRank: number;
  redundantMeasurementCount: number;
  roads: Record<RoadId, RoadResult>;
  invariantSums: InvariantSum[];
  residuals: Record<JunctionId, number>;
  junctionFlows: Record<JunctionId, JunctionFlows>;
  measurementResiduals: { measurement: Measurement; residual: number }[];
  maxResidual: number | null;
  tolerance: number | null;
  feasibility: Feasibility;
  equations: DisplayEquation[];
  steps: RowOperation[];
  reducedMatrix: number[][];
  pivotRoadIds: RoadId[];
  freeRoadIds: RoadId[];
  solutionSpace: SolutionSpace | null;
}

export type SolveResult = SolveEvidence & (
  | { valid: true; issues: []; algebraicStatus: AlgebraicStatus; tolerance: number; equationSystem: EquationSystem }
  | { valid: false; issues: ValidationIssue[]; algebraicStatus: null; tolerance: null; equationSystem: null }
);
