import type { JunctionId, RoadId, SolveResult, TrafficNetwork, Violation } from '../../../core/index';
import { formatFlow, type SubstitutedTerm } from '../model/verification';

/**
 * Text helpers shared by the inspector and the verification drawer. They only format numbers the
 * engine produced; nothing here computes a traffic value.
 */
const MINUS = '−';

export function withMinus(text: string) {
  return text.replace(/-/g, MINUS);
}

/** A flow value for display: "?" when unknown, U+2212 for negatives, tolerance-sized values as 0. */
export function flowText(value: number | null, tolerance?: number | null) {
  return withMinus(formatFlow(value, tolerance ?? undefined));
}

/** A matrix coefficient or row-operation factor, kept short but never rounded to a misleading integer. */
export function numberText(value: number) {
  if (Math.abs(value) <= 1e-12) return '0';
  if (Number.isInteger(value)) return withMinus(String(value));
  return withMinus(String(Number(value.toPrecision(4))));
}

/** Small magnitudes such as a tolerance or residual, e.g. "9.50e−7". */
export function scientificText(value: number) {
  return value === 0 ? '0' : withMinus(value.toExponential(2));
}

/**
 * Both sides of a junction's ORIGINAL conservation equation, incoming = outgoing. External inflow
 * is an incoming term and external outflow an outgoing term. `valueOf` decides what is known.
 */
export function junctionSides(
  network: TrafficNetwork, junctionId: JunctionId, valueOf: (roadId: RoadId) => number | null,
) {
  const junction = network.junctions.find(({ id }) => id === junctionId);
  const incoming: SubstitutedTerm[] = [];
  const outgoing: SubstitutedTerm[] = [];
  if (!junction) return { incoming, outgoing };
  if (junction.externalInflow) incoming.push({ roadId: null, symbol: 'in', value: junction.externalInflow });
  for (const road of network.roads) {
    if (road.targetId === junctionId) incoming.push({ roadId: road.id, symbol: road.id, value: valueOf(road.id) });
    if (road.sourceId === junctionId) outgoing.push({ roadId: road.id, symbol: road.id, value: valueOf(road.id) });
  }
  if (junction.externalOutflow) outgoing.push({ roadId: null, symbol: 'out', value: junction.externalOutflow });
  return { incoming, outgoing };
}

/** "in 900 + r1" — boundary flows carry their number, roads stay symbols. */
export function symbolicSide(terms: readonly SubstitutedTerm[]) {
  if (!terms.length) return '0';
  return terms.map(term => term.roadId === null ? `${term.symbol} ${flowText(term.value)}` : term.symbol).join(' + ');
}

/** "900 + 260" — known values substituted; unknown roads remain as their symbol. */
export function substitutedSide(terms: readonly SubstitutedTerm[], tolerance?: number | null) {
  if (!terms.length) return '0';
  return terms.map(term => {
    if (term.value === null) return term.symbol;
    const text = flowText(term.value, tolerance);
    // Parenthesise negatives so "700 + (−60)" never reads as subtraction of a positive flow.
    return text.startsWith(MINUS) ? `(${text})` : text;
  }).join(' + ');
}

/** "900 − n1 − c1" from constant + Σ coefficient × symbol. */
export function linearText(constant: number, terms: readonly { symbol: string; coefficient: number }[]) {
  const parts: string[] = [];
  if (constant !== 0 || !terms.length) parts.push(numberText(constant));
  for (const { symbol, coefficient } of terms) {
    const magnitude = Math.abs(coefficient);
    const body = magnitude === 1 ? symbol : `${numberText(magnitude)}×${symbol}`;
    if (!parts.length) parts.push(coefficient < 0 ? `${MINUS}${body}` : body);
    else parts.push(`${coefficient < 0 ? MINUS : '+'} ${body}`);
  }
  return parts.join(' ');
}

export function relationText(relation: { roadIds: readonly RoadId[]; sum: number }, tolerance?: number | null) {
  return `${relation.roadIds.join(' + ')} = ${flowText(relation.sum, tolerance)}`;
}

export function algebraicLabel(status: SolveResult['algebraicStatus']) {
  switch (status) {
    case 'unique': return 'Exactly one solution';
    case 'infinite': return 'Multiple solutions';
    case 'inconsistent': return 'No solution';
    default: return 'Not solved';
  }
}

export function violationText(violation: Violation, tolerance?: number | null) {
  switch (violation.kind) {
    case 'negative':
      return `${violation.roadId} = ${flowText(violation.value, tolerance)} veh/h is negative`;
    case 'over-capacity':
      return `${violation.roadId} = ${flowText(violation.value, tolerance)} veh/h exceeds its capacity of ${flowText(violation.capacity)}`;
    case 'negative-sum':
      return `${relationText(violation, tolerance)} leaves less than nothing for those roads`;
  }
}

export function feasibilityText(result: SolveResult) {
  const { status, violations } = result.feasibility;
  switch (status) {
    case 'feasible': return 'Physically feasible: every flow is non-negative (and within any configured capacity).';
    case 'violated':
      return `Physically impossible: ${violations.map(violation => violationText(violation, result.tolerance)).join('; ')}.`;
    case 'not-established': return 'Physical feasibility not established: the open split could still be valid or not.';
    case 'not-applicable': return 'Feasibility does not apply: no flow assignment satisfies the equations.';
  }
}
