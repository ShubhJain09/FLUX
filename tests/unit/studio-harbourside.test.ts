import { describe, expect, it } from 'vitest';
import { analyzeSensorRemoval, solveNetwork } from '../../src/core/index';
import { hasGeography } from '../../src/features/studio/model/document';
import { discoverPlan } from '../../src/features/studio/model/discover';
import { relationFor } from '../../src/features/studio/model/relations';
import { scenario } from '../../src/features/studio/model/scenarios';

// Expected values: docs/design/studio-v2-approved/STUDIO_HANDOFF.md §9, re-derived here by our engine.
describe('Harbourside acceptance fixture (fictional, all 4 sensors on)', () => {
  const document = scenario('harbourside').build();
  const result = solveNetwork(document.network);

  it('has 17 junctions, 22 roads, 4 synthetic sensors and no real geography', () => {
    expect(document.network.junctions).toHaveLength(17);
    expect(document.network.roads).toHaveLength(22);
    expect(document.network.sensors?.every(sensor => sensor.synthetic)).toBe(true);
    expect(hasGeography(document)).toBe(false);
    expect(document.place?.fictional).toBe(true);
  });

  it('determines 15 of 22 (4 measured, 11 inferred) and leaves 7 unresolved', () => {
    const byStatus = (status: string) => Object.keys(result.roads).filter(id => result.roads[id].status === status).sort();
    expect(result.algebraicStatus).toBe('infinite');
    expect(byStatus('measured')).toHaveLength(4);
    expect(byStatus('inferred')).toHaveLength(11);
    expect(byStatus('unresolved')).toEqual(['HB', 'KS3', 'MA2', 'MS1', 'MS2', 'QS2', 'SR3']);
    expect(result.systemRank).toBe(20);
    expect(result.nullity).toBe(2);
    expect(result.feasibility.violations).toEqual([]);
  });

  it('states QS2 = SR3 + 600 from the reduced echelon form', () => {
    expect(relationFor(result, 'QS2')?.text).toBe('QS2 = SR3 + 600');
  });

  it('reports the sensor influence sets', () => {
    const lost = Object.fromEntries(analyzeSensorRemoval(document.network).map(entry =>
      [entry.source.id, entry.lostRoadIds.toSorted()]));
    expect(lost['S-01']).toEqual(['FA1', 'FA2', 'KS2', 'QS1', 'RB2']);
    expect(lost['S-02']).toHaveLength(9);
    expect(lost['S-03']).toHaveLength(4);
    expect(lost['S-04']).toHaveLength(7);
  });

  it('groups Discover candidates and needs two readings to resolve all 22', () => {
    const plan = discoverPlan(document.network, result);
    expect(plan.groups.map(group => group.roadIds.toSorted())).toEqual(expect.arrayContaining([
      ['HB', 'MA2', 'MS2'], ['MS1', 'QS2', 'SR3'], ['KS3'],
    ]));
    expect(plan.readingsToResolveAll).toBe(2);
  });
});
