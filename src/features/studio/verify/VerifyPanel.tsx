import { useEffect, useRef } from 'react';
import type { SolveResult } from '../../../core/index';
import type { Verification } from '../model/verification';
import { useStudio } from '../state/StudioStore';
import {
  feasibilityText, flowText, relationText, scientificText, substitutedSide, symbolicSide, violationText,
} from '../inspector/equationText';
import { JunctionCheckTable, MeasurementCheckTable } from './CheckTables';
import { MatrixDetails } from './MatrixDetails';
import styles from './VerifyPanel.module.css';

type Tone = 'pass' | 'representative' | 'fail' | 'neutral';

function verdictOf(verification: Verification, result: SolveResult): { tone: Tone; label: string; detail: string } {
  switch (verification.kind) {
    case 'empty':
      return { tone: 'neutral', label: 'Nothing to verify', detail: 'The network has no junctions yet.' };
    case 'invalid':
      return { tone: 'fail', label: 'Input invalid', detail: 'No equations can be built until the input is fixed.' };
    case 'unique':
      if (verification.allPass && result.feasibility.status === 'violated') {
        // The algebra verifies; physical feasibility is a separate verdict and must not hide behind PASS.
        return { tone: 'pass', label: 'PASS · algebra', detail: 'Every equation holds, but the flows are physically impossible' };
      }
      return verification.allPass
        ? { tone: 'pass', label: 'PASS', detail: `${verification.checks.length} junction equations and ${verification.measurementChecks.length} readings hold` }
        : { tone: 'fail', label: 'FAIL', detail: 'At least one original equation does not hold within tolerance' };
    case 'representative':
      return verification.allPass
        ? { tone: 'representative', label: 'Representative solution verified', detail: 'One member of the family; not observed traffic' }
        : { tone: 'fail', label: 'FAIL', detail: 'The representative member does not satisfy every equation' };
    case 'contradiction':
      return { tone: 'fail', label: 'No valid solution to verify', detail: 'The equations contradict each other' };
  }
}

function UniqueBody({ verification, result }: { verification: Extract<Verification, { kind: 'unique' }>; result: SolveResult }) {
  return (
      <section className={styles.section} aria-labelledby="verify-unique">
        <h3 className={styles.heading} id="verify-unique">Exactly one solution, substituted into every original equation</h3>
        <p className={styles.text}>
          Each computed flow is put back into the junction equations it came from (vehicles in = vehicles out). The
          residual is recomputed independently of the elimination: residual = out total − in total.
        </p>
        <JunctionCheckTable checks={verification.checks} tolerance={verification.tolerance}
          caption="Junction conservation equations with the solved flows substituted." />
        <MeasurementCheckTable checks={verification.measurementChecks} result={result} tolerance={verification.tolerance} />
      </section>
  );
}

function RepresentativeBody({ verification, result }: {
  verification: Extract<Verification, { kind: 'representative' }>; result: SolveResult;
}) {
  const tolerance = verification.tolerance;
  return (
    <section className={styles.section} aria-labelledby="verify-representative">
      <h3 className={styles.heading} id="verify-representative">Multiple solutions: the general relationships are</h3>
      <ul className={styles.equations} aria-label="Invariant relations">
        {verification.relations.map(relation => <li key={relation.roadIds.join('+')}>{relationText(relation, tolerance)}</li>)}
        {!verification.relations.length && <li className={styles.muted}>No fixed sum among the unresolved roads.</li>}
      </ul>
      <p className={styles.text}>
        Free variable{verification.freeRoadIds.length === 1 ? '' : 's'}{' '}
        <span className={styles.mono}>{verification.freeRoadIds.join(', ')}</span> can take any value consistent with these relations. FLUX does not choose one as the real traffic.
      </p>
      <h3 className={styles.heading}>One representative member (free roads set to 0, not observed traffic)</h3>
      <ul className={styles.equations} aria-label="Representative values">
        {Object.entries(verification.values).map(([roadId, value]) => {
          const status = result.roads[roadId]?.status;
          const note = verification.freeRoadIds.includes(roadId) ? 'free, set to 0'
            : status === 'unresolved' ? 'representative only' : status;
          return (
            <li key={roadId} className={status === 'unresolved' ? styles.amber : undefined}>
              {roadId} = {flowText(value, tolerance)} <span className={styles.muted}>· {note}</span>
            </li>
          );
        })}
      </ul>
      <p className={styles.text}>
        {verification.nonNegative
          ? 'This member has no negative flows, so at least one physically possible assignment exists.'
          : 'This member contains a negative flow. It still checks the algebra, but is not a physically possible assignment.'}
      </p>
      <JunctionCheckTable checks={verification.checks} tolerance={tolerance}
        caption="Junction conservation equations with the representative member substituted." />
      <MeasurementCheckTable checks={verification.measurementChecks} result={result} tolerance={tolerance} />
    </section>
  );
}

function ContradictionBody({ verification }: { verification: Extract<Verification, { kind: 'contradiction' }> }) {
  const { balance, tolerance } = verification;
  const unbalanced = Math.abs(balance.gap) > tolerance;
  return (
    <section className={styles.section} aria-labelledby="verify-contradiction">
      <h3 className={styles.heading} id="verify-contradiction">No solution: contradiction evidence</h3>
      <p className={styles.text}>
        There are no values to verify: no assignment of flows satisfies every equation at once. Here is why.
      </p>
      <h4 className={styles.heading}>1. Global balance</h4>
      <p className={styles.text}>
        Adding every junction equation cancels every road, because each road leaves one junction and enters another.
        What remains says total external inflow must equal total external outflow.
      </p>
      <ul className={styles.equations} aria-label="Global balance">
        <li className={unbalanced ? styles.conflict : undefined}>
          total in {flowText(balance.inflow, tolerance)} {unbalanced ? '≠' : '='} total out {flowText(balance.outflow, tolerance)}
          {unbalanced && ` · gap ${flowText(Math.abs(balance.gap), tolerance)} veh/h`}
        </li>
      </ul>
      {!unbalanced && <p className={styles.text}>The boundary flows balance, so the contradiction lies in the readings.</p>}
      {verification.eliminatedRows.length > 0 && (
        <>
          <h4 className={styles.heading}>2. Elimination ends in an impossible row</h4>
          <ul className={styles.equations} aria-label="Contradictory rows">
            {verification.eliminatedRows.map((rhs, index) => (
              <li key={index} className={styles.conflict}>0 = {flowText(rhs, tolerance)}</li>
            ))}
          </ul>
        </>
      )}
      {verification.measurementConflicts.length > 0 && (
        <>
          <h4 className={styles.heading}>Conflicting readings</h4>
          <ul className={styles.equations}>
            {verification.measurementConflicts.map(conflict => <li key={conflict.roadIds.join('+')}>{conflict.detail}</li>)}
          </ul>
        </>
      )}
      <h4 className={styles.heading}>3. Junction equations with only the readings substituted</h4>
      <p className={styles.text}>Unknown roads stay as symbols; FLUX does not invent values for them.</p>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <caption>Original equations and the same equations with measured values substituted.</caption>
          <thead>
            <tr>
              <th scope="col">Junction</th>
              <th scope="col">Original equation (in = out)</th>
              <th scope="col">With readings substituted</th>
            </tr>
          </thead>
          <tbody>
            {verification.checks.map(check => (
              <tr key={check.junctionId}>
                <th scope="row">{check.junctionId} <span className={styles.muted}>{check.name}</span></th>
                <td>{symbolicSide(check.incoming)} = {symbolicSide(check.outgoing)}</td>
                <td>{substitutedSide(check.incoming, tolerance)} = {substitutedSide(check.outgoing, tolerance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function VerifyPanel() {
  const { derived, dispatch } = useStudio();
  const { verification, result } = derived;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const verdict = verdictOf(verification, result);

  // Focus the heading on open and hand focus back to the opener when the drawer closes.
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    headingRef.current?.focus();
    return () => opener?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) dispatch({ type: 'set-verify-open', open: false });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dispatch]);

  const tolerance = 'tolerance' in verification ? verification.tolerance : null;
  const maxResidual = verification.kind === 'unique' || verification.kind === 'representative'
    ? verification.maxResidual : result.maxResidual;

  return (
    <section className={styles.drawer} role="region" aria-labelledby="verify-title" data-testid="verify-panel">
      <header className={styles.header}>
        <div className={styles.titleBlock}>
          <p className={styles.kicker}>Requirement 4 · Check the answer</p>
          <h2 className={styles.title} id="verify-title" ref={headingRef} tabIndex={-1}>Verification by substitution</h2>
        </div>
        <div className={styles.verdict} data-tone={verdict.tone} data-testid="verify-verdict" role="status">
          <span className={styles.verdictLabel}>{verdict.label}</span>
          <span className={styles.verdictDetail}>{verdict.detail}</span>
        </div>
        <button type="button" className={styles.close} onClick={() => dispatch({ type: 'set-verify-open', open: false })}>
          Close
        </button>
      </header>
      <div className={styles.body}>
        {tolerance !== null && (
          <p className={styles.tolerance}>
            <strong>tol = {scientificText(tolerance)}</strong> · rule: tol = 1e−9 × max(1, |boundary flows|, |measurements|, |b|)
            {maxResidual !== null && <> · <strong>max residual = {scientificText(maxResidual)}</strong></>}
            {' '}· an equation holds when |residual| ≤ tol
          </p>
        )}
        {result.valid && result.feasibility.status === 'violated' && (
          <section className={styles.section} aria-label="Physical feasibility">
            <p className={`${styles.text} ${styles.conflict}`}>
              The algebra checks out, but the answer is physically impossible: {result.feasibility.violations
                .map(violation => violationText(violation, result.tolerance)).join('; ')}. Flows on a directed road cannot be negative
              or exceed capacity. Algebraic status and physical feasibility are reported separately.
            </p>
          </section>
        )}
        {result.valid && result.feasibility.status !== 'violated' && verification.kind !== 'contradiction' && (
          <p className={`${styles.text} ${styles.muted}`}>{feasibilityText(result)}</p>
        )}
        {verification.kind === 'empty' && <p className={styles.text}>Add junctions and directed roads; their equations will be verified here.</p>}
        {verification.kind === 'invalid' && (
          <ul className={styles.equations} aria-label="Input issues">
            {verification.issues.map(issue => (
              <li key={`${issue.code}:${issue.entity}:${issue.id}:${issue.field}`} className={styles.conflict}>
                {issue.entity} {issue.id}: {issue.code.replaceAll('-', ' ')} ({issue.field})
              </li>
            ))}
          </ul>
        )}
        {verification.kind === 'unique' && <UniqueBody verification={verification} result={result} />}
        {verification.kind === 'representative' && <RepresentativeBody verification={verification} result={result} />}
        {verification.kind === 'contradiction' && <ContradictionBody verification={verification} />}
        {result.valid && verification.kind !== 'empty' && <MatrixDetails result={result} />}
      </div>
    </section>
  );
}
