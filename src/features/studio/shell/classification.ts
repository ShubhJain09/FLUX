import { formatFlow } from '../model/verification';
import type { StudioDerived } from '../state/studioView';

export type ClassificationTone = 'neutral' | 'determined' | 'unresolved' | 'conflict';

/**
 * The solution classification (PS-08): one unmistakable title plus a one-line reason. The title
 * names the algebraic outcome; "Physically infeasible" is kept separate from "No solution" so a
 * unique-but-negative answer is never presented as observed traffic.
 */
export function classify(derived: StudioDerived): { tone: ClassificationTone; title: string; detail: string } {
  const { result, observability, verification } = derived;
  const fmt = (value: number) => formatFlow(value, result.tolerance ?? undefined).replace('-', '−');
  switch (derived.headline) {
    case 'empty':
      return { tone: 'neutral', title: 'Empty network', detail: 'Add junctions, connect them with directed roads, then enter readings.' };
    case 'invalid':
      return { tone: 'conflict', title: 'Input needs attention',
        detail: `The network cannot be solved yet: ${result.issues.map(issue => `${issue.code.replaceAll('-', ' ')} (${issue.id})`).join(', ')}.` };
    case 'unique':
      return { tone: 'determined', title: 'Exactly one solution',
        detail: `Every road is determined: ${observability.measured.length} measured, ${observability.inferred.length} calculated.` };
    case 'infinite': {
      const relation = result.invariantSums[0];
      return { tone: 'unresolved', title: 'Multiple possible solutions',
        detail: `${observability.unresolved.length} roads cannot be determined. `
          + (relation ? `They only satisfy ${relation.roadIds.join(' + ')} = ${fmt(relation.sum)}. ` : '')
          + 'FLUX will not guess the split.' };
    }
    case 'inconsistent': {
      const gap = verification.kind === 'contradiction' ? verification.balance : null;
      return { tone: 'conflict', title: 'No solution',
        detail: gap && Math.abs(gap.gap) > (result.tolerance ?? 0)
          ? `${fmt(gap.inflow)} veh/h enter but ${fmt(gap.outflow)} leave. Conservation cannot hold at every junction.`
          : 'These readings contradict the conservation equations. No flow assignment satisfies them all.' };
    }
    case 'infeasible': {
      const negative = result.feasibility.violations.find(violation => violation.kind === 'negative');
      return { tone: 'conflict', title: 'Physically infeasible',
        detail: negative
          ? `Algebra gives one answer, but it forces ${negative.roadId} = ${fmt(negative.value)} veh/h. Flow on a directed road cannot be negative.`
          : 'Algebra gives one answer, but a determined flow breaks a physical bound (negative or over capacity).' };
    }
  }
}
