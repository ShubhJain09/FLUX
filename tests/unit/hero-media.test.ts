import { describe, expect, it } from 'vitest';
import { parseHeroManifest, pickSource, resolveHeroScenes, resolveUrl, type HeroSceneMedia } from '../../src/features/landing/hero/media/heroManifest';
import { initialPlayback, playbackReducer, type PlaybackState } from '../../src/features/landing/hero/media/heroPlayback';
import fixture from '../fixtures/media/hero/scenes.json';

const credit = { title: 't', author: 'a', licence: 'Pexels License', url: 'https://example.invalid' };

describe('hero manifest', () => {
  it('accepts the fixture manifest and resolves media paths relative to it', () => {
    const { manifest, issues } = parseHeroManifest(fixture, '/media/hero/scenes.json');
    expect(issues).toEqual([]);
    expect(manifest?.scenes.map(scene => scene.id)).toEqual(['tokyo', 'singapore', 'mumbai', 'expressway']);
    expect(manifest?.scenes[0]?.sources[0]?.src).toBe('/media/hero/test-tokyo.webm');
    expect(manifest?.scenes[0]?.poster).toBe('/media/hero/test-tokyo-poster.webp');
  });

  it('keeps absolute URLs and resolves relative ones', () => {
    expect(resolveUrl('clip.mp4', '/media/hero/scenes.json')).toBe('/media/hero/clip.mp4');
    expect(resolveUrl('https://cdn.example/clip.mp4', '/media/hero/scenes.json')).toBe('https://cdn.example/clip.mp4');
  });

  it('rejects scenes without full provenance, unknown ids, duplicates and bad values', () => {
    const { manifest, issues } = parseHeroManifest({ version: 1, scenes: [
      { id: 'tokyo', sources: [{ src: 'a.mp4', type: 'video/mp4' }] },
      { id: 'paris', sources: [{ src: 'b.mp4', type: 'video/mp4' }], credit },
      { id: 'mumbai', sources: [{ src: 'c.ogg', type: 'video/ogg' }], credit },
      { id: 'singapore', sources: [{ src: 'd.mp4', type: 'video/mp4' }], credit, durationMs: 500, focus: { x: 2, y: 0 } },
      { id: 'singapore', sources: [{ src: 'e.mp4', type: 'video/mp4' }], credit },
    ] }, '/m/scenes.json');
    expect(manifest?.scenes.map(scene => scene.id)).toEqual(['singapore']);
    expect(manifest?.scenes[0]?.durationMs).toBeUndefined();
    expect(issues.join(' ')).toMatch(/credit/);
    expect(issues.join(' ')).toMatch(/paris|must be one of/);
    expect(issues.join(' ')).toMatch(/video\/webm or video\/mp4/);
    expect(issues.join(' ')).toMatch(/duplicated/);
    expect(issues.join(' ')).toMatch(/durationMs/);
    expect(issues.join(' ')).toMatch(/focus/);
  });

  it('treats a malformed document as no footage', () => {
    expect(parseHeroManifest('<!doctype html>', '/x').manifest).toBeNull();
    expect(parseHeroManifest({ version: 2, scenes: [] }, '/x').manifest).toBeNull();
  });

  it('merges media into the approved order with defaults', () => {
    const scenes = resolveHeroScenes({ version: 1, scenes: [{ id: 'mumbai', sources: [{ src: '/m.mp4', type: 'video/mp4' }], credit }] });
    expect(scenes.map(scene => scene.city)).toEqual(['Tokyo', 'Singapore', 'Expressway', 'Mumbai']);
    expect(scenes.map(scene => scene.media !== null)).toEqual([false, false, false, true]);
    expect(scenes[2]?.durationMs).toBe(7000);
  });

  it('prefers compact encodes on smaller screens and skips unplayable types', () => {
    const media: HeroSceneMedia = { id: 'tokyo', credit,
      sources: [{ src: 'full.webm', type: 'video/webm' }, { src: 'full.mp4', type: 'video/mp4' }],
      compactSources: [{ src: 'small.mp4', type: 'video/mp4' }] };
    expect(pickSource(media, 1440, () => true)?.src).toBe('full.webm');
    expect(pickSource(media, 1280, () => true)?.src).toBe('small.mp4');
    expect(pickSource(media, 1440, type => type === 'video/mp4')?.src).toBe('full.mp4');
    expect(pickSource(media, 1440, () => false)).toBeNull();
  });
});

describe('hero playback reducer', () => {
  const run = (state: PlaybackState, ...actions: Parameters<typeof playbackReducer>[1][]) => actions.reduce(playbackReducer, state);

  it('starts playing only when autoplay is allowed', () => {
    expect(initialPlayback(4, true)).toMatchObject({ playing: true, pausedBy: null, active: 0 });
    expect(initialPlayback(4, false)).toMatchObject({ playing: false, pausedBy: 'preference' });
    expect(initialPlayback(0, true).playing).toBe(false);
  });

  it('advances in order, wraps, and keeps the outgoing scene until the crossfade ends', () => {
    let state = run(initialPlayback(3, true), { type: 'advance' });
    expect(state).toMatchObject({ active: 1, previous: 0, cycle: 1 });
    state = run(state, { type: 'transitionEnd' }, { type: 'advance' }, { type: 'advance' });
    expect(state.active).toBe(0);
    expect(run(initialPlayback(1, true), { type: 'advance' })).toMatchObject({ active: 0, previous: null, cycle: 1 });
  });

  it('re-selecting the active scene restarts progress without a crossfade', () => {
    expect(run(initialPlayback(4, true), { type: 'select', position: 0 })).toMatchObject({ active: 0, previous: null, cycle: 1 });
    expect(run(initialPlayback(4, true), { type: 'select', position: 9 }).cycle).toBe(0);
  });

  it('separates user pauses, refused autoplay and preference changes', () => {
    const paused = run(initialPlayback(4, true), { type: 'toggle' });
    expect(paused).toMatchObject({ playing: false, pausedBy: 'user' });
    // Turning reduced motion off must not override a pause the visitor chose.
    expect(run(paused, { type: 'preferenceChanged', autoplayAllowed: true }).playing).toBe(false);
    const preferred = run(initialPlayback(4, true), { type: 'preferenceChanged', autoplayAllowed: false });
    expect(preferred).toMatchObject({ playing: false, pausedBy: 'preference' });
    expect(run(preferred, { type: 'preferenceChanged', autoplayAllowed: true }).playing).toBe(true);
    expect(run(initialPlayback(4, true), { type: 'autoplayBlocked' })).toMatchObject({ playing: false, pausedBy: 'blocked' });
  });

  it('records loading, ready and error per scene', () => {
    const state = run(initialPlayback(2, true), { type: 'ready', position: 0 }, { type: 'error', position: 1 }, { type: 'error', position: 7 });
    expect(state.status).toEqual(['ready', 'error']);
    expect(run(state, { type: 'reset', length: 4, autoplayAllowed: false })).toMatchObject({ status: ['loading', 'loading', 'loading', 'loading'], playing: false });
  });
});
