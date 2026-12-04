import type { JunctionId, RoadId } from '../../../core/index';
import { FlowField, TextField } from '../builder/CommitField';
import { flowText, junctionSides, scientificText, substitutedSide, symbolicSide } from '../inspector/equationText';
import { roadLabel } from '../model/document';
import { LOOK_STYLE, roadLook } from '../state/look';
import { useStudio } from '../state/StudioStore';
import styles from './Panel.module.css';
import { tone } from './tone';

/** Selected junction: its conservation equation, the roads through it and its boundary flows. */
export function JunctionInspector({ junctionId }: { junctionId: JunctionId }) {
  const { state, derived, dispatch } = useStudio();
  const { document, mode } = state;
  const { network } = document;
  const { result, verification } = derived;
  const junction = network.junctions.find(({ id }) => id === junctionId);
  if (!junction) return null;

  const tolerance = result.tolerance;
  const valueOf = (id: RoadId) => mode === 'model' ? null : result.roads[id]?.value ?? null;
  const { incoming, outgoing } = junctionSides(network, junctionId, valueOf);
  const check = verification.kind === 'unique' ? verification.checks.find(entry => entry.junctionId === junctionId) : undefined;
  const chipColor = check?.pass === false ? 'var(--coral)' : check?.pass ? 'var(--green)' : 'var(--ink-3)';
  const roads = network.roads.filter(road => road.sourceId === junctionId || road.targetId === junctionId);

  return (
    <div className={styles.panel} data-component="JunctionInspector" style={tone(chipColor)}>
      <div className={styles.header}>
        <div className={styles.headerLead}>
          <span className={styles.chip}>{check ? (check.pass ? 'BALANCED' : 'FAILS') : 'JUNCTION'}</span>
          <span>JUNCTION {junction.id}</span>
        </div>
        <button type="button" className={styles.close} aria-label="Close junction"
          onClick={() => dispatch({ type: 'select', selection: null })}>×</button>
      </div>

      <div className={styles.section}>
        <h2 className={styles.title}>{junction.name}</h2>
        <p className={styles.sub} style={{ marginTop: 0 }}>
          {incoming.filter(term => term.roadId).length} roads in · {outgoing.filter(term => term.roadId).length} roads out
        </p>
        <p className={styles.body}>Vehicles in = vehicles out. This junction contributes one equation to the system.</p>
        <ul className={styles.equations} aria-label="Conservation equation">
          <li>
            <span>{symbolicSide(incoming)} = {symbolicSide(outgoing)}</span>
            <span>→ {substitutedSide(incoming, tolerance)} = {substitutedSide(outgoing, tolerance)}</span>
          </li>
        </ul>
        {check && check.residual !== null && (
          <p className={styles.muted}>
            Residual {scientificText(check.residual)} · {check.pass ? 'holds within tolerance' : 'fails'}
            {verification.kind === 'unique' && ` (tol ${scientificText(verification.tolerance)})`}
          </p>
        )}
        {!check && result.algebraicStatus === 'infinite' && mode !== 'model' && (
          <p className={styles.muted}>Unresolved roads stay as symbols: this equation cannot be checked numerically yet.</p>
        )}
        {!check && result.algebraicStatus === 'inconsistent' && (
          <p className={styles.muted}>The system has no solution, so only readings are substituted. Open verification for the contradiction.</p>
        )}
      </div>

      <div className={styles.section} style={{ gap: 0 }}>
        <span className={styles.kicker} style={{ marginBottom: 6 }}>Roads through {junction.id}</span>
        {roads.map(road => {
          const look = roadLook(derived, mode, road.id);
          const style = LOOK_STYLE[look.status];
          return (
            <button key={road.id} type="button" className={styles.connRow} style={tone(style.color)}
              aria-label={`Select road ${road.id}, ${style.label}`}
              onClick={() => dispatch({ type: 'select', selection: { kind: 'road', id: road.id } })}
              onMouseEnter={() => dispatch({ type: 'hover', roadId: road.id })}
              onMouseLeave={() => dispatch({ type: 'hover', roadId: null })}>
              <span className={styles.connDir}>{road.targetId === junctionId ? 'in' : 'out'}</span>
              <span className={styles.connId}>{road.id}</span>
              <span>{roadLabel(document, road.id)}</span>
              <span className={styles.connValue}>{look.value !== null ? flowText(look.value, tolerance) : style.glyph}</span>
            </button>
          );
        })}
        {!roads.length && <p className={styles.muted}>No roads yet.</p>}
      </div>

      <div className={styles.section} role="group" aria-label="Edit junction">
        <span className={styles.kicker}>Edit junction</span>
        <TextField key={`name:${junction.name}`} label="Junction name" value={junction.name}
          onCommit={value => dispatch({ type: 'update-junction', id: junctionId, name: value })} />
        <FlowField key={`in:${junction.externalInflow}`} label="Boundary inflow veh/h" value={junction.externalInflow}
          onCommit={value => value !== null && dispatch({ type: 'update-junction', id: junctionId, externalInflow: value })} />
        <FlowField key={`out:${junction.externalOutflow}`} label="Boundary outflow veh/h" value={junction.externalOutflow}
          onCommit={value => value !== null && dispatch({ type: 'update-junction', id: junctionId, externalOutflow: value })} />
        <div className={styles.actions}>
          <button type="button" className={styles.textButton} data-danger=""
            onClick={() => dispatch({ type: 'delete-junction', id: junctionId })}>
            Delete junction
          </button>
        </div>
      </div>
    </div>
  );
}
