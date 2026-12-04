import { describe, expect, it } from 'vitest';
import { buildMovementView } from '../../src/features/landing/model/views';
import {
  DEFAULT_INSPECT_ROAD, STAGE_CAMERA, cameraTransforms, draggedOffset, presentStage, rotatedOffset, stageFit,
  type MovementStage,
} from '../../src/features/landing/movement/stagePresentation';

const present = (stage: MovementStage, selectedRoadId: Parameters<typeof presentStage>[2]['selectedRoadId'] = null, revealed = true) =>
  presentStage(buildMovementView(stage, selectedRoadId ?? undefined), stage, { selectedRoadId, revealed, animate: true });
const text = (stage: ReturnType<typeof present>) => stage.lines.map(line => line.text);

describe('Movement stage presentation (engine-derived)', () => {
  it('Model: symbolic junction equations, counts and neutral id labels, no sensors', () => {
    const model = present('model');
    expect(text(model)).toEqual([
      'A  n1 + c1 + s1 = 900',
      'N  n1 − n2 = 0 · C  c1 − c2 = 0 · S  s1 − s2 = 0',
      '5 junctions · 6 unknown roads',
    ]);
    expect(model.tag).toBe('6 unknowns');
    expect(model.roads.every(road => road.style === 'neutral' && !road.dots)).toBe(true);
    expect(model.labels.map(label => label.text)).toEqual(['n1', 'n2', 'c1', 'c2', 's1', 's2']);
    expect(model.sensors.every(sensor => sensor.state === 'hidden')).toBe(true);
  });

  it('Solve: measured readings, the substitution and the unique classification come from the engine', () => {
    const solve = present('solve');
    expect(text(solve)).toEqual([
      'measured  n1 = 260 · c1 = 340',
      'A  s1 = 900 − 260 − 340 = 300',
      '→ unique solution · 6 / 6 determined',
    ]);
    expect(solve.tag).toBe('unique');
    expect(solve.roads.map(road => road.style)).toEqual(['measured', 'inferred', 'measured', 'inferred', 'inferred', 'inferred']);
    expect(solve.labels.find(label => label.key === 's2')).toMatchObject({ text: 's2 · 300', tone: 'green' });
    expect(solve.sensors.map(sensor => sensor.state)).toEqual(['online', 'online', 'hidden']);
    expect(solve.roads.every(road => road.dots)).toBe(true);
  });

  it('Inspect: pass-through and substitution derivations, pan, dimming and the inspect card', () => {
    const inspect = present('inspect', DEFAULT_INSPECT_ROAD);
    expect(text(inspect)).toEqual(['selected  c2', 'C  c1 − c2 = 0  ⇒  c2 = c1', '→ c2 = 340 veh/h']);
    expect(inspect.tag).toBe('road c2');
    expect(inspect.pan).toEqual({ x: 400 - 555, y: 0 });
    expect(inspect.roads.find(road => road.id === 'n1')?.style).toBe('dim');
    expect(inspect.roads.find(road => road.id === 'c2')?.style).toBe('selected');
    expect(inspect.junctions.filter(junction => junction.height === 40).map(junction => junction.id)).toEqual(['C', 'B']);
    expect(inspect.card).toMatchObject({
      kicker: 'Road c2 · Central corridor', title: 'Why this value',
      body: 'Leaves junction C, enters B. Equal to c1 by conservation at C.', value: '340 veh/h · inferred', tone: 'green',
    });
    expect(text(present('inspect', 's1'))[1]).toBe('A  s1 = 900 − 260 − 340 = 300');
    expect(text(present('inspect', 's2'))[1]).toBe('S  s1 − s2 = 0  ⇒  s2 = s1');
  });

  it('Inspect: a measured road is explained as measured, not derived (AUDIT D-M6)', () => {
    const inspect = present('inspect', 'n1');
    expect(text(inspect)).toEqual(['selected  n1', 'Measured by a sensor', '→ n1 = 260 veh/h']);
    expect(inspect.card?.value).toBe('260 veh/h · measured');
    expect(inspect.card?.body).toBe('Leaves junction A, enters N. What enters N must leave it.');
  });

  it('Discover: offline sensor, invariant relation, degrees of freedom and recommendation', () => {
    const discover = present('discover');
    expect(text(discover)).toEqual([
      'sensor c1 offline',
      'A  c1 + s1 = 640 · 1 degree of freedom',
      '→ measure s1 or s2 to resolve',
    ]);
    expect(discover.tag).toBe('1 free variable');
    expect(discover.sensors.map(sensor => sensor.state)).toEqual(['online', 'offline', 'recording']);
    expect(discover.labels.find(label => label.key === 'c1')).toMatchObject({ text: 'c1 · ?', tone: 'amber' });
    expect(discover.labels.find(label => label.callout)).toMatchObject({ text: 'Add a sensor here', x: 245, y: 275 });
    expect(discover.roads.filter(road => road.style === 'unresolved').every(road => !road.dots && road.dash === '6 7')).toBe(true);
    expect(present('discover', 'c1').card?.value).toBe('? · shares 640 veh/h with south');
    expect(present('discover', 's2').card?.value).toBe('? · shares 640 veh/h with central');
  });

  it('hides labels and keeps pillars flat until the build-in has run', () => {
    const before = present('solve', null, false);
    expect(before.labels.every(label => !label.visible)).toBe(true);
    expect(before.junctions.every(junction => junction.height === 2)).toBe(true);
  });
});

describe('Movement camera and drag', () => {
  it('matches the approved camera table and fit clamp', () => {
    expect(STAGE_CAMERA).toEqual({
      model: { rx: 58, rz: -32, scale: 0.9 }, solve: { rx: 54, rz: -22, scale: 0.94 },
      inspect: { rx: 50, rz: -16, scale: 1.2 }, discover: { rx: 60, rz: -40, scale: 0.9 },
    });
    expect(stageFit(784)).toBe(1);
    expect(stageFit(100)).toBe(0.42);
    expect(stageFit(2000)).toBe(1.15);
    expect(cameraTransforms('inspect', 1, { rx: 0, rz: 0 }, { x: -155, y: 0 })).toEqual({
      scene: 'scale(1.200) rotateX(50deg) rotateZ(-16deg) translate3d(-155px, 0px, 0)',
      billboard: 'rotateZ(16deg) rotateX(-50deg)',
    });
  });

  it('clamps drag and button rotation; touch rotates horizontally only', () => {
    expect(draggedOffset({ rx: 0, rz: 0 }, 100, 50, false)).toEqual({ rz: 30, rx: -9 });
    expect(draggedOffset({ rx: 0, rz: 0 }, 1000, -1000, false)).toEqual({ rz: 55, rx: 16 });
    expect(draggedOffset({ rx: 0, rz: 0 }, -1000, 1000, false)).toEqual({ rz: -55, rx: -20 });
    expect(draggedOffset({ rx: 4, rz: 0 }, 10, 200, true)).toEqual({ rz: 3, rx: 4 });
    expect(rotatedOffset({ rx: 0, rz: 50 }, 1)).toEqual({ rx: 0, rz: 55 });
    expect(rotatedOffset({ rx: 0, rz: 0 }, -1)).toEqual({ rx: 0, rz: -15 });
  });
});
