import { coefficientTolerance } from '../../../core/algebra/rref';
import type { RoadId, SolveResult } from '../../../core/index';

export interface Relation {
  /** Terms with positive coefficients on the left, negative on the right, e.g. QS2 = SR3 + 600. */
  left: { roadId: RoadId; coefficient: number }[];
  right: { roadId: RoadId; coefficient: number }[];
  constant: number;
  text: string;
}

function term(roadId: RoadId, coefficient: number) {
  const size = Math.abs(coefficient);
  return Math.abs(size - 1) <= 1e-9 ? roadId : `${Number(size.toFixed(4))}·${roadId}`;
}

function formatConstant(value: number) {
  const rounded = Math.abs(value) < 1e-9 ? 0 : Number(value.toFixed(2));
  return String(Math.abs(rounded));
}

/**
 * What the readings DO pin down about an unresolved road: the row of the engine's reduced
 * echelon form that contains it. Each row says pivot + Σ c·free = rhs and holds for every
 * solution, so it is a true statement, not an estimate. The wording puts positive terms on one
 * side and negative terms on the other (handoff §5 humanRelation).
 */
export function relationFor(result: SolveResult, roadId: RoadId): Relation | null {
  if (!result.valid || result.algebraicStatus !== 'infinite') return null;
  if (result.roads[roadId]?.status !== 'unresolved') return null;
  const echelon = echelonRelation(result, roadId);
  // A relation with a nonzero total says more than one like s1 = s2. Prefer the engine's
  // invariant sums (e.g. c1 + s1 = 640) when the echelon row carries no constant or is longer.
  const sum = result.invariantSums.filter(relation => relation.roadIds.includes(roadId) && Math.abs(relation.sum) > result.tolerance)
    .sort((left, right) => left.roadIds.length - right.roadIds.length)[0];
  if (sum && (!echelon || echelon.constant === 0 || sum.roadIds.length < echelon.left.length + echelon.right.length)) {
    const left = [roadId, ...sum.roadIds.filter(id => id !== roadId)].map(id => ({ roadId: id, coefficient: 1 }));
    return { left, right: [], constant: sum.sum, text: `${left.map(entry => entry.roadId).join(' + ')} = ${sum.sum < 0 ? '−' : ''}${formatConstant(sum.sum)}` };
  }
  return echelon;
}

function echelonRelation(result: Extract<SolveResult, { valid: true }>, roadId: RoadId): Relation | null {
  const { unknownRoadIds } = result.equationSystem;
  const column = unknownRoadIds.indexOf(roadId);
  const width = unknownRoadIds.length;
  const row = result.reducedMatrix.slice(0, result.rank).find(candidate => Math.abs(candidate[column]) > coefficientTolerance);
  if (!row) return null;
  const terms = unknownRoadIds.flatMap((id, index) =>
    Math.abs(row[index]) > coefficientTolerance ? [{ roadId: id, coefficient: row[index] }] : []);
  // Orient so the selected road reads positively on the left.
  const sign = Math.sign(row[column]);
  const oriented = terms.map(entry => ({ ...entry, coefficient: entry.coefficient * sign }));
  let rhs = row[width] * sign;
  const left = oriented.filter(entry => entry.coefficient > 0);
  const right = oriented.filter(entry => entry.coefficient < 0).map(entry => ({ ...entry, coefficient: -entry.coefficient }));
  // left − right = rhs  →  left = right + rhs, or left + |rhs| = right when rhs is negative.
  let text: string;
  const leftText = left.map(entry => term(entry.roadId, entry.coefficient)).join(' + ');
  const rightText = right.map(entry => term(entry.roadId, entry.coefficient)).join(' + ');
  if (Math.abs(rhs) < 1e-9) {
    rhs = 0;
    text = right.length ? `${leftText} = ${rightText}` : `${leftText} = 0`;
  } else if (rhs > 0) {
    text = right.length ? `${leftText} = ${rightText} + ${formatConstant(rhs)}` : `${leftText} = ${formatConstant(rhs)}`;
  } else {
    text = right.length ? `${leftText} + ${formatConstant(rhs)} = ${rightText}` : `${leftText} = −${formatConstant(rhs)}`;
  }
  return { left, right, constant: rhs, text };
}
