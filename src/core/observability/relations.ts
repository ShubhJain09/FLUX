import { coefficientTolerance } from '../algebra/rref';
import type { RoadId } from '../network/types';
import type { InvariantSum, SolveResult } from '../solver/result';

/** Finds inclusion-minimal unit-weight sums over unresolved roads, for display. */
export function invariantRelations(result: SolveResult, { maxTerms = 3 } = {}): InvariantSum[] {
  if (!Number.isSafeInteger(maxTerms) || maxTerms < 1) throw new RangeError('maxTerms must be a positive integer');
  if (!result.solutionSpace || !result.equationSystem) return [];
  const { particular, nullSpace } = result.solutionSpace;
  const { unknownRoadIds } = result.equationSystem;
  const unresolved = unknownRoadIds.flatMap((id, index) => result.roads[id].status === 'unresolved' ? [index] : []);
  const found: { columns: number[]; relation: InvariantSum }[] = [];

  function visit(start: number, termsLeft: number, columns: number[]) {
    if (termsLeft === 0) {
      if (found.some(entry => entry.columns.every(column => columns.includes(column)))) return;
      if (!nullSpace.every(vector => Math.abs(columns.reduce((sum, column) =>
        sum + vector[column], 0)) <= coefficientTolerance)) return;
      const roadIds: RoadId[] = columns.map(column => unknownRoadIds[column]);
      const sum = columns.reduce((total, column) => total + particular[column], 0);
      if (Number.isFinite(sum)) found.push({ columns, relation: { roadIds, sum } });
      return;
    }
    for (let index = start; index <= unresolved.length - termsLeft; index++) {
      visit(index + 1, termsLeft - 1, [...columns, unresolved[index]]);
    }
  }

  for (let size = 2; size <= Math.min(maxTerms, unresolved.length); size++) visit(0, size, []);
  return found.map(entry => entry.relation);
}
