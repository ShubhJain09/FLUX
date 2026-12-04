import { createContext, use, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import type { RoadId } from '../../../core/index';
import { hasGeography, type StudioDocument } from '../model/document';
import { editDocument, type EditorAction } from '../model/editor';
import { loadSavedDocument, saveDocument } from '../model/persistence';
import { scenario, type ScenarioId } from '../model/scenarios';
import { buildStudioDerived, type Selection, type StudioDerived } from './studioView';

export type ViewMode = 'map' | 'schematic';
export type Tool = 'select' | 'add-junction' | 'add-road';
/** The four workspace modes of the approved Studio (keys 1–4). */
export type StudioMode = 'model' | 'solve' | 'discover' | 'blackout';
export type CameraView = '3d' | 'plan';
export type LayerId = 'buildings' | 'values' | 'dots' | 'grid' | 'districts';
export type LedgerFocus = 'measured' | 'inferred' | 'unresolved' | null;

export interface StudioState {
  document: StudioDocument;
  /** Scenario the document started from, or null after an import or restored session. */
  scenarioId: ScenarioId | null;
  /** True once the user changes the loaded scenario; Reset restores the scenario. */
  edited: boolean;
  selection: Selection;
  viewMode: ViewMode;
  tool: Tool;
  /** First endpoint chosen while drawing a road. */
  pendingRoadSource: string | null;
  verifyOpen: boolean;
  mode: StudioMode;
  cameraView: CameraView;
  layers: Record<LayerId, boolean>;
  /** Road under the pointer anywhere (map, chip, ledger cell, panel row); links all views. */
  hover: RoadId | null;
  /** Ledger filter: emphasise one status group. */
  focus: LedgerFocus;
  layersOpen: boolean;
  /** Set while a cloud workspace project is open; null for the browser's local network. */
  cloud: CloudLink | null;
}

export interface CloudLink {
  projectId: string;
  name: string;
  /** Revision this editor loaded or last saved; saves are refused if the cloud moved on. */
  revision: number;
  status: 'loading' | 'saved' | 'dirty' | 'saving' | 'conflict' | 'error';
  message?: string;
}

export type StudioAction =
  | EditorAction
  | { type: 'load-scenario'; id: ScenarioId }
  | { type: 'select'; selection: Selection }
  | { type: 'set-view'; viewMode: ViewMode }
  | { type: 'set-tool'; tool: Tool }
  | { type: 'pick-road-endpoint'; junctionId: string }
  | { type: 'set-verify-open'; open: boolean }
  | { type: 'set-mode'; mode: StudioMode }
  | { type: 'set-camera'; cameraView: CameraView }
  | { type: 'toggle-layer'; layer: LayerId }
  | { type: 'set-layers-open'; open: boolean }
  | { type: 'hover'; roadId: RoadId | null }
  | { type: 'set-focus'; focus: LedgerFocus }
  /** Esc: close Layers first, then clear selection and focus. */
  | { type: 'escape' }
  | { type: 'cloud-opened'; projectId: string; name: string; revision: number; document: StudioDocument }
  | { type: 'cloud-status'; status: CloudLink['status']; message?: string }
  | { type: 'cloud-saved'; revision: number; projectId?: string; name?: string }
  | { type: 'cloud-detach' };

function selectionExists(document: StudioDocument, selection: Selection) {
  if (!selection) return true;
  const list = selection.kind === 'road' ? document.network.roads : document.network.junctions;
  return list.some(({ id }) => id === selection.id);
}

export function studioReducer(state: StudioState, action: StudioAction): StudioState {
  switch (action.type) {
    case 'cloud-opened':
      return { ...state, document: action.document, scenarioId: null, edited: false, selection: null, focus: null, hover: null,
        viewMode: hasGeography(action.document) ? state.viewMode : 'schematic',
        cloud: { projectId: action.projectId, name: action.name, revision: action.revision, status: 'saved' } };
    case 'cloud-status':
      return state.cloud ? { ...state, cloud: { ...state.cloud, status: action.status, ...action.message ? { message: action.message } : {} } } : state;
    case 'cloud-saved':
      return state.cloud ? { ...state, cloud: { ...state.cloud, revision: action.revision, status: 'saved',
        ...action.projectId ? { projectId: action.projectId } : {}, ...action.name ? { name: action.name } : {} } } : state;
    case 'cloud-detach':
      return { ...state, cloud: null };
    case 'load-scenario': {
      const document = scenario(action.id).build();
      // Fictional networks have no real geography: show them only in the schematic.
      const viewMode = hasGeography(document) ? state.viewMode : 'schematic';
      return { ...state, document, viewMode, scenarioId: action.id, edited: false, selection: null, pendingRoadSource: null,
        focus: null, hover: null, cloud: null };
    }
    case 'select':
      return { ...state, selection: action.selection };
    case 'set-view':
      return { ...state, viewMode: action.viewMode };
    case 'set-tool':
      return { ...state, tool: action.tool, pendingRoadSource: null };
    case 'set-verify-open':
      return { ...state, verifyOpen: action.open };
    case 'set-mode':
      return { ...state, mode: action.mode, focus: null };
    case 'set-camera':
      return { ...state, cameraView: action.cameraView, viewMode: 'map' };
    case 'toggle-layer':
      return { ...state, layers: { ...state.layers, [action.layer]: !state.layers[action.layer] } };
    case 'set-layers-open':
      return { ...state, layersOpen: action.open };
    case 'hover':
      return state.hover === action.roadId ? state : { ...state, hover: action.roadId };
    case 'set-focus':
      return { ...state, focus: state.focus === action.focus ? null : action.focus };
    case 'escape':
      if (state.layersOpen) return { ...state, layersOpen: false };
      if (state.verifyOpen) return { ...state, verifyOpen: false };
      return { ...state, selection: null, focus: null, pendingRoadSource: null, tool: 'select' };
    case 'pick-road-endpoint': {
      if (!state.pendingRoadSource) return { ...state, pendingRoadSource: action.junctionId };
      if (state.pendingRoadSource === action.junctionId) return { ...state, pendingRoadSource: null };
      const document = editDocument(state.document, {
        type: 'add-road', sourceId: state.pendingRoadSource, targetId: action.junctionId,
      });
      const added = document.network.roads.at(-1);
      return {
        ...state, document, pendingRoadSource: null, edited: state.edited || document !== state.document,
        selection: added && document !== state.document ? { kind: 'road', id: added.id } : state.selection,
      };
    }
    default: {
      const document = editDocument(state.document, action);
      if (document === state.document) return state;
      const selection = action.type === 'add-junction'
        ? { kind: 'junction' as const, id: document.network.junctions.at(-1)!.id }
        : selectionExists(document, state.selection) ? state.selection : null;
      // Imports detach from the cloud project; edits mark it as having unsaved changes.
      const cloud = action.type === 'load' ? null
        : state.cloud && state.cloud.status === 'saved' ? { ...state.cloud, status: 'dirty' as const } : state.cloud;
      return { ...state, document, selection, cloud, edited: true, scenarioId: action.type === 'load' ? null : state.scenarioId };
    }
  }
}

function initialState(): StudioState {
  const saved = loadSavedDocument();
  return {
    document: saved ?? scenario('unique').build(), scenarioId: saved ? null : 'unique', edited: Boolean(saved),
    selection: null, viewMode: saved && !hasGeography(saved) ? 'schematic' : 'map', tool: 'select',
    pendingRoadSource: null, verifyOpen: false,
    mode: 'solve', cameraView: '3d', hover: null, focus: null, layersOpen: false,
    layers: { buildings: true, values: true, dots: true, grid: true, districts: true },
    cloud: null,
  };
}

interface StudioContextValue {
  state: StudioState;
  derived: StudioDerived;
  dispatch: (action: StudioAction) => void;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export function StudioProvider({ children, initial }: { children: ReactNode; initial?: StudioState }) {
  const [state, dispatch] = useReducer(studioReducer, initial, value => value ?? initialState());
  // The engine runs once per document change; every panel reads this single result.
  const derived = useMemo(() => buildStudioDerived(state.document), [state.document]);
  // The browser's local network is autosaved, but never replaced by an opened cloud project.
  const cloudOpen = state.cloud !== null;
  useEffect(() => { if (!cloudOpen) saveDocument(state.document); }, [state.document, cloudOpen]);
  const value = useMemo(() => ({ state, derived, dispatch }), [state, derived]);
  return <StudioContext value={value}>{children}</StudioContext>;
}

export function useStudio() {
  const value = use(StudioContext);
  if (!value) throw new Error('useStudio must be used inside StudioProvider');
  return value;
}
