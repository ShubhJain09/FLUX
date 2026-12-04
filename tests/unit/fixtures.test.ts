import { describe, expect, it } from 'vitest';
import reference from '../../fixtures/reference-networks.json';
import landing from '../../fixtures/landing-page.json';
import edges from '../../fixtures/engine-edge-cases.json';
import { coverage, solveNetwork, validateNetwork, type TrafficNetwork } from '../../src/core/index';

function keysOfRelations<T extends { roadIds: string[] }>(entries: T[]) {
  return entries.map(entry => ({ ...entry, roadIds: entry.roadIds.toSorted() }))
    .toSorted((a, b) => a.roadIds.join(',').localeCompare(b.roadIds.join(',')));
}

describe('reference-networks.json', () => {
  it.each(reference)('$id', fixture => {
    const network = { id: fixture.id, ...fixture.network };
    const before = structuredClone(network);
    const result = solveNetwork(network);
    expect(result.valid).toBe(true);
    expect(result.algebraicStatus).toBe(fixture.expected.algebraicStatus);
    expect(result.nullity).toBe(fixture.expected.nullity);
    expect(Object.fromEntries(Object.entries(result.roads)
      .flatMap(([id, road]) => road.value === null ? [] : [[id, road.value]]))).toEqual(fixture.expected.determinedFlows);
    expect(network).toEqual(before);
  });
});

for (const [file, cases] of [['landing-page.json', landing.cases], ['engine-edge-cases.json', edges.cases]] as const) {
  describe(file, () => {
    for (const fixture of cases) it(fixture.id, () => {
      const expected = fixture.expected;
      const network: TrafficNetwork = { id: 'networkId' in fixture ? fixture.networkId : fixture.id, ...fixture.network };
      const before = structuredClone(network);
      const result = solveNetwork(network);
      expect(result.valid).toBe(true);
      const { algebraicStatus, rank, augmentedRank, unknownCount, nullity, systemRank, redundantMeasurementCount } = result;
      expect({ algebraicStatus, rank, augmentedRank, unknownCount, nullity, systemRank, redundantMeasurementCount })
        .toMatchObject({
          algebraicStatus: expected.algebraicStatus, rank: expected.rank, augmentedRank: expected.augmentedRank,
          unknownCount: expected.unknownCount, nullity: expected.nullity, systemRank: expected.systemRank,
          redundantMeasurementCount: expected.redundantMeasurementCount,
        });
      expect(Object.fromEntries(Object.entries(result.roads)
        .flatMap(([id, road]) => road.value === null ? [] : [[id, road.value]]))).toEqual(expected.determinedFlows);
      expect(Object.keys(result.roads).filter(id => result.roads[id].status === 'unresolved').toSorted())
        .toEqual(expected.unresolvedRoads.toSorted());
      expect(keysOfRelations(result.invariantSums)).toEqual(keysOfRelations(expected.invariantSums));
      expect(coverage(result)).toEqual(expected.coverage);
      expect(result.feasibility.status).toBe(expected.feasibility);
      expect(result.feasibility.forcedByNonNegativity).toEqual(expected.forcedByNonNegativity);
      const normalize = (violations: unknown[]) => violations.map(violation => {
        const entry = violation as { roadIds?: string[] };
        return entry.roadIds ? { ...entry, roadIds: entry.roadIds.toSorted() } : entry;
      });
      expect(normalize(result.feasibility.violations)).toHaveLength(expected.violations.length);
      expect(normalize(result.feasibility.violations)).toEqual(expect.arrayContaining(normalize(expected.violations)));
      if ('derivableRoads' in expected) {
        expect(Object.keys(result.roads).filter(id => result.roads[id].status === 'inferred'))
          .toEqual(expected.derivableRoads);
      }
      expect(network).toEqual(before);
    });
  });
}

describe('engine-edge-cases.json invalid inputs', () => {
  it.each(edges.invalidInputCases.cases)('$id', fixture => {
    const network = { id: fixture.id, ...structuredClone(edges.invalidInputCases.baseNetwork) };
    const road = network.roads[0];
    const value = typeof fixture.value === 'number' ? fixture.value : Number(fixture.value);
    switch (fixture.target) {
      case 'roads[0].measuredFlow': network.roads[0].measuredFlow = value; break;
      case 'roads[0].capacity': network.roads[0].capacity = value; break;
      case 'roads[0].targetId': network.roads[0].targetId = String(fixture.value); break;
      case 'junctions[0].externalInflow': network.junctions[0].externalInflow = value; break;
      case 'append road with id AB': network.roads.push({ ...road }); break;
      default: throw new Error(`Unrecognized fixture patch: ${fixture.target}`);
    }
    const before = structuredClone(network);
    expect(validateNetwork(network)).toContainEqual(expect.objectContaining({ code: fixture.issue }));
    expect(solveNetwork(network)).toMatchObject({ valid: false, algebraicStatus: null, roads: {} });
    expect(network).toEqual(before);
  });
});

it('maps corresponding reference and prototype entities using the fixture’s explicit ID map', () => {
  const mapping = landing.networks['landing-three-corridors'].entityMapToReferenceFixture;
  const baseline = landing.cases.find(fixture => fixture.id === 'landing-baseline')!;
  const original = reference.find(fixture => fixture.id === 'three-corridors')!;
  const roadIds: Record<string, string> = mapping.roads;
  const junctionIds: Record<string, string> = mapping.junctions;
  for (const road of baseline.network.roads) {
    const match = original.network.roads.find(candidate => candidate.id === roadIds[road.id]);
    expect(match).toEqual({ ...road, id: roadIds[road.id], sourceId: junctionIds[road.sourceId], targetId: junctionIds[road.targetId] });
  }
});
