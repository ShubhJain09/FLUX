import { useMemo, type ReactNode } from 'react';
import { analyzeMeasurementChange, type JunctionId, type RoadId } from '../../../core/index';
import { feasibilityText, flowText, junctionSides, symbolicSide } from '../inspector/equationText';
import { roadLabel } from '../model/document';
import { relationFor } from '../model/relations';
import { LOOK_STYLE, roadLook } from '../state/look';
import { useStudio } from '../state/StudioStore';
import type { Headline } from '../state/studioView';
import styles from './Panel.module.css';
import { tone } from './tone';

/** Shown when nothing is selected: what the current mode says about the whole network (handoff §8). */
export function ModeBrief() {
  const { state } = useStudio();
  switch (state.mode) {
    case 'model': return <ModelBrief />;
    case 'solve': return <SolveBrief />;
    case 'discover': return <DiscoverBrief />;
    case 'blackout': return <BlackoutBrief />;
  }
}

function Brief({ kicker, title, text, children }: { kicker: string; title: string; text: ReactNode; children?: ReactNode }) {
  return (
    <div className={styles.panel} data-component="ModeBrief">
      <div className={styles.section} style={{ gap: 6 }}>
        <p className={styles.kicker}>{kicker}</p>
        <h2 className={styles.briefTitle}>{title}</h2>
        <p className={styles.body} style={{ marginTop: 2 }}>{text}</p>
      </div>
      {children}
    </div>
  );
}

/** A clickable brief row that selects and hover-links a road. */
function RoadRow({ roadId, title, value, color, sub }: { roadId: RoadId; title: string; value: string; color: string; sub: ReactNode }) {
  const { dispatch } = useStudio();
  return (
    <li>
      <button type="button" className={styles.row} style={tone(color)}
        onClick={() => dispatch({ type: 'select', selection: { kind: 'road', id: roadId } })}
        onMouseEnter={() => dispatch({ type: 'hover', roadId })}
        onMouseLeave={() => dispatch({ type: 'hover', roadId: null })}>
        <span className={styles.rowTitle}>{title}</span>
        <span className={styles.rowValue}>{value}</span>
        <span className={styles.rowSub}>{sub}</span>
      </button>
    </li>
  );
}

function ModelBrief() {
  const { state, dispatch } = useStudio();
  const { network } = state.document;
  const sensors = (network.sensors ?? []).filter(sensor => sensor.reading !== null);
  const boundary = network.junctions.flatMap(junction => [
    ...junction.externalInflow ? [{ junction, kind: 'inflow' as const, value: junction.externalInflow }] : [],
    ...junction.externalOutflow ? [{ junction, kind: 'outflow' as const, value: junction.externalOutflow }] : [],
  ]);
  const select = (id: JunctionId) => dispatch({ type: 'select', selection: { kind: 'junction', id } });
  return (
    <Brief kicker="Model · structure"
      title={`${network.junctions.length} junctions, ${network.roads.length} one-way roads`}
      text={`Every road is an unknown and every junction an equation. ${sensors.length} sensor reading${sensors.length === 1 ? '' : 's'} and ${boundary.length} boundary flow${boundary.length === 1 ? '' : 's'} anchor the system.`}>
      {boundary.length > 0 && (
        <div className={styles.section} style={{ gap: 0, paddingTop: 8 }}>
          <span className={styles.kicker}>Boundary flows</span>
          <ul className={styles.rows}>
            {boundary.map(({ junction, kind, value }) => (
              <li key={`${junction.id}:${kind}`}>
                <button type="button" className={styles.row} onClick={() => select(junction.id)}>
                  <span className={styles.rowTitle}>{junction.name}</span>
                  <span className={styles.rowValue}>{kind === 'inflow' ? 'in' : 'out'} {flowText(value)}</span>
                  <span className={styles.rowSub}>Junction {junction.id} · boundary {kind}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Brief>
  );
}

const HEADLINE_TITLE: Record<Headline, string> = {
  empty: 'No network yet',
  invalid: 'Input needs attention',
  unique: 'Exactly one solution',
  infinite: 'Multiple possible solutions',
  inconsistent: 'No solution',
  infeasible: 'Physically infeasible',
};

function SolveBrief() {
  const { state, derived, dispatch } = useStudio();
  const { network } = state.document;
  const { result, observability, headline } = derived;
  const total = network.roads.length;
  const determined = observability.counts?.determined ?? 0;
  const active = (network.sensors ?? []).filter(sensor => sensor.enabled && sensor.reading !== null).length;
  const unresolved = result.algebraicStatus === 'infinite' ? observability.unresolved : [];
  const text = headline === 'empty' ? 'Add junctions and directed roads in Model. Their conservation equations appear here.'
    : headline === 'invalid' ? 'The network input has problems, so no equations can be solved yet.'
      : headline === 'inconsistent' ? 'The readings and boundary flows contradict junction conservation. No flow assignment satisfies every equation.'
        : headline === 'infinite'
          ? `${determined} of ${total} roads are determined from ${active} reading${active === 1 ? '' : 's'}. ${unresolved.length} road${unresolved.length === 1 ? ' remains' : 's remain'} unresolved: the readings fix how they relate, not what they carry.`
          : `${determined} of ${total} roads are determined from ${active} reading${active === 1 ? '' : 's'} and conservation.`;

  return (
    <Brief kicker="Solve · result" title={HEADLINE_TITLE[headline]} text={text}>
      {!result.valid && (
        <div className={styles.section}>
          <ul className={styles.equations} aria-label="Input issues">
            {result.issues.map(issue => (
              <li key={`${issue.code}:${issue.entity}:${issue.id}:${issue.field}`}>
                {issue.entity} {issue.id}: {issue.code.replaceAll('-', ' ')} ({issue.field})
              </li>
            ))}
          </ul>
        </div>
      )}
      {unresolved.length > 0 && (
        <div className={styles.section} style={{ gap: 0, paddingTop: 8 }}>
          <span className={styles.kicker}>Unresolved roads · what is known</span>
          <ul className={styles.rows}>
            {unresolved.map(roadId => (
              <RoadRow key={roadId} roadId={roadId} title={roadLabel(state.document, roadId)} value={`? ${roadId}`}
                color={LOOK_STYLE.unresolved.color} sub={relationFor(result, roadId)?.text ?? 'No fixed relation with its neighbours'} />
            ))}
          </ul>
        </div>
      )}
      {result.valid && network.junctions.length > 0 && (
        <div className={styles.section}>
          <span className={styles.kicker}>Equations · conservation at each junction</span>
          <ul className={styles.equations} aria-label="Junction conservation equations">
            {network.junctions.map(junction => {
              const { incoming, outgoing } = junctionSides(network, junction.id, () => null);
              return <li key={junction.id}><span>{symbolicSide(incoming)} = {symbolicSide(outgoing)}</span><small>{junction.id}</small></li>;
            })}
            {derived.sensors.filter(sensor => sensor.reading !== null).map(sensor => (
              <li key={sensor.id} data-inactive={sensor.enabled ? undefined : ''}>
                <span>{sensor.roadId} = {flowText(sensor.reading)}</span>
                <small>{sensor.enabled ? (sensor.synthetic ? 'synthetic sensor' : 'entered reading') : 'last reading, inactive'}</small>
              </li>
            ))}
          </ul>
          <dl className={styles.facts}>
            <dt>Rank (unknowns)</dt><dd>rank(A) = {result.rank} of {result.unknownCount} unknown roads</dd>
            <dt>Rank (full)</dt><dd>{result.systemRank} of {result.equationSystem?.columnRoadIds.length ?? 0} roads, junction equations plus readings</dd>
            <dt>Free</dt><dd>{result.freeRoadIds.length ? result.freeRoadIds.join(', ') : 'none'}</dd>
          </dl>
          <p className={styles.muted}>{feasibilityText(result)}</p>
          <button type="button" className={styles.button} style={{ alignSelf: 'flex-start' }}
            onClick={() => dispatch({ type: 'set-verify-open', open: true })}>
            Open verification
          </button>
        </div>
      )}
    </Brief>
  );
}

function DiscoverBrief() {
  const { state, derived } = useStudio();
  const { document } = state;
  const { discover, result } = derived;
  const total = document.network.roads.length;
  const steps = discover.readingsToResolveAll;
  const title = steps === 0 ? 'Nothing left to resolve'
    : steps === null ? 'Single readings cannot resolve every road'
      : `${steps} reading${steps === 1 ? '' : 's'} would resolve all ${total} roads`;
  const text = steps === 0 ? 'Every road is already determined.'
    : steps === null
      ? (result.algebraicStatus === 'infinite'
        ? 'Even the best sequence of single readings leaves some roads open. The candidates below still each reveal more.'
        : 'Placement advice needs a consistent system with unresolved roads.')
      : `Measuring ${discover.greedyRoadIds.map(id => `${roadLabel(document, id)} (${id})`).join(' and ')} would determine every road.`;
  return (
    <Brief kicker="Discover · sensor placement" title={title} text={text}>
      {discover.groups.length > 0 && (
        <div className={styles.section} style={{ gap: 0, paddingTop: 8 }}>
          <span className={styles.kicker}>Candidate locations</span>
          <ul className={styles.rows}>
            {discover.groups.map(group => {
              const [first, ...others] = group.roadIds;
              return (
                <RoadRow key={group.roadIds.join('|')} roadId={first} title={`Measure ${first} · ${roadLabel(document, first)}`}
                  value={`+${group.resolvesRoadIds.length}`} color="var(--ink-1)"
                  sub={<>reveals +{group.resolvesRoadIds.length} roads: {group.resolvesRoadIds.join(', ')}
                    {others.length > 0 && <> · equivalent: {others.join(', ')}</>}</>} />
              );
            })}
          </ul>
        </div>
      )}
      <div className={styles.section}>
        <p className={styles.muted}>A recommendation is a location, not a reading. Values appear only once a sensor reports.</p>
      </div>
    </Brief>
  );
}

function BlackoutBrief() {
  const { state, derived, dispatch } = useStudio();
  const { document, mode } = state;
  const { network } = document;
  const sensors = derived.sensors.filter(sensor => sensor.reading !== null);
  const lost = derived.lostRoadIds.size;
  const now = derived.observability.counts?.determined ?? 0;
  const total = network.roads.length;
  // Each preview re-runs the engine with one online sensor switched off.
  const holds = useMemo(() => new Map(derived.sensors.filter(sensor => sensor.enabled && sensor.reading !== null).map(sensor =>
    [sensor.id, analyzeMeasurementChange(network, { kind: 'sensor-enabled', sensorId: sensor.id, enabled: false }).lostRoadIds])),
  [network, derived.sensors]);
  const offline = sensors.filter(sensor => !sensor.enabled).length;
  const title = lost ? `${lost} road${lost === 1 ? '' : 's'} lost` : offline ? 'No roads lost' : 'All sensors online';
  const text = lost
    ? `Visibility fell from ${derived.baselineDeterminedCount} to ${now} of ${total} roads. Roads marked lost had a value until their sensors stopped reporting.`
    : 'Switch a sensor off to see which roads depend on it.';
  return (
    <Brief kicker="Blackout · sensor failure" title={title} text={text}>
      <div className={styles.section} style={{ gap: 0, paddingTop: 6 }}>
        <span className={styles.kicker}>Sensors</span>
        {!sensors.length && <p className={styles.muted} style={{ paddingTop: 8 }}>No readings in this network.</p>}
        <ul className={styles.rows}>
          {sensors.map(sensor => {
            const color = sensor.enabled ? 'var(--green)' : 'var(--coral)';
            const held = holds.get(sensor.id) ?? [];
            const look = roadLook(derived, mode, sensor.roadId);
            return (
              <li key={sensor.id} className={styles.row} style={tone(color)}
                onMouseEnter={() => dispatch({ type: 'hover', roadId: sensor.roadId })}
                onMouseLeave={() => dispatch({ type: 'hover', roadId: null })}>
                <span className={styles.rowTitle}>
                  <span className={styles.mono} style={{ color }}>{sensor.roadId}</span> · {roadLabel(document, sensor.roadId)}
                  {sensor.synthetic && <span className={styles.muted}> · synthetic</span>}
                </span>
                <button type="button" className={styles.switch} aria-pressed={!sensor.enabled}
                  aria-label={sensor.enabled ? `Black out ${sensor.roadId}` : `Restore ${sensor.roadId}`}
                  onClick={() => dispatch({ type: 'set-measurement-enabled', roadId: sensor.roadId, enabled: !sensor.enabled })} />
                <span className={styles.rowSub}>
                  {sensor.enabled
                    ? `Holds ${held.length} road${held.length === 1 ? '' : 's'}${held.length ? `: ${held.join(', ')}` : ' (redundant reading)'}`
                    : `Offline · last reading ${flowText(sensor.reading)}, inactive${look.lost ? ' · its road is lost' : ''}`}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </Brief>
  );
}
