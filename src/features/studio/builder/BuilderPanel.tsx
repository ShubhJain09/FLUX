import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Junction, Road } from '../../../core/index';
import { junctionName, roadLabel, roadMeasurement } from '../model/document';
import { scenario } from '../model/scenarios';
import { useStudio, type Tool } from '../state/StudioStore';
import styles from './BuilderPanel.module.css';
import { FlowField, TextField } from './CommitField';
import { freeSchematicPoint } from './placement';
import { PRESENTATION_TEXT, presentationTone } from './statusText';

const TOOLS: readonly { id: Tool; label: string }[] = [
  { id: 'select', label: 'Select' },
  { id: 'add-junction', label: 'Add junction' },
  { id: 'add-road', label: 'Add road' },
];

/** Row elements keyed by `kind:id`, so a selection made anywhere scrolls its row into view. */
function useRowRefs() {
  const rows = useRef(new Map<string, HTMLLIElement>());
  return {
    rows,
    register: (key: string) => (element: HTMLLIElement | null) => {
      if (element) rows.current.set(key, element);
      else rows.current.delete(key);
    },
  };
}

/** `embedded`: shown inside the context panel, which already titles the network. */
export function BuilderPanel({ embedded = false }: { embedded?: boolean }) {
  const { state, dispatch } = useStudio();
  const { document } = state;
  const { rows, register } = useRowRefs();
  const selectedKey = state.selection ? `${state.selection.kind}:${state.selection.id}` : null;

  // Embedded below an inspector, scrolling to the row would push the inspector out of view.
  useEffect(() => {
    if (selectedKey && !embedded) rows.current.get(selectedKey)?.scrollIntoView({ block: 'nearest' });
  }, [selectedKey, rows, embedded]);

  const current = state.scenarioId ? scenario(state.scenarioId) : null;
  const { junctions, roads } = document.network;

  return (
    <div className={styles.panel} data-component="BuilderPanel">
      {!embedded && <section className={styles.section} aria-labelledby="builder-title">
        <p className={styles.kicker}>Network</p>
        <h2 id="builder-title" className={styles.title}>{current && !state.edited ? current.name : current ? `${current.name} · edited` : 'Edited network'}</h2>
        {current && <p className={styles.summary}>{current.summary}</p>}
        <p className={styles.provenance}>{document.provenance}</p>
      </section>}
      {embedded && <p className={styles.kicker} style={{ margin: 0, padding: '14px 16px 0' }}>Network editor</p>}

      <ToolSwitcher />

      <section className={styles.section} aria-labelledby="builder-add">
        <h3 id="builder-add" className={styles.kicker}>Add</h3>
        <button
          type="button" className={styles.button}
          onClick={() => dispatch({ type: 'add-junction', at: {
            schematic: freeSchematicPoint(document.layout.schematic, roads),
          } })}
        >
          <span aria-hidden="true">+ </span>Add junction
        </button>
        <RoadForm junctions={junctions} />
      </section>

      <section className={styles.section} aria-labelledby="builder-junctions">
        <h3 id="builder-junctions" className={styles.kicker}>Junctions <span className={styles.count}>{junctions.length}</span></h3>
        {junctions.length === 0
          ? <p className={styles.empty}>No junctions yet. Add one above, or choose Add junction and click the canvas.</p>
          : (
            <ul className={styles.list}>
              {junctions.map(junction => (
                <JunctionRow key={junction.id} junction={junction}
                  selected={selectedKey === `junction:${junction.id}`} rowRef={register(`junction:${junction.id}`)} />
              ))}
            </ul>
          )}
      </section>

      <section className={styles.section} aria-labelledby="builder-roads">
        <h3 id="builder-roads" className={styles.kicker}>Roads <span className={styles.count}>{roads.length}</span></h3>
        {roads.length === 0
          ? <p className={styles.empty}>No roads yet. Connect two junctions with the form above or the Add road tool.</p>
          : (
            <ul className={styles.list}>
              {roads.map(road => (
                <RoadRow key={road.id} road={road}
                  selected={selectedKey === `road:${road.id}`} rowRef={register(`road:${road.id}`)} />
              ))}
            </ul>
          )}
      </section>
    </div>
  );
}

function ToolSwitcher() {
  const { state, dispatch } = useStudio();
  const pending = state.pendingRoadSource;
  const hint = state.tool === 'add-junction' ? 'Click the schematic canvas to place a junction.'
    : state.tool === 'add-road'
      ? pending ? `From ${junctionName(state.document, pending)}: pick the destination junction.`
        : 'Pick the source junction, then the destination.'
      : 'Click a road or junction to inspect it. Drag junctions to rearrange.';
  return (
    <section className={styles.section}>
      <fieldset className={styles.tools}>
        <legend className={styles.kicker}>Tool</legend>
        <div className={styles.segmented}>
          {TOOLS.map(tool => (
            <label key={tool.id} className={styles.segment}>
              <input
                type="radio" name="studio-tool" value={tool.id} checked={state.tool === tool.id}
                onChange={() => dispatch({ type: 'set-tool', tool: tool.id })}
              />
              <span>{tool.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className={styles.hint} aria-live="polite">{hint}</p>
    </section>
  );
}

function RoadForm({ junctions }: { junctions: readonly Junction[] }) {
  const { dispatch } = useStudio();
  const [sourceId, setSourceId] = useState('');
  const [targetId, setTargetId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const exists = (id: string) => junctions.some(junction => junction.id === id);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!exists(sourceId) || !exists(targetId)) return setError('Choose a source and a destination junction.');
    if (sourceId === targetId) return setError('Choose two different junctions.');
    setError(null);
    dispatch({ type: 'add-road', sourceId, targetId });
  }

  const options = junctions.map(junction => <option key={junction.id} value={junction.id}>{junction.name}</option>);
  return (
    <form className={styles.roadForm} onSubmit={submit} aria-label="New road" noValidate>
      <span className={styles.fieldLabel}>New road</span>
      <div className={styles.roadFormRow}>
        <label className={styles.visuallyHidden} htmlFor="new-road-source">Source junction</label>
        <select id="new-road-source" className={styles.select} value={sourceId} onChange={event => setSourceId(event.target.value)}>
          <option value="">From…</option>
          {options}
        </select>
        <span className={styles.arrow} aria-hidden="true">→</span>
        <label className={styles.visuallyHidden} htmlFor="new-road-target">Destination junction</label>
        <select id="new-road-target" className={styles.select} value={targetId} onChange={event => setTargetId(event.target.value)}>
          <option value="">To…</option>
          {options}
        </select>
        <button type="submit" className={styles.button} aria-label="Add road">Add</button>
      </div>
      {error && <p className={styles.fieldError} role="alert">{error}</p>}
    </form>
  );
}

function JunctionRow({ junction, selected, rowRef }: {
  junction: Junction; selected: boolean; rowRef: (element: HTMLLIElement | null) => void;
}) {
  const { dispatch } = useStudio();
  const { id, name } = junction;
  const select = () => dispatch({ type: 'select', selection: { kind: 'junction', id } });
  return (
    <li ref={rowRef} className={styles.row} aria-current={selected ? 'true' : undefined} onClick={select}>
      <div className={styles.rowHead}>
        <button type="button" className={styles.idButton} onClick={select} aria-label={`Select junction ${name}`}>{id}</button>
        <TextField key={name} className={styles.grow} label={`Name of junction ${id}`} hideLabel value={name}
          onCommit={value => dispatch({ type: 'update-junction', id, name: value })} />
        <button type="button" className={styles.iconButton} aria-label={`Delete junction ${name}`} title="Delete junction"
          onClick={event => {
            event.stopPropagation();
            dispatch({ type: 'delete-junction', id });
          }}>
          ×
        </button>
      </div>
      <div className={styles.pair}>
        <FlowField key={`in:${junction.externalInflow}`} label="Inflow veh/h" value={junction.externalInflow}
          onCommit={value => value !== null && dispatch({ type: 'update-junction', id, externalInflow: value })} />
        <FlowField key={`out:${junction.externalOutflow}`} label="Outflow veh/h" value={junction.externalOutflow}
          onCommit={value => value !== null && dispatch({ type: 'update-junction', id, externalOutflow: value })} />
      </div>
    </li>
  );
}

function RoadRow({ road, selected, rowRef }: {
  road: Road; selected: boolean; rowRef: (element: HTMLLIElement | null) => void;
}) {
  const { state, derived, dispatch } = useStudio();
  const { document } = state;
  const { id } = road;
  const view = derived.roadById[id];
  const sensor = roadMeasurement(document, id);
  const offline = sensor !== null && !sensor.enabled && sensor.reading !== null;
  const tone = presentationTone(view?.presentation);
  const select = () => dispatch({ type: 'select', selection: { kind: 'road', id } });
  const label = roadLabel(document, id);

  return (
    <li ref={rowRef} className={styles.row} aria-current={selected ? 'true' : undefined} onClick={select}>
      <div className={styles.rowHead}>
        <button type="button" className={styles.idButton} onClick={select} aria-label={`Select road ${id}`}>{id}</button>
        <span className={styles.roadName} title={label}>{label === id ? 'Unnamed road' : label}</span>
        <span className={styles.status} data-tone={tone}>
          {view ? PRESENTATION_TEXT[view.presentation] : 'Not solved'}
          <span className={styles.statusValue}>{view?.label ?? '?'}</span>
        </span>
      </div>
      <p className={styles.endpoints}>
        {junctionName(document, road.sourceId)} <span aria-hidden="true">→</span><span className={styles.visuallyHidden}>to</span> {junctionName(document, road.targetId)}
      </p>
      <div className={styles.measureRow}>
        <FlowField
          key={`m:${sensor?.reading ?? 'none'}:${sensor?.enabled ?? ''}`} className={styles.grow}
          label={`Reading veh/h${sensor?.synthetic ? ' · synthetic' : ''}`} value={sensor?.reading ?? null}
          allowEmpty placeholder="No reading"
          onCommit={value => dispatch({ type: 'set-measurement', roadId: id, value })}
        />
        {sensor && sensor.reading !== null && (
          <button
            type="button" role="switch" aria-checked={sensor.enabled} className={styles.switch}
            onClick={event => {
              event.stopPropagation();
              dispatch({ type: 'set-measurement-enabled', roadId: id, enabled: !sensor.enabled });
            }}
          >
            <span className={styles.switchTrack} aria-hidden="true" />
            Sensor {sensor.enabled ? 'on' : 'off'}
          </button>
        )}
      </div>
      {offline && <p className={styles.offline}>Last reading {sensor.reading}, inactive. Not used as a measurement.</p>}
      <div className={styles.actions}>
        {sensor && (
          <button type="button" className={styles.textButton}
            onClick={() => dispatch({ type: 'set-measurement', roadId: id, value: null })}>
            Clear reading
          </button>
        )}
        <button type="button" className={styles.textButton} aria-label={`Reverse direction of road ${id}`}
          onClick={() => dispatch({ type: 'reverse-road', id })}>
          ⇄ Reverse
        </button>
        <button type="button" className={`${styles.textButton} ${styles.danger}`} aria-label={`Delete road ${id}`}
          onClick={event => {
            event.stopPropagation();
            dispatch({ type: 'delete-road', id });
          }}>
          Delete
        </button>
      </div>
    </li>
  );
}
