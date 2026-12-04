import type { StudioDocument } from './document';

const STORAGE_KEY = 'flux.studio.document.v1';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Structural check for imported files. Numeric validity (finite, non-negative, endpoints exist) is
 * left to the engine's own validator so there is exactly one definition of a valid network.
 */
export function parseDocument(text: string): StudioDocument | { error: string } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { error: 'This file is not valid JSON.' };
  }
  if (!isRecord(data) || data.version !== 1) return { error: 'This is not a FLUX Studio network (version 1).' };
  const { network, layout } = data;
  if (!isRecord(network) || !Array.isArray(network.junctions) || !Array.isArray(network.roads)) {
    return { error: 'The file has no junctions or roads.' };
  }
  if (!isRecord(layout) || !isRecord(layout.geo) || !isRecord(layout.schematic)) {
    return { error: 'The file has no layout.' };
  }
  const place = isRecord(data.place) && typeof data.place.region === 'string' && typeof data.place.name === 'string'
    ? { region: data.place.region, name: data.place.name, ...data.place.fictional === true ? { fictional: true } : {} }
    : null;
  return {
    ...place ? { place } : {},
    version: 1,
    title: typeof data.title === 'string' ? data.title : 'Imported network',
    network: network as unknown as StudioDocument['network'],
    layout: layout as unknown as StudioDocument['layout'],
    roadGeometry: isRecord(data.roadGeometry) ? data.roadGeometry as StudioDocument['roadGeometry'] : {},
    roadLabels: isRecord(data.roadLabels) ? data.roadLabels as StudioDocument['roadLabels'] : {},
    provenance: typeof data.provenance === 'string' ? data.provenance : 'Imported network.',
  };
}

export function serializeDocument(document: StudioDocument) {
  return JSON.stringify(document, null, 2);
}

export function saveDocument(document: StudioDocument) {
  try {
    localStorage.setItem(STORAGE_KEY, serializeDocument(document));
  } catch {
    // Storage can be full or disabled (private mode); Studio keeps working without persistence.
  }
}

export function loadSavedDocument(): StudioDocument | null {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    if (!text) return null;
    const parsed = parseDocument(text);
    return 'error' in parsed ? null : parsed;
  } catch {
    return null;
  }
}

export function clearSavedDocument() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignored for the same reason as saveDocument.
  }
}
