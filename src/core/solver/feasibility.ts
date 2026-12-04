import { nonNegativeCutEvidence } from './nonNegativeCuts';
import type { Feasibility, InvariantSum, SolveResult, Violation } from './result';

export function checkFeasibility(result: Extract<SolveResult, { valid: true }>): {
  feasibility: Feasibility; boundEvidence: InvariantSum[];
} | null {
  const { algebraicStatus, equationSystem, roads, tolerance, invariantSums } = result;
  if (algebraicStatus === 'inconsistent') {
    return { feasibility: { status: 'not-applicable', violations: [], forcedByNonNegativity: {} }, boundEvidence: [] };
  }

  const violations: Violation[] = [];
  const forced = new Map<string, number>();
  const boundEvidence: InvariantSum[] = [];
  for (const { id, capacity } of equationSystem.network.roads) {
    const { value } = roads[id];
    if (value === null) continue;
    if (value < -tolerance) violations.push({ kind: 'negative', roadId: id, value });
    if (capacity != null && value - capacity > tolerance) {
      violations.push({ kind: 'over-capacity', roadId: id, value, capacity });
    }
  }

  function examine(relation: InvariantSum) {
    if (relation.sum < -tolerance) violations.push({ ...relation, kind: 'negative-sum' });
    else if (Math.abs(relation.sum) <= tolerance) relation.roadIds.forEach(id => forced.set(id, 0));
  }
  invariantSums.forEach(examine);
  if (algebraicStatus === 'infinite') {
    const cuts = nonNegativeCutEvidence(equationSystem, roads, tolerance);
    if (!cuts) return null;
    const { negative, zero } = cuts;
    if (negative && !violations.some(violation => violation.kind === 'negative-sum' &&
        violation.roadIds.length === negative.roadIds.length &&
        violation.roadIds.every((id, index) => id === negative.roadIds[index]))) boundEvidence.push(negative);
    boundEvidence.push(...zero.filter(cut => cut.roadIds.some(id => !forced.has(id))));
    boundEvidence.forEach(examine);
  }

  return {
    feasibility: {
      status: violations.length ? 'violated' : algebraicStatus === 'unique' ? 'feasible' : 'not-established',
      violations, forcedByNonNegativity: Object.fromEntries(forced),
    },
    boundEvidence,
  };
}
