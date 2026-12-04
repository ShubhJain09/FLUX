export type RowOperation =
  | { kind: 'swap'; row: number; with: number }
  | { kind: 'scale'; row: number; factor: number }
  | { kind: 'add'; row: number; from: number; factor: number };

/** Incidence coefficients are dimensionless. A flow-scale epsilon would erase pivots on large networks. */
export const coefficientTolerance = 1e-12;

export function reduceRows(
  coefficients: readonly (readonly number[])[], columnCount: number, rhs?: readonly number[],
) {
  const matrix = coefficients.map((row, index) => rhs ? [...row, rhs[index]] : [...row]);
  const pivots: number[] = [];
  const steps: RowOperation[] = [];
  for (let column = 0; column < columnCount && pivots.length < matrix.length; column++) {
    const row = pivots.length;
    let best = row;
    for (let candidate = row + 1; candidate < matrix.length; candidate++) {
      if (Math.abs(matrix[candidate][column]) > Math.abs(matrix[best][column])) best = candidate;
    }
    if (Math.abs(matrix[best][column]) <= coefficientTolerance) continue;
    if (best !== row) {
      [matrix[best], matrix[row]] = [matrix[row], matrix[best]];
      if (rhs) steps.push({ kind: 'swap', row, with: best });
    }

    const pivot = matrix[row];
    if (pivot[column] !== 1) {
      const factor = 1 / pivot[column];
      matrix[row] = pivot.map(value => value * factor);
      if (rhs) steps.push({ kind: 'scale', row, factor });
    }
    for (const [target, values] of matrix.entries()) {
      const factor = -values[column];
      if (target === row || Math.abs(factor) <= coefficientTolerance) continue;
      matrix[target] = values.map((value, index) => value + factor * matrix[row][index]);
      if (rhs) steps.push({ kind: 'add', row: target, from: row, factor });
    }
    pivots.push(column);
  }
  const pivotSet = new Set(pivots);
  const free = Array.from({ length: columnCount }, (_, index) => index).filter(index => !pivotSet.has(index));
  return { matrix, pivots, free, steps };
}
