import type { RowOperation, SolveResult } from '../../../core/index';
import { numberText } from '../inspector/equationText';
import styles from './VerifyPanel.module.css';

type ValidResult = Extract<SolveResult, { valid: true }>;

const SHOWN_STEPS = 12;

function Matrix({ caption, rowLabels, columnLabels, rows, pivotColumns, rhsLabel }: {
  caption: string;
  rowLabels: string[];
  columnLabels: string[];
  rows: number[][];
  pivotColumns?: ReadonlySet<number>;
  rhsLabel: string;
}) {
  return (
    <div className={styles.tableWrap}>
      <table className={`${styles.table} ${styles.matrix}`}>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col"><span className={styles.visuallyHidden}>Row</span></th>
            {columnLabels.map((label, index) => {
              const pivot = pivotColumns?.has(index) ?? false;
              return (
                <th key={label} scope="col" className={`${styles.num} ${pivot ? styles.pivot : ''}`}
                  aria-label={pivot ? `${label}, pivot column` : label}>
                  {label}{pivot ? '•' : ''}
                </th>
              );
            })}
            <th scope="col" className={styles.num}>| {rhsLabel}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowLabels[rowIndex]}>
              <th scope="row">{rowLabels[rowIndex]}</th>
              {row.map((value, column) => (
                <td key={column} className={styles.num}>{column === columnLabels.length ? `| ${numberText(value)}` : numberText(value)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function stepText(step: RowOperation) {
  switch (step.kind) {
    case 'swap': return `Swap R${step.row + 1} ↔ R${step.with + 1}`;
    case 'scale': return `R${step.row + 1} ← ${numberText(step.factor)} × R${step.row + 1}`;
    case 'add': return `R${step.row + 1} ← R${step.row + 1} ${step.factor < 0 ? '−' : '+'} ${numberText(Math.abs(step.factor))} × R${step.from + 1}`;
  }
}

/** The linear algebra behind the verdict, behind progressive disclosure so the drawer stays readable. */
export function MatrixDetails({ result }: { result: ValidResult }) {
  const system = result.equationSystem;
  const unknownIndex = new Map(system.unknownRoadIds.map((id, index) => [id, index]));
  const pivotColumns = new Set(result.pivotRoadIds.map(id => unknownIndex.get(id)!));
  return (
    <section className={styles.section} aria-label="Linear algebra details">
      <details className={styles.details}>
        <summary>Coefficient matrix B and boundary vector d</summary>
        <p className={styles.text}>
          B x = d. Each row is a junction; each column is a road: +1 if the road leaves the junction, −1 if it enters.
          d = external inflow − external outflow.
        </p>
        <Matrix caption="Incidence matrix [B | d]" rowLabels={system.rowJunctionIds} columnLabels={system.columnRoadIds}
          rows={system.B.map((row, index) => [...row, system.d[index]])} rhsLabel="d" />
      </details>
      <details className={styles.details}>
        <summary>Reduced system [A | b] over the unknowns</summary>
        <p className={styles.text}>
          Measured roads ({system.measuredRoadIds.join(', ') || 'none'}) move to the right-hand side as known values,
          leaving only the unknown roads as columns.
        </p>
        <Matrix caption="Augmented matrix [A | b]" rowLabels={system.rowJunctionIds} columnLabels={system.unknownRoadIds}
          rows={system.A.map((row, index) => [...row, system.b[index]])} rhsLabel="b" />
      </details>
      <details className={styles.details}>
        <summary>Row-reduced echelon form</summary>
        <p className={styles.text}>Pivot columns are marked •. A row reading 0 = k with k ≠ 0 means no solution.</p>
        <Matrix caption="Reduced row echelon form of [A | b]" rowLabels={result.reducedMatrix.map((_, index) => `R${index + 1}`)}
          columnLabels={system.unknownRoadIds} rows={result.reducedMatrix} pivotColumns={pivotColumns} rhsLabel="b" />
      </details>
      <details className={styles.details}>
        <summary>Rank and free variables</summary>
        <ul className={styles.equations} aria-label="Rank summary">
          <li>rank(A) = {result.rank}</li>
          <li>rank([A | b]) = {result.augmentedRank}</li>
          <li>unknowns n = {result.unknownCount}</li>
          <li>full system rank (junction equations + readings, all {result.equationSystem?.columnRoadIds.length ?? 0} roads) = {result.systemRank}</li>
          <li>nullity = {result.nullity ?? '— (no solution)'}</li>
          <li>pivots: {result.pivotRoadIds.join(', ') || 'none'}</li>
          <li>free: {result.freeRoadIds.join(', ') || 'none'}</li>
        </ul>
        <p className={styles.text}>
          rank(A) = rank([A | b]) = n gives exactly one solution; rank(A) = rank([A | b]) &lt; n gives
          multiple; rank(A) &lt; rank([A | b]) gives none.
        </p>
      </details>
      <details className={styles.details}>
        <summary>Elimination steps ({result.steps.length})</summary>
        <ol className={styles.equations}>
          {result.steps.slice(0, SHOWN_STEPS).map((step, index) => <li key={index}>{index + 1}. {stepText(step)}</li>)}
        </ol>
        {result.steps.length > SHOWN_STEPS && (
          <p className={`${styles.text} ${styles.muted}`}>Showing the first {SHOWN_STEPS} of {result.steps.length} row operations.</p>
        )}
      </details>
    </section>
  );
}
