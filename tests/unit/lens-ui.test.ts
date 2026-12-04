import { describe, expect, it } from 'vitest';
import {
  CITY_BLOCKS, ROAD_SAMPLES, clampToStage, easingFactor, idleDriftTarget, lensHit, lensRadius, lockTarget,
  parallaxOffset, ringTicks, tagLayout, tagSide, toStage,
} from '../../src/features/landing/lens/lensGeometry';
import {
  IDLE_READOUT, junctionThroughput, lensCounter, lensReadout, lensRoads, lensSensors, readoutSentence, sharedRelation,
} from '../../src/features/landing/lens/lensReadout';
import { buildLensView } from '../../src/features/landing/model/views';

const online = buildLensView(true);
const blind = buildLensView(false);

describe('lens geometry', () => {
  it('maps network coordinates onto the stage and samples 32 points per road', () => {
    expect(toStage(400, 210)).toEqual({ x: 600, y: 300 });
    expect(ROAD_SAMPLES).toHaveLength(6);
    expect(ROAD_SAMPLES.every(road => road.points.length === 32)).toBe(true);
    expect(ROAD_SAMPLES.find(road => road.id === 'c2')!.points.at(-1)).toEqual(toStage(710, 210));
  });

  it('locks junctions within min(46, 0.35r) before roads', () => {
    const c = toStage(400, 210);
    expect(lensHit(c.x, c.y, 150)).toBe('JC');
    // 0.35 × 110 = 38.5 < 46: just outside the junction reach falls back to the nearest road.
    expect(lensHit(c.x + 40, c.y, 110)).toBe('c2');
    expect(lensHit(c.x + 40, c.y, 200)).toBe('JC');
  });

  it('locks the nearest road within max(56, 0.55r) and nothing further away', () => {
    const mid = toStage(555, 210);
    expect(lensHit(mid.x, mid.y + 20, 150)).toBe('c2');
    expect(lensHit(600, 590, 110)).toBeNull();
    // 70 units off the south road: outside 56 (S at 0.8 scale) but inside 0.55 × 200 = 110.
    const south = toStage(400, 340);
    expect(lensHit(south.x, south.y + 70, 88)).toBeNull();
    expect(lensHit(south.x, south.y + 70, 200)).toMatch(/^s/);
  });

  it('targets the prototype "Look at" points and every target locks onto itself', () => {
    expect(lockTarget('c2')).toEqual(toStage(555, 210));
    expect(lockTarget('JC')).toEqual({ x: 600, y: 300 });
    for (const lock of ['n2', 'c2', 's2', 'JC'] as const) {
      const point = lockTarget(lock);
      for (const radius of [88, 110, 150, 200]) expect(lensHit(point.x, point.y, radius)).toBe(lock);
    }
  });

  it('eases frame-rate independently and jumps under reduced motion', () => {
    expect(easingFactor(1000 / 60, false)).toBeCloseTo(0.16);
    // Two 60 Hz frames equal one 30 Hz frame.
    expect(1 - (1 - easingFactor(1000 / 60, false)) ** 2).toBeCloseTo(easingFactor(2000 / 60, false));
    expect(easingFactor(1000 / 60, true)).toBe(1);
  });

  it('computes drift, clamping, parallax, radii, ticks and tag flips', () => {
    expect(idleDriftTarget(0)).toEqual({ x: 600, y: 300 + 130 * Math.sin(0.6) });
    expect(clampToStage({ x: -40, y: 640 })).toEqual({ x: 0, y: 600 });
    const offset = parallaxOffset({ x: 700, y: 200 });
    expect(offset.x).toBeCloseTo(-3.5);
    expect(offset.y).toBeCloseTo(3.5);
    expect([0, 1, 2].map(index => lensRadius(index, false))).toEqual([110, 150, 200]);
    expect(lensRadius(2, true)).toBe(160);
    expect(ringTicks(150)[1]).toEqual({ x1: 140, y1: 0, x2: 160, y2: 0 });
    expect(tagSide({ x: 821, y: 239 })).toEqual({ tagLeft: true, tagBelow: true });
    expect(tagSide({ x: 820, y: 240 })).toEqual({ tagLeft: false, tagBelow: false });
    const right = tagLayout(150, false, false);
    expect(right).toMatchObject({ leaderX: -20, leaderY: 20, rectX: 0, textX: 16 });
    expect(right.x).toBeCloseTo(150 * Math.SQRT1_2 + 20);
    expect(tagLayout(150, true, true)).toMatchObject({ leaderX: 20, leaderY: -20, rectX: -236, textX: -220 });
  });

  it('builds the deterministic 21 × 11 block grid', () => {
    expect(CITY_BLOCKS).toHaveLength(231);
    expect(CITY_BLOCKS[0]).toEqual({ x: -8, y: -6, width: 44, height: 40, shade: 0 });
    expect(CITY_BLOCKS[12]).toEqual({ x: 50, y: 50, width: 44, height: 48, shade: 0 });
  });
});

describe('lens readout from the engine', () => {
  it('reports measured and inferred roads with engine values', () => {
    expect(lensReadout(online, 'c1')).toEqual({ kicker: 'CENTRAL CORRIDOR · c1', value: '340 veh/h', detail: 'Measured by a sensor', tone: 'green' });
    expect(lensReadout(online, 's2')).toEqual({ kicker: 'SOUTH CORRIDOR · s2', value: '300 veh/h', detail: 'Worked out, never measured', tone: 'green' });
    expect(lensReadout(blind, 'n2')).toMatchObject({ value: '260 veh/h', detail: 'Worked out, never measured' });
  });

  it('derives the unresolved relation from the solver, not from copy', () => {
    expect(sharedRelation(blind, 'c2')).toEqual({ sum: 640, partners: ['south'] });
    expect(lensReadout(blind, 'c2')).toEqual({ kicker: 'CENTRAL CORRIDOR · c2', value: '? veh/h', detail: 'Shares 640 veh/h with the south', tone: 'amber' });
    expect(lensReadout(blind, 's1').detail).toBe('Shares 640 veh/h with the central');
    const sum = blind.result.invariantSums.find(relation => relation.roadIds.includes('c2'))!.sum;
    expect(lensReadout(blind, 'c2').detail).toContain(String(sum));
    expect(sharedRelation(online, 'c2')).toBeNull();
  });

  it('balances junctions with engine totals and admits unknown amounts', () => {
    expect(lensReadout(online, 'JC')).toEqual({ kicker: 'JUNCTION C', value: 'In = out', detail: '340 enters · 340 leaves', tone: 'ink' });
    expect(lensReadout(blind, 'JC').detail).toBe('Balanced, but the amount is unknown');
    expect(lensReadout(blind, 'JS').detail).toBe('Balanced, but the amount is unknown');
    expect(lensReadout(blind, 'JN').detail).toBe('260 enters · 260 leaves');
    // The exit junction's incoming roads are unknown, but its fixed boundary outflow still balances it.
    expect(junctionThroughput(blind, 'B')).toBe(900);
    expect(junctionThroughput(online, 'A')).toBe(900);
  });

  it('describes the idle state and sentences for assistive technology', () => {
    expect(lensReadout(online, null)).toBe(IDLE_READOUT);
    expect(readoutSentence(IDLE_READOUT)).toBe('The lens is not over a road.');
    expect(readoutSentence(lensReadout(blind, 'c2'))).toBe('CENTRAL CORRIDOR · c2: ? veh/h. Shares 640 veh/h with the south');
  });

  it('counts determined roads from observability and turns amber when any are unknown', () => {
    expect(lensCounter(online)).toEqual({ determined: 6, total: 6, tone: 'ink' });
    expect(lensCounter(blind)).toEqual({ determined: 2, total: 6, tone: 'amber' });
  });

  it('styles roads from engine status with lens widths, dashes, labels and dots', () => {
    const roads = lensRoads(blind, 'c2');
    const c2 = roads.find(road => road.id === 'c2')!;
    expect(c2).toMatchObject({ stroke: 'var(--amber)', width: 7, dash: '10 10', flowVolume: null, label: 'c2 · ?', labelColor: 'var(--amber)', labelY: 192 });
    const n1 = roads.find(road => road.id === 'n1')!;
    expect(n1).toMatchObject({ stroke: 'var(--green)', width: 5, dash: undefined, flowVolume: 260, label: 'n1 · 260' });
    const locked = lensRoads(online, 's1').find(road => road.id === 's1')!;
    expect(locked).toMatchObject({ stroke: 'var(--ink-1)', width: 7, labelColor: 'var(--ink-1)', labelY: 326, flowVolume: 300 });
  });

  it('shows the central sensor offline only when it is switched off', () => {
    expect(lensSensors(online).map(sensor => [sensor.id, sensor.fill])).toEqual([['central', 'var(--green)'], ['north', 'var(--green)']]);
    expect(lensSensors(blind).find(sensor => sensor.id === 'central')).toEqual({ id: 'central', x: 236, y: 201, fill: 'var(--bg-0)', stroke: 'var(--coral)' });
  });
});
