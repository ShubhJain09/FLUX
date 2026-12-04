import { useMemo, useState } from 'react';
import { SectionHeader } from '../layout/SectionHeader';
import { buildFoundationsMatrix, formatBoundary, formatEntry } from './matrixPresentation';
import styles from './Foundations.module.css';

const PRINCIPLES = [
  { term: 'Graph theory', body: 'A road network is a directed graph. Junctions are nodes, roads are edges with a direction of travel.', formula: 'G = (V, E)' },
  { term: 'Conservation', body: 'In steady state, what flows into a junction flows out. Each junction contributes one linear equation.', formula: 'Σ in = Σ out' },
  { term: 'Linear algebra', body: 'The equations stack into a matrix. Measured roads move to the right-hand side; the rest are unknowns.', formula: 'A x = b' },
  { term: 'Observability', body: 'The rank of the system says how many unknowns are fixed. Each missing rank is a freedom no algorithm can guess away.', formula: 'rank A = n ⇒ unique' },
] as const;

type Focus = { kind: 'row' | 'column'; index: number } | null;

export function Foundations() {
  const matrix = useMemo(() => buildFoundationsMatrix(), []);
  const [focus, setFocus] = useState<Focus>(null);
  const isRow = (r: number) => focus?.kind === 'row' && focus.index === r;
  const isColumn = (c: number) => focus?.kind === 'column' && focus.index === c;
  const caption = focus === null ? 'Hover or focus a road or junction.'
    : focus.kind === 'row' ? matrix.rowCaptions[focus.index] : matrix.columnCaptions[focus.index];
  const clear = (kind: 'row' | 'column') => setFocus(current => current?.kind === kind ? null : current);

  return (
    <section id="foundations" className={styles.section} data-component="Foundations" aria-labelledby="foundations-title">
      <div className="flux-container">
        <SectionHeader number="05" kicker="Methodology" title="No guesswork. Just relationships." titleId="foundations-title" titleBasis="600px" titleMax="1000px" />

        <ol className={styles.principles}>
          {PRINCIPLES.map((item, index) => (
            <li key={item.term} className={styles.principle}>
              <span className={styles.principleNumber}>0{index + 1}</span>
              <span className={styles.term}>{item.term}</span>
              <span className={styles.body}>{item.body}</span>
              <span className={styles.formula}>{item.formula}</span>
            </li>
          ))}
        </ol>

        <div className={styles.matrixBlock} data-component="IncidenceMatrix">
          <div className={styles.matrixCopy}>
            <p className={styles.label}>The demonstration network as A x = b</p>
            <p className={styles.matrixLede}>{matrix.summary}</p>
            <p className={styles.caption} aria-live="polite">{caption}</p>
          </div>
          <div className={styles.matrixScroll}>
            <table className={styles.matrix}>
              <caption className={styles.visuallyHidden}>Incidence matrix of the demonstration network with boundary flows b</caption>
              <thead>
                <tr>
                  <td className={styles.corner} />
                  {matrix.columns.map((road, c) => (
                    <th key={road} scope="col">
                      <button type="button" className={styles.columnHead} data-on={isColumn(c) || undefined}
                        onMouseEnter={() => setFocus({ kind: 'column', index: c })} onFocus={() => setFocus({ kind: 'column', index: c })}
                        onMouseLeave={() => clear('column')} onBlur={() => clear('column')}>{road}</button>
                    </th>
                  ))}
                  <th scope="col" className={styles.boundaryHead}>b</th>
                </tr>
              </thead>
              <tbody>
                {matrix.rows.map((junction, r) => (
                  <tr key={junction}>
                    <th scope="row">
                      <button type="button" className={styles.rowHead} data-on={isRow(r) || undefined}
                        onMouseEnter={() => setFocus({ kind: 'row', index: r })} onFocus={() => setFocus({ kind: 'row', index: r })}
                        onMouseLeave={() => clear('row')} onBlur={() => clear('row')}>{junction}</button>
                    </th>
                    {matrix.columns.map((road, c) => {
                      const value = matrix.incidence[r]![c]!;
                      const on = isRow(r) || isColumn(c);
                      return <td key={road} className={styles.cell} data-on={on || undefined} data-zero={value === 0 || undefined}>{formatEntry(value)}</td>;
                    })}
                    <td className={styles.boundary} data-on={isRow(r) || undefined}>{formatBoundary(matrix.boundary[r]!)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className={styles.legend}>
          <div>
            <p className={styles.legendLabel} data-tone="green"><span className={styles.keyCalculated} aria-hidden="true" />Can be calculated</p>
            <p className={styles.legendBody}>Any road whose flow is the same in every solution that satisfies the equations and the measurements. These values are exact consequences, not estimates.</p>
          </div>
          <div>
            <p className={styles.legendLabel} data-tone="amber"><span className={styles.keyUnknown} aria-hidden="true" />Remains unknown</p>
            <p className={styles.legendBody}>Roads that depend on the null space, whose flows can trade off against each other. FLUX shows the relationship that binds them and which measurement would resolve it.</p>
          </div>
          <div>
            <p className={styles.legendLabel} data-tone="coral"><span className={styles.keyConflict} aria-hidden="true" />Doesn&apos;t add up</p>
            <p className={styles.legendBody}>Measurements that contradict conservation. FLUX reports the residual and the tolerance it used instead of quietly forcing a fit.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
