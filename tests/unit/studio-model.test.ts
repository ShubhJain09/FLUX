import { describe, expect, it } from 'vitest';
import geography from '../../fixtures/geo/bengaluru-cbd.json';
import { solveNetwork } from '../../src/core/index';
import { deriveRoad } from '../../src/features/studio/model/derivation';
import { relationFor } from '../../src/features/studio/model/relations';
import { editDocument, geoToSchematic, schematicToGeo } from '../../src/features/studio/model/editor';
import { parseDocument, serializeDocument } from '../../src/features/studio/model/persistence';
import { scenario } from '../../src/features/studio/model/scenarios';
import { buildVerification } from '../../src/features/studio/model/verification';
import { studioReducer, type StudioState } from '../../src/features/studio/state/StudioStore';
import { buildStudioDerived } from '../../src/features/studio/state/studioView';

function derived(id: Parameters<typeof scenario>[0]) {
  return buildStudioDerived(scenario(id).build());
}

describe('PS-08 demonstration scenarios (engine results, not literals)', () => {
  it('unique: 900 in, north 260 and central 340 measured, south inferred 300', () => {
    const { result, headline, verification } = derived('unique');
    expect(headline).toBe('unique');
    expect(result.algebraicStatus).toBe('unique');
    expect(result.feasibility.status).toBe('feasible');
    const values = Object.fromEntries(Object.entries(result.roads).map(([id, road]) => [id, road.value]));
    expect(values).toEqual({ n1: 260, n2: 260, c1: 340, c2: 340, s1: 300, s2: 300 });
    expect(result.roads.n1.status).toBe('measured');
    expect(result.roads.s1.status).toBe('inferred');
    expect(verification.kind).toBe('unique');
    if (verification.kind !== 'unique') return;
    expect(verification.allPass).toBe(true);
    expect(verification.maxResidual).toBe(0);
    const source = verification.checks.find(check => check.junctionId === 'A')!;
    expect(source.incomingTotal).toBe(900);
    expect(source.outgoingTotal).toBe(900);
  });

  it('multiple: central sensor off keeps north 260 and leaves only c + s = 640', () => {
    const { result, headline, verification, sensors } = derived('multiple');
    expect(headline).toBe('infinite');
    expect(result.algebraicStatus).toBe('infinite');
    expect(result.nullity).toBe(1);
    expect(result.roads.n1).toEqual({ status: 'measured', value: 260 });
    expect(result.roads.n2).toEqual({ status: 'inferred', value: 260 });
    for (const id of ['c1', 'c2', 's1', 's2']) expect(result.roads[id]).toEqual({ status: 'unresolved', value: null });
    expect(result.invariantSums).toContainEqual({ roadIds: ['c1', 's1'], sum: 640 });
    // The switched-off reading is retained as evidence but never used as a measurement.
    expect(sensors.find(sensor => sensor.roadId === 'c1')?.evidenceLabel).toBe('last reading, inactive');
    expect(verification.kind).toBe('representative');
    if (verification.kind !== 'representative') return;
    expect(verification.allPass).toBe(true);
    expect(verification.nonNegative).toBe(true);
    expect(verification.freeRoadIds.length).toBe(1);
  });

  it('no solution: exit 950 against 900 entering is inconsistent with contradiction evidence', () => {
    const { result, headline, verification, observability } = derived('no-solution');
    expect(headline).toBe('inconsistent');
    expect(result.algebraicStatus).toBe('inconsistent');
    expect(result.augmentedRank).toBeGreaterThan(result.rank);
    expect(observability.counts).toBeNull();
    expect(Object.values(result.roads).filter(road => road.status === 'inferred')).toEqual([]);
    expect(verification.kind).toBe('contradiction');
    if (verification.kind !== 'contradiction') return;
    expect(verification.balance).toEqual({ inflow: 900, outflow: 950, gap: 50 });
    expect(verification.eliminatedRows.length).toBeGreaterThan(0);
  });

  it('physically infeasible: north 260 and central 700 force south to −60', () => {
    const { result, headline, verification } = derived('infeasible');
    expect(headline).toBe('infeasible');
    expect(result.algebraicStatus).toBe('unique');
    expect(result.roads.s1).toEqual({ status: 'inferred', value: -60 });
    expect(result.feasibility.status).toBe('violated');
    expect(result.feasibility.violations).toContainEqual({ kind: 'negative', roadId: 's1', value: -60 });
    // The algebra still verifies: the solution is exact, just not physical.
    expect(verification.kind).toBe('unique');
    if (verification.kind === 'unique') expect(verification.allPass).toBe(true);
  });
});

describe('what is known about unresolved roads', () => {
  it('prefers an informative engine relation over a zero-constant echelon row', () => {
    const result = solveNetwork(scenario('multiple').build().network);
    expect(relationFor(result, 's1')?.text).toBe('s1 + c1 = 640');
    expect(relationFor(result, 'n1')).toBeNull();
  });
});

describe('derivation', () => {
  it('expresses south as 900 − north − central', () => {
    const document = scenario('unique').build();
    const derivation = deriveRoad(document.network, solveNetwork(document.network), 's1')!;
    expect(derivation.constant).toBe(900);
    expect(derivation.terms.map(({ roadId, coefficient }) => [roadId, coefficient]).sort())
      .toEqual([['c1', -1], ['n1', -1]]);
    expect(derivation.value).toBe(300);
  });

  it('does not derive unresolved or measured roads', () => {
    const document = scenario('multiple').build();
    const result = solveNetwork(document.network);
    expect(deriveRoad(document.network, result, 'c1')).toBeNull();
    expect(deriveRoad(document.network, result, 'n1')).toBeNull();
  });
});

describe('network editor', () => {
  const blank = scenario('blank').build();

  it('builds a user network from scratch and solves it', () => {
    let document = editDocument(blank, { type: 'add-junction', at: { schematic: { x: 100, y: 300 } } });
    document = editDocument(document, { type: 'add-junction', at: { schematic: { x: 500, y: 300 } } });
    document = editDocument(document, { type: 'add-junction', at: { schematic: { x: 900, y: 300 } } });
    document = editDocument(document, { type: 'update-junction', id: 'J1', externalInflow: 500 });
    document = editDocument(document, { type: 'update-junction', id: 'J3', externalOutflow: 500 });
    document = editDocument(document, { type: 'add-road', sourceId: 'J1', targetId: 'J2' });
    document = editDocument(document, { type: 'add-road', sourceId: 'J2', targetId: 'J3' });
    expect(document.network.roads.map(({ id }) => id)).toEqual(['r1', 'r2']);
    const result = solveNetwork(document.network);
    expect(result.algebraicStatus).toBe('unique');
    expect(result.roads.r1.value).toBe(500);
    expect(result.roads.r2.value).toBe(500);
  });

  it('rejects self-loops, invalid flows and unknown endpoints without changing the document', () => {
    const document = scenario('unique').build();
    expect(editDocument(document, { type: 'add-road', sourceId: 'A', targetId: 'A' })).toBe(document);
    expect(editDocument(document, { type: 'add-road', sourceId: 'A', targetId: 'Z' })).toBe(document);
    expect(editDocument(document, { type: 'update-junction', id: 'A', externalInflow: -1 })).toBe(document);
    expect(editDocument(document, { type: 'set-measurement', roadId: 'n1', value: Number.NaN })).toBe(document);
  });

  it('reverses direction and its street geometry together', () => {
    const document = scenario('unique').build();
    const reversed = editDocument(document, { type: 'reverse-road', id: 's2' });
    const road = reversed.network.roads.find(({ id }) => id === 's2')!;
    expect([road.sourceId, road.targetId]).toEqual(['B', 'S']);
    expect(reversed.roadGeometry.s2[0]).toEqual(document.roadGeometry.s2.at(-1));
  });

  it('deleting a junction removes its roads and their readings', () => {
    const document = editDocument(scenario('unique').build(), { type: 'delete-junction', id: 'N' });
    expect(document.network.roads.map(({ id }) => id).sort()).toEqual(['c1', 'c2', 's1', 's2']);
    expect(document.network.sensors?.map(({ roadId }) => roadId)).toEqual(['c1']);
  });

  it('switching a sensor off keeps the reading but removes it from the equations', () => {
    const off = editDocument(scenario('unique').build(), { type: 'set-measurement-enabled', roadId: 'c1', enabled: false });
    expect(off.network.sensors?.find(({ roadId }) => roadId === 'c1')?.reading).toBe(340);
    expect(solveNetwork(off.network).algebraicStatus).toBe('infinite');
  });

  it('user-entered readings are not marked synthetic; clearing removes them', () => {
    const measured = editDocument(scenario('multiple').build(), { type: 'set-measurement', roadId: 's1', value: 300 });
    expect(measured.network.sensors?.find(({ roadId }) => roadId === 's1')?.synthetic).toBe(false);
    expect(solveNetwork(measured.network).algebraicStatus).toBe('unique');
    const cleared = editDocument(measured, { type: 'set-measurement', roadId: 's1', value: null });
    expect(cleared.network.sensors?.some(({ roadId }) => roadId === 's1')).toBe(false);
  });

  it('maps positions between the two views', () => {
    const point = { x: 400, y: 200 };
    expect(geoToSchematic(schematicToGeo(point))).toEqual(point);
  });
});

describe('studio reducer', () => {
  const base: StudioState = {
    document: scenario('blank').build(), scenarioId: 'blank', selection: null, viewMode: 'schematic',
    tool: 'add-road', pendingRoadSource: null, verifyOpen: false, edited: false,
    mode: 'solve', cameraView: '3d', hover: null, focus: null, layersOpen: false,
    layers: { buildings: true, values: true, dots: true, grid: true, districts: true }, cloud: null,
  };

  it('draws a road from two endpoint picks and selects it', () => {
    let state = studioReducer(base, { type: 'add-junction', at: { schematic: { x: 10, y: 10 } } });
    state = studioReducer(state, { type: 'add-junction', at: { schematic: { x: 90, y: 10 } } });
    state = studioReducer(state, { type: 'pick-road-endpoint', junctionId: 'J1' });
    expect(state.pendingRoadSource).toBe('J1');
    state = studioReducer(state, { type: 'pick-road-endpoint', junctionId: 'J2' });
    expect(state.document.network.roads).toEqual([{ id: 'r1', sourceId: 'J1', targetId: 'J2', measuredFlow: null }]);
    expect(state.selection).toEqual({ kind: 'road', id: 'r1' });
  });

  it('drops a selection whose element was deleted', () => {
    let state = studioReducer({ ...base, document: scenario('unique').build() }, { type: 'select', selection: { kind: 'road', id: 'n1' } });
    state = studioReducer(state, { type: 'delete-road', id: 'n1' });
    expect(state.selection).toBeNull();
  });
});

describe('persistence and provenance', () => {
  it('round-trips a document through JSON', () => {
    const document = scenario('infeasible').build();
    expect(parseDocument(serializeDocument(document))).toEqual(document);
  });

  it('rejects files that are not Studio documents', () => {
    expect(parseDocument('nope')).toEqual({ error: 'This file is not valid JSON.' });
    expect('error' in (parseDocument('{"version":2}') as object)).toBe(true);
  });

  it('geography carries OSM provenance and no traffic values', () => {
    expect(geography.source.licence).toBe('ODbL 1.0');
    expect(geography.trafficValues).toMatch(/synthetic/);
    for (const road of geography.roads) {
      expect(road.path.length).toBeGreaterThanOrEqual(2);
      expect(road.osmWayIds.length).toBeGreaterThan(0);
    }
    const document = scenario('unique').build();
    expect(document.network.sensors?.every(sensor => sensor.synthetic)).toBe(true);
    expect(document.provenance).toMatch(/OpenStreetMap/);
  });

  it('verification refuses to verify an empty network', () => {
    expect(buildVerification(solveNetwork(scenario('blank').build().network)).kind).toBe('empty');
  });
});
