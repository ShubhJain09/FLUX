import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { FluxSymbol, FluxWordmark } from '../../../components/brand/Brand';
import { parseDocument, serializeDocument } from '../model/persistence';
import { scenarios, type ScenarioId } from '../model/scenarios';
import { AccountMenu } from '../../account/AccountMenu';
import { CloudSync } from './CloudSync';
import { useStudio, type LayerId, type StudioMode } from '../state/StudioStore';
import styles from './StudioBar.module.css';

const MODES: { id: StudioMode; label: string }[] = [
  { id: 'model', label: 'Model' },
  { id: 'solve', label: 'Solve' },
  { id: 'discover', label: 'Discover' },
  { id: 'blackout', label: 'Blackout' },
];

const LAYERS: { id: LayerId; label: string }[] = [
  { id: 'buildings', label: 'Buildings' },
  { id: 'values', label: 'Values' },
  { id: 'dots', label: 'Traffic dots' },
  { id: 'grid', label: 'Analytical grid' },
  { id: 'districts', label: 'District names' },
];

/** Keyboard shortcuts must never fire while the user types or picks from a list. */
function isTyping(target: EventTarget | null) {
  return target instanceof HTMLElement
    && (target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName));
}

/** Closes a popover when the pointer goes down outside it. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) close();
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [open, close]);
  return ref;
}

/**
 * Top bar of the approved Studio: brand, the four workspace modes (keys 1–4), scenario and file
 * actions, Layers, and the 3D / Plan / Schematic view toggle (P switches 3D and Plan).
 * `mapAvailable` is false when WebGL failed or the network has no real geography.
 */
export function StudioBar({ mapAvailable, mapUnavailableReason }: { mapAvailable: boolean; mapUnavailableReason: string }) {
  const { state, dispatch } = useStudio();

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
      const index = ['1', '2', '3', '4'].indexOf(event.key);
      if (index >= 0) {
        dispatch({ type: 'set-mode', mode: MODES[index].id });
      } else if (event.key.toLowerCase() === 'p' && mapAvailable) {
        dispatch({ type: 'set-camera', cameraView: state.cameraView === '3d' ? 'plan' : '3d' });
      } else if (event.key === 'Escape') {
        // The verify drawer closes itself on Esc; only step in when it is not the top layer.
        if (state.verifyOpen && !state.layersOpen) return;
        event.preventDefault();
        dispatch({ type: 'escape' });
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dispatch, mapAvailable, state.cameraView, state.verifyOpen, state.layersOpen]);

  return (
    <header className={styles.bar} data-component="StudioBar" data-label-reserve>
      <a className={styles.brand} href="/" aria-label="FLUX home">
        <FluxSymbol size={26} />
        <span className={styles.wordmark}><FluxWordmark height={14} /></span>
      </a>
      <span className={styles.product}>Studio</span>

      <ScenarioControls />
      <CloudSync />

      <nav className={styles.tabs} role="tablist" aria-label="Workspace mode">
        {MODES.map((mode, index) => (
          <button
            key={mode.id} type="button" role="tab" className={styles.tab}
            aria-selected={state.mode === mode.id} title={`${mode.label} (${index + 1})`}
            onClick={() => dispatch({ type: 'set-mode', mode: mode.id })}
          >
            <span className={styles.tabNumber}>0{index + 1}</span>{mode.label}
            <span className={styles.underline} aria-hidden="true" />
          </button>
        ))}
      </nav>

      <div className={styles.right}>
        <button
          type="button" className={styles.verify} aria-pressed={state.verifyOpen} aria-label="Verify by substitution"
          title="Substitute the solution back into every equation"
          onClick={() => dispatch({ type: 'set-verify-open', open: !state.verifyOpen })}
        >
          Verify<span className={styles.long}> by substitution</span>
        </button>
        <LayersPopover />
        <div className={styles.segmented} role="radiogroup" aria-label="Canvas view">
          {(['3d', 'plan'] as const).map(camera => (
            <button
              key={camera} type="button" role="radio" className={styles.segment}
              aria-checked={mapAvailable && state.viewMode === 'map' && state.cameraView === camera}
              disabled={!mapAvailable}
              title={mapAvailable ? `${camera === '3d' ? 'Perspective' : 'Top-down plan'} view (P)` : mapUnavailableReason}
              onClick={() => dispatch({ type: 'set-camera', cameraView: camera })}
            >
              {camera === '3d' ? '3D' : 'Plan'}
            </button>
          ))}
          <button
            type="button" role="radio" className={styles.segment} aria-checked={!mapAvailable || state.viewMode === 'schematic'}
            title="Schematic network diagram" onClick={() => dispatch({ type: 'set-view', viewMode: 'schematic' })}
          >
            Schematic
          </button>
        </div>
        <AccountMenu variant="studio" />
      </div>
    </header>
  );
}

function LayersPopover() {
  const { state, dispatch } = useStudio();
  const ref = useDismiss(state.layersOpen, () => dispatch({ type: 'set-layers-open', open: false }));
  return (
    <div className={styles.popoverAnchor} ref={ref}>
      <button
        type="button" className={styles.control} aria-expanded={state.layersOpen} aria-haspopup="true"
        onClick={() => dispatch({ type: 'set-layers-open', open: !state.layersOpen })}
      >
        <svg width="13" height="13" viewBox="0 0 13 13" aria-hidden="true">
          <path d="M6.5 1 L12 4 L6.5 7 L1 4 Z" fill="none" stroke="#F4F0EB" strokeWidth="1.1" />
          <path d="M1 6.8 L6.5 9.8 L12 6.8" fill="none" stroke="#B8B2AA" strokeWidth="1.1" />
        </svg>
        Layers
      </button>
      {state.layersOpen && (
        <div className={styles.popover} role="group" aria-label="Layers">
          {LAYERS.map(layer => (
            <button
              key={layer.id} type="button" role="switch" className={styles.switchRow}
              aria-checked={state.layers[layer.id]} onClick={() => dispatch({ type: 'toggle-layer', layer: layer.id })}
            >
              {layer.label}
              <span className={styles.switch} aria-hidden="true"><span /></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Scenario select plus Reset / Export JSON / Import, grouped in a compact File popover. */
function ScenarioControls() {
  const { state, dispatch } = useStudio();
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileOpen, setFileOpen] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const ref = useDismiss(fileOpen, () => setFileOpen(false));

  function exportDocument() {
    const blob = new Blob([serializeDocument(state.document)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `flux-${state.document.network.id}.json`;
    link.click();
    // Revoking synchronously can cancel the download in some browsers; release it after the click.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setFileOpen(false);
  }

  async function importDocument(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    setFileOpen(false);
    if (!file) return;
    const parsed = parseDocument(await file.text());
    if ('error' in parsed) {
      setImportError(parsed.error);
      return;
    }
    setImportError(null);
    dispatch({ type: 'load', document: parsed });
  }

  return (
    <div className={styles.scenario}>
      <label className={styles.selectLabel}>
        <span className={styles.visuallyHidden}>Scenario</span>
        <select
          className={styles.select} value={state.scenarioId ?? ''} data-testid="scenario-select"
          onChange={event => dispatch({ type: 'load-scenario', id: event.target.value as ScenarioId })}
        >
          {state.scenarioId === null && <option value="" disabled>Edited network</option>}
          {scenarios.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </select>
      </label>
      <div className={styles.popoverAnchor} ref={ref}>
        <button type="button" className={styles.control} aria-expanded={fileOpen} aria-haspopup="true"
          onClick={() => setFileOpen(open => !open)}>
          File
          <svg width="9" height="6" viewBox="0 0 9 6" aria-hidden="true"><path d="M1 1 L4.5 4.5 L8 1" fill="none" stroke="currentColor" strokeWidth="1.2" /></svg>
        </button>
        {fileOpen && (
          <div className={styles.popover} data-align="left" role="group" aria-label="File">
            <button type="button" className={styles.menuItem} title="Reload the scenario and discard edits"
              onClick={() => { dispatch({ type: 'load-scenario', id: state.scenarioId ?? 'unique' }); setFileOpen(false); }}>
              Reset
            </button>
            <button type="button" className={styles.menuItem} onClick={exportDocument}>Export JSON</button>
            <button type="button" className={styles.menuItem} onClick={() => fileInput.current?.click()}>Import</button>
          </div>
        )}
        <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={importDocument} />
      </div>
      {importError && <p className={styles.error} role="alert">{importError}</p>}
    </div>
  );
}
