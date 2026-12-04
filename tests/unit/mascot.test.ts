import { describe, expect, it } from 'vitest';
import { gazeFor, MASCOT_TIMING, MascotBehavior, type MascotFrame } from '../../src/features/landing/mascot/mascotBehavior';
import { readMascotOverride, resolveMascotMode, type MascotEnvironment } from '../../src/features/landing/mascot/mascotAsset';

/** Deterministic pseudo-random sequence for reproducible behaviour tests. */
function seeded(seed = 7) {
  let value = seed;
  return () => { value = (value * 1664525 + 1013904223) % 4294967296; return value / 4294967296; };
}

function simulate(seconds: number, input: (time: number) => { scroll?: number; sceneIndex?: number } = () => ({}), random = seeded()) {
  const behavior = new MascotBehavior(random);
  const frames: { time: number; frame: MascotFrame }[] = [];
  const dt = 1 / 60;
  for (let time = 0; time <= seconds; time += dt) {
    const extra = input(time);
    frames.push({ time, frame: behavior.update({ time, delta: dt, scroll: extra.scroll ?? 0, sceneIndex: extra.sceneIndex ?? 0, focus: { x: 0.62, y: 0.42 } }) });
  }
  return frames;
}

const starts = (frames: { time: number; frame: MascotFrame }[], pick: (frame: MascotFrame) => number | null) =>
  frames.filter((entry, index) => pick(entry.frame) !== null && (index === 0 || pick(frames[index - 1]!.frame) === null)).map(entry => entry.time);

describe('mascot behaviour', () => {
  it('blinks naturally: intervals of 2.5–6 s, with occasional quick double blinks', () => {
    const blinkStarts = starts(simulate(120), frame => frame.blinkProgress);
    expect(blinkStarts.length).toBeGreaterThan(15);
    const gaps = blinkStarts.slice(1).map((time, index) => time - blinkStarts[index]!);
    for (const gap of gaps) expect(gap < 0.5 || (gap >= MASCOT_TIMING.blinkInterval[0] - 0.02 && gap <= MASCOT_TIMING.blinkInterval[1] + 0.02)).toBe(true);
  });

  it('flicks one ear at a time every 6–12 s', () => {
    const frames = simulate(120);
    const left = starts(frames, frame => frame.earLeftProgress), right = starts(frames, frame => frame.earRightProgress);
    const all = [...left, ...right].sort((a, b) => a - b);
    expect(all.length).toBeGreaterThan(8);
    all.slice(1).forEach((time, index) => expect(time - all[index]!).toBeGreaterThanOrEqual(MASCOT_TIMING.earInterval[0] - 0.02));
    expect(frames.every(entry => entry.frame.earLeftProgress === null || entry.frame.earRightProgress === null)).toBe(true);
  });

  it('reacts to a scene change with a brief ear perk, but not to the first scene', () => {
    const frames = simulate(10, time => ({ sceneIndex: time >= 5 ? 1 : 0 }));
    expect(frames.filter(entry => entry.time < 5).every(entry => entry.frame.earPerk === 0)).toBe(true);
    expect(Math.max(...frames.filter(entry => entry.time >= 5 && entry.time < 5.6).map(entry => entry.frame.earPerk))).toBeGreaterThan(0.9);
    expect(frames.at(-1)!.frame.earPerk).toBe(0);
  });

  it('watches the footage: the gaze settles toward the scene subject within limits', () => {
    const settled = simulate(3).at(-1)!.frame;
    const target = gazeFor({ x: 0.62, y: 0.42 });
    expect(Math.abs(settled.headYaw - target.yaw)).toBeLessThan(0.15);
    expect(gazeFor({ x: 0, y: 0 }).yaw).toBeLessThanOrEqual(MASCOT_TIMING.maxYaw);
    expect(gazeFor({ x: 0.1, y: 0.5 }).yaw).toBeGreaterThan(0); // subject on screen-left → turn to the character's left
  });

  it('maps scroll to seated → standing → jump, reversibly', () => {
    const at = (scroll: number) => simulate(0.5, () => ({ scroll })).at(-1)!.frame;
    expect(at(0)).toMatchObject({ stand: 0, jumpProgress: null });
    expect(at(0.3).stand).toBeGreaterThan(0.5);
    expect(at(0.5)).toMatchObject({ stand: 1, jumpProgress: null });
    expect(at(0.75).jumpProgress).toBeCloseTo(0.5, 5);
    expect(at(1).jumpProgress).toBe(1);
    expect(at(0.1)).toMatchObject({ stand: 0, jumpProgress: null });
    expect(at(1).tailAmplitude).toBeLessThan(at(0).tailAmplitude);
  });

  it('is frame-rate independent for the gaze', () => {
    const run = (dt: number) => {
      const behavior = new MascotBehavior(() => 0.5);
      let frame!: MascotFrame;
      for (let time = 0; time <= 2; time += dt) frame = behavior.update({ time, delta: dt, scroll: 0, sceneIndex: 0, focus: { x: 0.2, y: 0.5 } });
      return frame.headYaw;
    };
    expect(run(1 / 30)).toBeCloseTo(run(1 / 120), 1);
  });
});

describe('mascot render mode', () => {
  const env = (patch: Partial<MascotEnvironment> = {}): MascotEnvironment => ({
    asset: null, override: null, webgl: true, reducedMotion: false, narrow: false, saveData: false, deviceMemory: 8, ...patch });
  const asset = { url: '/m.glb', sittingHeight: 0.32, clips: {} as never, rig: {} as never };

  it('shows the approved still until an approved model exists', () => {
    expect(resolveMascotMode(env())).toBe('still');
    expect(resolveMascotMode(env({ asset }))).toBe('model');
  });

  it('falls back to the still for reduced motion, phones, data saver, low memory and missing WebGL', () => {
    for (const patch of [{ reducedMotion: true }, { narrow: true }, { saveData: true }, { deviceMemory: 2 }, { webgl: false }]) {
      expect(resolveMascotMode(env({ asset, ...patch }))).toBe('still');
    }
  });

  it('exposes explicit verification overrides only', () => {
    expect(readMascotOverride('?mascot=reference')).toBeNull();
    expect(readMascotOverride('?mascot=reference', true)).toEqual({ kind: 'reference' });
    expect(readMascotOverride('?mascotModel=/candidates/cat-v2.glb')).toEqual({ kind: 'model', url: '/candidates/cat-v2.glb' });
    expect(readMascotOverride('?mascotModel=https://evil.example/x.glb')).toBeNull();
    expect(readMascotOverride('?mascotModel=//evil.example/x.glb')).toBeNull();
    expect(readMascotOverride('?mascotModel=/x.png')).toBeNull();
    expect(resolveMascotMode(env({ override: { kind: 'reference' } }))).toBe('reference');
    expect(resolveMascotMode(env({ override: { kind: 'reference' }, reducedMotion: true }))).toBe('still');
  });
});

describe('character scene looks', async () => {
  const { CHARACTER_SCENES, characterPresetFor } = await import('../../src/features/landing/mascot/characterScenes');
  it('matches each footage scene and falls back to the night look', () => {
    expect(characterPresetFor('singapore')).toBe('singapore');
    expect(characterPresetFor('expressway')).toBe('expressway');
    expect(characterPresetFor('tokyo')).toBe('tokyo');
    expect(characterPresetFor('mumbai')).toBe('mumbai');
    expect(characterPresetFor(null)).toBe('night');
    for (const look of Object.values(CHARACTER_SCENES)) {
      expect(look.lighting.key.color).toMatch(/^#[0-9a-f]{6}$/);
      expect(look.hero1x && look.hero2x && look.compact).toBeTruthy();
    }
  });
});
