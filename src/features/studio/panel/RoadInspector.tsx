import { useMemo } from 'react';
import { analyzeMeasurementChange, type JunctionId, type RoadId } from '../../../core/index';
import { FlowField, TextField } from '../builder/CommitField';
import {
  flowText, junctionSides, linearText, substitutedSide, symbolicSide, violationText,
} from '../inspector/equationText';
import { deriveRoad } from '../model/derivation';
import { junctionName, roadLabel, roadMeasurement } from '../model/document';
import { relationFor } from '../model/relations';
import { LOOK_STYLE, roadLook } from '../state/look';
import { useStudio } from '../state/StudioStore';
import styles from './Panel.module.css';
import { tone } from './tone';

const UNRESOLVED_EXPLANATION = 'The readings fix how this road relates to its neighbours, not what it carries. '
  + 'More than one traffic pattern fits, so FLUX does not pick one.';
const NEGATIVE_EXPLANATION = 'Flows on a directed road cannot be negative, so these readings are physically impossible '
  + 'even though the algebra has exactly one answer.';

/** Selected road (handoff §4 RoadInspector). Every number shown comes from the engine result. */
export function RoadInspector({ roadId }: { roadId: RoadId }) {
  const { state, derived, dispatch } = useStudio();
  const { document, mode } = state;
  const { network } = document;
  const { result } = derived;
  const road = network.roads.find(({ id }) => id === roadId);
  const derivation = useMemo(() => deriveRoad(network, result, roadId), [network, result, roadId]);
  const sensor = roadMeasurement(document, roadId);
  // Roads that would lose their value if this road's reading went dark (measured roads only).
  const holds = useMemo(() => sensor?.enabled && sensor.reading !== null
    ? analyzeMeasurementChange(network, { kind: 'sensor-enabled', sensorId: sensor.id, enabled: false })
      .lostRoadIds.filter(id => id !== roadId)
    : [], [network, sensor, roadId]);
  if (!road) return null;

  const look = roadLook(derived, mode, roadId);
  const style = LOOK_STYLE[look.status];
  const view = derived.roadById[roadId] ?? null;
  const tolerance = result.tolerance;
  const inconsistent = result.algebraicStatus === 'inconsistent';
  const offline = sensor !== null && !sensor.enabled && sensor.reading !== null;
  const shownValue = look.status === 'forced' ? view?.forcedValue ?? null : look.value;
  const relation = mode !== 'model' && look.status === 'unresolved' ? relationFor(result, roadId) : null;
  const violations = mode === 'model' ? [] : result.feasibility.violations.filter(violation =>
    'roadId' in violation ? violation.roadId === roadId : violation.roadIds.includes(roadId));
  const close = () => dispatch({ type: 'select', selection: null });

  const unit = shownValue !== null ? 'veh/h'
    : mode === 'model' || look.status === 'unsolved' ? 'not solved' : 'value unknown';
  const explanation = explain();

  function explain() {
    if (mode === 'model') {
      return sensor?.enabled && sensor.reading !== null
        ? `A ${sensor.synthetic ? 'synthetic sensor' : 'reading you entered'} supplies this road's value. Switch to Solve to see what it reveals elsewhere.`
        : 'An unknown in the model. Solve to find out whether the readings determine it.';
    }
    switch (look.status) {
      case 'measured':
        return `${sensor?.synthetic ? 'Read directly by a synthetic sensor. The reading is illustrative, not observed traffic.' : 'Read directly from a value you entered.'} ${holds.length
          ? `If this reading goes dark, ${holds.length + 1} roads lose their value.` : 'Other readings also cover the roads around it.'}`;
      case 'inferred':
        return derivation?.terms.length
          ? `No sensor on this road. FLUX worked it out from ${derivation.terms.length} reading${derivation.terms.length > 1 ? 's' : ''} and junction conservation: vehicles entering a junction must leave it.`
          : 'No sensor needed. The boundary flows and junction conservation leave only one possible value.';
      case 'forced':
        return 'Flows cannot be negative, and the relations around this road leave no room above zero, so it is forced to 0.';
      case 'conflict':
        return 'This reading, together with the others and the boundary flows, cannot satisfy every junction equation. Open verification for the contradiction evidence.';
      case 'infeasible':
        return 'The algebra gives this value, but it breaks a physical limit.';
      case 'unresolved':
        return inconsistent ? 'Not determined: the equations have no solution, so no road beyond the readings has a value.' : UNRESOLVED_EXPLANATION;
      case 'unsolved':
        return 'Not solved: the network input needs attention.';
    }
  }

  const sensorChips = derivation?.terms.map(term => term.roadId) ?? [];
  const junctionChips = look.status === 'inferred' || look.status === 'forced' ? [road.sourceId, road.targetId] : [];
  const group = mode === 'discover' || look.status !== 'unresolved' || inconsistent ? undefined
    : derived.discover.groups.find(candidate => candidate.resolvesRoadIds.includes(roadId));

  return (
    <div className={styles.panel} data-component="RoadInspector" style={tone(style.color)}>
      <div className={styles.header}>
        <div className={styles.headerLead}>
          <span className={styles.chip} data-testid="road-status">{style.label}</span>
          <span>ROAD {roadId}</span>
          {look.lost && <span style={{ color: 'var(--coral)' }}>LOST IN BLACKOUT</span>}
        </div>
        <button type="button" className={styles.close} aria-label="Close road" onClick={close}>×</button>
      </div>

      <div className={styles.section} style={{ borderBottom: 0, paddingBottom: 4 }}>
        <h2 className={styles.title}>{roadLabel(document, roadId)}</h2>
        <p className={styles.sub}>
          {road.sourceId} {junctionName(document, road.sourceId)} → {road.targetId} {junctionName(document, road.targetId)} · one-way
        </p>
      </div>

      <div className={styles.section}>
        <div className={styles.value}>
          <span className={styles.valueNumber} style={shownValue === null && mode === 'model' ? tone('var(--ink-3)') : undefined}>
            {shownValue !== null ? flowText(shownValue, tolerance) : '?'}
          </span>
          <span className={styles.valueUnit}>{unit}</span>
        </div>
        <p className={styles.body}>{explanation}</p>
        {offline && <p className={styles.muted}>Sensor offline · last reading {flowText(sensor.reading)}, inactive. It is not used in any equation.</p>}
        {violations.map(violation => (
          <p key={violation.kind} className={styles.alert}>
            {violationText(violation, tolerance)}. {violation.kind === 'over-capacity'
              ? 'The value is reported as computed; the road cannot carry it.' : NEGATIVE_EXPLANATION}
          </p>
        ))}
        {derivation && mode !== 'model' && derivation.terms.length > 0 && (
          <ul className={styles.equations} aria-label={`Derivation of ${roadId}`}>
            <li>
              {roadId} = {linearText(derivation.constant, derivation.terms.map(term => ({ symbol: term.roadId, coefficient: term.coefficient })))}
              {' '}= {linearText(derivation.constant, derivation.terms.map(term => ({ symbol: flowText(term.reading), coefficient: term.coefficient })))}
              {' '}= {flowText(derivation.value, tolerance)}
            </li>
          </ul>
        )}
        {relation && (
          <div className={styles.known}>
            <span className={styles.kicker}>What is known</span>
            <span className={styles.knownText}>{relation.text}</span>
          </div>
        )}
        {mode !== 'model' && (sensorChips.length > 0 || junctionChips.length > 0 || (look.status === 'measured' && sensor)) && (
          <ul className={styles.chips} aria-label="What this value depends on">
            {look.status === 'measured' && sensor && (
              <li className={styles.proof} data-kind="sensor">{roadId} · {sensor.synthetic ? 'synthetic reading' : 'entered reading'}</li>
            )}
            {look.status === 'measured' && holds.slice(0, 6).map(id => <li key={id} className={styles.proof}>holds {id}</li>)}
            {sensorChips.map(id => <li key={id} className={styles.proof} data-kind="sensor">sensor {id}</li>)}
            {junctionChips.map(id => <li key={id} className={styles.proof}>junction {id}</li>)}
          </ul>
        )}
      </div>

      {group && (
        <div className={styles.section}>
          <span className={styles.kicker}>To resolve it</span>
          <p className={styles.body} style={{ color: 'var(--ink-1)' }}>
            {group.roadIds.includes(roadId)
              ? `A reading on this road would determine ${group.resolvesRoadIds.length} road${group.resolvesRoadIds.length > 1 ? 's' : ''}, including this one.`
              : `One reading on ${roadLabel(document, group.roadIds[0])} (${group.roadIds[0]}) would determine ${group.resolvesRoadIds.length} roads, including this one.`}
          </p>
          <button type="button" className={styles.cta} onClick={() => dispatch({ type: 'set-mode', mode: 'discover' })}>
            Show in Discover
          </button>
        </div>
      )}

      <ConnectedRoads roadId={roadId} junctionIds={[road.sourceId, road.targetId]} />
      <RoadEquations roadId={roadId} junctionIds={[road.sourceId, road.targetId]} />
      <RoadEditor roadId={roadId} />
    </div>
  );
}

function ConnectedRoads({ roadId, junctionIds }: { roadId: RoadId; junctionIds: JunctionId[] }) {
  const { state, derived, dispatch } = useStudio();
  const { document, mode } = state;
  return (
    <div className={styles.section} style={{ gap: 0 }}>
      <span className={styles.kicker} style={{ marginBottom: 6 }}>Connected roads</span>
      {junctionIds.map(junctionId => {
        const junction = document.network.junctions.find(({ id }) => id === junctionId);
        const roads = document.network.roads.filter(other => other.id !== roadId
          && (other.sourceId === junctionId || other.targetId === junctionId));
        return (
          <div key={junctionId} className={styles.group}>
            <p className={styles.groupHead}><b>{junctionId}</b> · {junction?.name ?? junctionId}</p>
            {roads.map(other => {
              const look = roadLook(derived, mode, other.id);
              const style = LOOK_STYLE[look.status];
              return (
                <button key={other.id} type="button" className={styles.connRow} style={tone(style.color)}
                  aria-label={`Select road ${other.id}, ${style.label}`}
                  onClick={() => dispatch({ type: 'select', selection: { kind: 'road', id: other.id } })}
                  onMouseEnter={() => dispatch({ type: 'hover', roadId: other.id })}
                  onMouseLeave={() => dispatch({ type: 'hover', roadId: null })}>
                  <span className={styles.connDir}>{other.targetId === junctionId ? 'in' : 'out'}</span>
                  <span className={styles.connId}>{other.id}</span>
                  <span>{roadLabel(document, other.id)}</span>
                  <span className={styles.connValue}>{look.value !== null ? flowText(look.value, derived.result.tolerance) : style.glyph}</span>
                </button>
              );
            })}
            {Boolean(junction?.externalInflow) && (
              <div className={styles.connRow}>
                <span className={styles.connDir}>in</span><span className={styles.connId}>ext</span>
                <span>Boundary inflow</span><span className={styles.connValue}>in {flowText(junction!.externalInflow)}</span>
              </div>
            )}
            {Boolean(junction?.externalOutflow) && (
              <div className={styles.connRow}>
                <span className={styles.connDir}>out</span><span className={styles.connId}>ext</span>
                <span>Boundary outflow</span><span className={styles.connValue}>out {flowText(junction!.externalOutflow)}</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function RoadEquations({ roadId, junctionIds }: { roadId: RoadId; junctionIds: JunctionId[] }) {
  const { state, derived } = useStudio();
  const { document } = state;
  const { result } = derived;
  const sensor = roadMeasurement(document, roadId);
  // Only algebraically determined values are substituted; unknown roads stay symbols.
  const valueOf = (id: RoadId) => state.mode === 'model' ? null : result.roads[id]?.value ?? null;
  return (
    <details className={`${styles.details}`} style={{ borderBottom: '1px solid rgb(244 240 235 / .08)' }}>
      <summary>Equations behind this road</summary>
      <ul className={styles.equations} aria-label={`Equations containing ${roadId}`}>
        {junctionIds.map(junctionId => {
          const { incoming, outgoing } = junctionSides(document.network, junctionId, valueOf);
          return (
            <li key={junctionId}>
              <span>{symbolicSide(incoming)} = {symbolicSide(outgoing)}</span>
              <small>junction {junctionId}</small>
              <span>→ {substitutedSide(incoming, result.tolerance)} = {substitutedSide(outgoing, result.tolerance)}</span>
            </li>
          );
        })}
        {sensor && sensor.reading !== null && (
          <li data-inactive={sensor.enabled ? undefined : ''}>
            <span>{roadId} = {flowText(sensor.reading)}</span>
            <small>{sensor.enabled ? (sensor.synthetic ? 'synthetic sensor' : 'entered reading') : 'last reading, inactive'}</small>
          </li>
        )}
      </ul>
    </details>
  );
}

/** Editing the selected road: name, direction, reading and sensor state. */
function RoadEditor({ roadId }: { roadId: RoadId }) {
  const { state, dispatch } = useStudio();
  const { document } = state;
  const sensor = roadMeasurement(document, roadId);
  const label = roadLabel(document, roadId);
  return (
    <div className={styles.section} aria-label="Edit road" role="group">
      <span className={styles.kicker}>Edit road</span>
      <TextField key={`name:${label}`} label="Road name" value={label}
        onCommit={value => dispatch({ type: 'rename-road', id: roadId, label: value })} />
      <FlowField key={`m:${sensor?.reading ?? 'none'}:${sensor?.enabled ?? ''}`}
        label={`Reading veh/h${sensor?.synthetic ? ' · synthetic' : ''}`} value={sensor?.reading ?? null}
        allowEmpty placeholder="No reading"
        onCommit={value => dispatch({ type: 'set-measurement', roadId, value })} />
      <div className={styles.actions}>
        {sensor && sensor.reading !== null && (
          <button type="button" className={styles.textButton} aria-pressed={!sensor.enabled}
            onClick={() => dispatch({ type: 'set-measurement-enabled', roadId, enabled: !sensor.enabled })}>
            {sensor.enabled ? 'Switch sensor off' : 'Switch sensor on'}
          </button>
        )}
        {sensor && (
          <button type="button" className={styles.textButton} onClick={() => dispatch({ type: 'set-measurement', roadId, value: null })}>
            Clear reading
          </button>
        )}
        <button type="button" className={styles.textButton} onClick={() => dispatch({ type: 'reverse-road', id: roadId })}>
          ⇄ Reverse direction
        </button>
        <button type="button" className={styles.textButton} data-danger="" onClick={() => dispatch({ type: 'delete-road', id: roadId })}>
          Delete road
        </button>
      </div>
    </div>
  );
}
