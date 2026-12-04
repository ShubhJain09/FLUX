import { describe, expect, it } from 'vitest';
import { buildFoundationsMatrix, formatBoundary, formatEntry } from '../../src/features/landing/foundations/matrixPresentation';
import { buildLandingMatrixView } from '../../src/features/landing/model/views';

describe('foundations matrix presentation', () => {
  it('shows the engine incidence matrix in the approved reading order', () => {
    const matrix = buildFoundationsMatrix();
    expect(matrix.columns).toEqual(['n1', 'n2', 'c1', 'c2', 's1', 's2']);
    expect(matrix.rows).toEqual(['A', 'N', 'C', 'S', 'B']);
    // Every displayed value is the engine's value for the same (junction, road) pair.
    const engine = buildLandingMatrixView()!;
    matrix.rows.forEach((junction, r) => matrix.columns.forEach((road, c) => {
      expect(matrix.incidence[r]![c]).toBe(engine.incidence[engine.rowJunctionIds.indexOf(junction)]![engine.columnRoadIds.indexOf(road)]);
    }));
    expect(matrix.boundary).toEqual(matrix.rows.map(junction => engine.boundary[engine.rowJunctionIds.indexOf(junction)]));
  });

  it('derives captions and the rank sentence from the engine', () => {
    const matrix = buildFoundationsMatrix();
    expect(matrix.rowCaptions[0]).toBe('A: n1 + c1 + s1 = 900');
    expect(matrix.rowCaptions[1]).toBe('N: n2 − n1 = 0');
    expect(matrix.rowCaptions[4]).toBe('B: −n2 − c2 − s2 = −900');
    expect(matrix.columnCaptions[0]).toBe('n1 leaves A (+1) and enters N (−1).');
    expect(matrix.summary).toContain('Five equations, six unknowns, rank four: two independent measurements are needed');
    expect([formatEntry(1), formatEntry(-1), formatEntry(0), formatBoundary(-900)]).toEqual(['+1', '−1', '0', '−900']);
  });
});
