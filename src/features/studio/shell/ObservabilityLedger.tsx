import { roadLabel } from '../model/document';
import { LOOK_STYLE, roadLook, type LookStatus } from '../state/look';
import { useStudio, type LedgerFocus } from '../state/StudioStore';
import { classify } from './classification';
import styles from './ObservabilityLedger.module.css';

const STATUS_ORDER: LookStatus[] = ['measured', 'inferred', 'forced', 'unresolved', 'conflict', 'infeasible', 'unsolved'];

const FILTERS: { focus: Exclude<LedgerFocus, null>; label: string; note: string; dash: string; color: string }[] = [
  { focus: 'measured', label: 'Measured', note: 'by sensors', dash: 'none', color: 'var(--green)' },
  { focus: 'inferred', label: 'Calculated', note: 'from conservation', dash: '7 3', color: 'var(--green)' },
  { focus: 'unresolved', label: 'Unresolved', note: 'value unknown', dash: '3 3', color: 'var(--amber)' },
];

const FEASIBILITY_TEXT = {
  feasible: 'feasible', violated: 'violated', 'not-established': 'not established', 'not-applicable': '—',
} as const;

/** Bottom-left summary: classification, determined count, one cell per road, status filters. */
export function ObservabilityLedger() {
  const { state, derived, dispatch } = useStudio();
  const { result } = derived;
  const solved = state.mode !== 'model';
  // Model mode shows inputs only, so the ledger must not also report a solved classification.
  const classification = solved ? classify(derived) : {
    tone: 'neutral' as const, title: 'Not solved yet',
    detail: `Model shows the inputs: ${derived.result.equationSystem?.equations.length ?? 0} junction equations, `
      + `${derived.result.equationSystem?.measurements.length ?? 0} active readings. Open Solve (2) to classify the system.`,
  };

  const looks = derived.roads.map(road => ({ id: road.id, look: roadLook(derived, state.mode, road.id) }));
  looks.sort((a, b) => STATUS_ORDER.indexOf(a.look.status) - STATUS_ORDER.indexOf(b.look.status));
  const count = (...statuses: LookStatus[]) => looks.filter(({ look }) => statuses.includes(look.status)).length;
  const counts = {
    measured: count('measured'), inferred: count('inferred', 'forced'), unresolved: count('unresolved'),
    invalid: count('infeasible', 'conflict'),
  };
  // The engine's algebraic coverage (DECISIONS D3.1): a negative inferred flow still counts as
  // determined (shown in coral); forced-by-bounds roads do not; an inconsistent system has 0.
  const determined = derived.observability.counts?.determined ?? 0;
  const total = looks.length;

  // Determined (algebra) and physically valid (x ≥ 0, capacity) are different counts.
  const violating = new Set(result.feasibility.violations.flatMap(violation => 'roadId' in violation ? [violation.roadId] : []));
  const physicallyValid = determined - [...violating].filter(id => result.roads[id]?.value != null).length;
  const lost = derived.lostRoadIds.size;
  const tag = !solved ? 'Not solved' : state.mode === 'blackout' && lost > 0
    ? `Was ${derived.baselineDeterminedCount}/${total}` : 'Solved';
  const numberTone = classification.tone === 'conflict' ? 'conflict'
    : counts.unresolved > 0 || determined < total ? 'partial' : 'complete';
  const selectedRoad = state.selection?.kind === 'road' ? state.selection.id : null;
  const columns = result.equationSystem?.columnRoadIds.length ?? 0;
  const consistent = result.valid && result.algebraicStatus !== 'inconsistent';

  return (
    <section className={styles.ledger} aria-label="Observability" data-testid="solve-status" data-label-reserve
      data-component="ObservabilityLedger">
      <div className={styles.head}>
        <p className={styles.kicker}><span>Observability</span><span>{tag}</span></p>
        <div className={styles.classification} data-tone={classification.tone} aria-live="polite">
          <h2 className={styles.title}>{classification.title}</h2>
          <p className={styles.detail}>{classification.detail}</p>
        </div>
        <div className={styles.count}>
          {solved
            ? <span className={styles.number} data-tone={numberTone}>{determined}</span>
            : <span className={styles.dash} aria-label="Not solved" />}
          <span className={styles.total}>/ {total}</span>
          <span className={styles.unit}>roads<br />determined</span>
        </div>
        {solved && violating.size > 0 && (
          <p className={styles.validity} data-testid="physically-valid">
            {physicallyValid} of {determined} physically valid · {determined - physicallyValid} break x ≥ 0
          </p>
        )}
        {total > 0 && (
          <div className={styles.cells} role="group" aria-label="Roads by status">
            {looks.map(({ id, look }) => (
              <button
                key={id} type="button" className={styles.cell}
                data-status={look.status} data-lost={look.lost || undefined}
                data-active={id === state.hover || id === selectedRoad || undefined}
                aria-label={`${id} ${roadLabel(state.document, id)}: ${LOOK_STYLE[look.status].label}${look.lost ? ', lost in blackout' : ''}`}
                aria-pressed={id === selectedRoad}
                onClick={() => dispatch({ type: 'select', selection: { kind: 'road', id } })}
                onMouseEnter={() => dispatch({ type: 'hover', roadId: id })}
                onMouseLeave={() => dispatch({ type: 'hover', roadId: null })}
                onFocus={() => dispatch({ type: 'hover', roadId: id })}
                onBlur={() => dispatch({ type: 'hover', roadId: null })}
              >
                <span />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={styles.filters}>
        {FILTERS.map(filter => !solved && filter.focus !== 'measured' ? null : (
          <button
            key={filter.focus} type="button" className={styles.filter} aria-pressed={state.focus === filter.focus}
            onClick={() => dispatch({ type: 'set-focus', focus: filter.focus })}
          >
            <svg width="26" height="6" viewBox="0 0 26 6" aria-hidden="true">
              <line x1="0" y1="3" x2="26" y2="3" stroke={filter.color} strokeWidth="2.5" strokeDasharray={filter.dash} />
            </svg>
            <span className={styles.filterLabel}>{filter.label} <span className={styles.note}>{filter.note}</span></span>
            <span className={styles.filterCount} style={{ color: filter.color }}>{counts[filter.focus]}</span>
          </button>
        ))}
        {solved && counts.invalid > 0 && (
          <p className={styles.filter} data-static>
            <svg width="26" height="6" viewBox="0 0 26 6" aria-hidden="true">
              <line x1="0" y1="3" x2="26" y2="3" stroke="var(--coral)" strokeWidth="2.5" />
            </svg>
            <span className={styles.filterLabel}>
              {consistent ? 'Infeasible' : 'Conflicting'}{' '}
              <span className={styles.note}>{consistent ? 'determined, breaks x ≥ 0' : 'readings contradict'}</span>
            </span>
            <span className={styles.filterCount} style={{ color: 'var(--coral)' }}>{counts.invalid}</span>
          </p>
        )}
      </div>

      {solved ? (
        <p className={styles.facts}>
          <span title="Rank of the reduced system over the unknown roads (A x = b)">
            unknowns rank <b>{result.valid ? `${result.rank}/${result.unknownCount}` : '—'}</b>
          </span>
          <span title="Rank of the full system: junction equations stacked with the active readings, over all roads">
            full system <b>{result.valid ? `${result.systemRank}/${columns}` : '—'}</b>
          </span>
          <span>system <b data-tone={consistent ? 'good' : 'bad'}>{consistent ? 'consistent' : 'inconsistent'}</b></span>
          <span>x ≥ 0 <b data-tone={result.feasibility.status === 'feasible' ? 'good' : result.feasibility.status === 'violated' ? 'bad' : undefined}>
            {result.valid ? FEASIBILITY_TEXT[result.feasibility.status] : '—'}
          </b></span>
        </p>
      ) : (
        <p className={styles.facts}>
          <span>roads <b>{columns}</b></span>
          <span>readings <b>{result.equationSystem?.measurements.length ?? 0}</b></span>
          <span>unknowns <b>{result.valid ? result.unknownCount : '—'}</b></span>
        </p>
      )}
    </section>
  );
}
