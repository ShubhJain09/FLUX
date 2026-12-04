import type { SolveResult } from '../../../core/index';
import type { JunctionCheck, MeasurementCheck } from '../model/verification';
import { flowText, scientificText, substitutedSide, symbolicSide } from '../inspector/equationText';
import styles from './VerifyPanel.module.css';

function CheckMark({ pass }: { pass: boolean | null }) {
  if (pass === null) return <span className={styles.muted}>— not checkable</span>;
  return pass ? <span className={styles.pass}>✓ holds</span> : <span className={styles.conflict}>✗ fails</span>;
}

/** One row per junction: the original equation, the same equation with values substituted, and its residual. */
export function JunctionCheckTable({ checks, tolerance, caption }: {
  checks: JunctionCheck[]; tolerance: number; caption: string;
}) {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Junction</th>
            <th scope="col">Original equation (in = out)</th>
            <th scope="col">Substituted</th>
            <th scope="col" className={styles.num}>In total</th>
            <th scope="col" className={styles.num}>Out total</th>
            <th scope="col" className={styles.num}>Residual</th>
            <th scope="col">Check</th>
          </tr>
        </thead>
        <tbody>
          {checks.map(check => (
            <tr key={check.junctionId}>
              <th scope="row">{check.junctionId} <span className={styles.muted}>{check.name}</span></th>
              <td>{symbolicSide(check.incoming)} = {symbolicSide(check.outgoing)}</td>
              <td>{substitutedSide(check.incoming, tolerance)} = {substitutedSide(check.outgoing, tolerance)}</td>
              <td className={styles.num}>{flowText(check.incomingTotal, tolerance)}</td>
              <td className={styles.num}>{flowText(check.outgoingTotal, tolerance)}</td>
              <td className={styles.num}>{check.residual === null ? '—' : scientificText(check.residual)}</td>
              <td><CheckMark pass={check.pass} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function MeasurementCheckTable({ checks, result, tolerance }: {
  checks: MeasurementCheck[]; result: SolveResult; tolerance: number;
}) {
  if (!checks.length) return null;
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <caption>Measurement equations: each active reading against the value substituted above.</caption>
        <thead>
          <tr>
            <th scope="col">Road</th>
            <th scope="col">Source</th>
            <th scope="col" className={styles.num}>Reading</th>
            <th scope="col" className={styles.num}>Value used</th>
            <th scope="col">Check</th>
          </tr>
        </thead>
        <tbody>
          {checks.map((check, index) => (
            <tr key={`${check.roadId}:${index}`}>
              <th scope="row">{check.roadId}</th>
              <td>{result.equationSystem?.known.get(check.roadId)?.synthetic ? 'synthetic sensor' : 'user-entered'}</td>
              <td className={styles.num}>{flowText(check.reading, tolerance)}</td>
              <td className={styles.num}>{flowText(check.used, tolerance)}</td>
              <td><CheckMark pass={check.pass} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
