import { buildLandingMatrixView, buildMovementView } from '../model/views';
import { JUNCTIONS, ROADS } from '../networkGeometry';

// Pure presentation of the demonstration network as A x = b. Every number comes from the engine:
// the incidence matrix B, the boundary vector d and the rank of the unmeasured system.

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const word = (value: number) => WORDS[value] ?? String(value);
const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Signed matrix entry as displayed: +1, −1 or 0 (true minus sign). */
export function formatEntry(value: number): string {
  if (value === 0) return '0';
  return value > 0 ? `+${value}` : `−${Math.abs(value)}`;
}

/** Boundary value without a leading plus, as in the approved table. */
export function formatBoundary(value: number): string {
  return value < 0 ? `−${Math.abs(value)}` : String(value);
}

export function buildFoundationsMatrix() {
  const matrix = buildLandingMatrixView();
  if (!matrix) throw new Error('The landing network failed validation.');
  const unmeasured = buildMovementView('model').result;
  // The engine orders ids deterministically (alphabetically); the approved table reads in corridor order
  // (n1 n2 c1 c2 s1 s2) with junctions A N C S B. Reorder for display only; every value stays the engine's.
  const columnOrder: string[] = ROADS.map(road => road.id).filter(id => matrix.columnRoadIds.includes(id));
  const rowOrder: string[] = JUNCTIONS.map(junction => junction.id).filter(id => matrix.rowJunctionIds.includes(id));
  const columnIndex = columnOrder.map(id => matrix.columnRoadIds.indexOf(id));
  const rowIndex = rowOrder.map(id => matrix.rowJunctionIds.indexOf(id));
  const incidence = rowIndex.map(r => columnIndex.map(c => matrix.incidence[r]![c]!));
  const boundary = rowIndex.map(r => matrix.boundary[r]!);
  const rows = rowOrder;
  const columns = columnOrder;

  const rowCaptions = rows.map((junction, r) => {
    const terms = columns.map((road, c) => ({ road, sign: incidence[r]![c]! })).filter(term => term.sign !== 0);
    // Positive terms first, matching the approved reading ("n2 − n1 = 0", "−n2 − c2 − s2 = −900").
    const ordered = [...terms.filter(term => term.sign > 0), ...terms.filter(term => term.sign < 0)];
    const text = ordered.map((term, index) => index === 0 ? `${term.sign < 0 ? '−' : ''}${term.road}` : `${term.sign < 0 ? '−' : '+'} ${term.road}`).join(' ');
    return `${junction}: ${text} = ${formatBoundary(boundary[r]!)}`;
  });

  const columnCaptions = columns.map((road, c) => {
    const from = rows[incidence.findIndex(row => row[c]! > 0)];
    const to = rows[incidence.findIndex(row => row[c]! < 0)];
    return `${road} leaves ${from} (+1) and enters ${to} (−1).`;
  });

  const equations = rows.length;
  const unknowns = unmeasured.unknownCount;
  const rank = unmeasured.rank;
  const needed = unknowns - rank;
  const summary = `Each row is a junction, each column a road. A road leaving a junction is +1, a road entering it is −1. ${capitalise(word(equations))} equations, ${word(unknowns)} unknowns, rank ${word(rank)}: ${word(needed)} independent measurement${needed === 1 ? ' is' : 's are'} needed before every road has one answer.`;

  return { rows, columns, incidence, boundary, rowCaptions, columnCaptions, summary };
}
