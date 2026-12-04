import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { initialPlayback, playbackReducer, type PlaybackState } from './heroPlayback';
import type { HeroScene } from './heroManifest';

/** Fraction of a scene after which the next scene's video starts buffering. */
const PRELOAD_AT = 0.6;
/** Matches the 1.2 s opacity crossfade in Hero.module.css, plus a small margin. */
const CROSSFADE_MS = 1250;

export interface HeroPlaybackOptions {
  playlist: HeroScene[];
  /** 'media': licensed footage drives playback; 'none': the still environment, nothing to play. */
  clock: 'media' | 'none';
  autoplayAllowed: boolean;
  /** Hero intersecting the viewport and tab visible; playback pauses otherwise without changing intent. */
  active: boolean;
  reducedMotion: boolean;
}

export interface HeroPlayback {
  state: PlaybackState;
  /** Playing as the visitor intends and actually allowed to run now. */
  running: boolean;
  preloadPosition: number | null;
  select: (position: number) => void;
  toggle: () => void;
  videoRef: (position: number) => (element: HTMLVideoElement | null) => void;
  progressRef: (position: number) => (element: HTMLSpanElement | null) => void;
  onReady: (position: number) => void;
  onError: (position: number) => void;
}

const isAbort = (error: unknown) => error instanceof DOMException && error.name === 'AbortError';

export function useHeroPlayback({ playlist, clock, autoplayAllowed, active, reducedMotion }: HeroPlaybackOptions): HeroPlayback {
  const length = playlist.length;
  const [state, dispatch] = useReducer(playbackReducer, undefined, () => initialPlayback(length, autoplayAllowed));
  const [preloadPosition, setPreloadPosition] = useState<number | null>(null);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  const latest = useRef({ state, playlist, clock, running: false });
  const elapsed = useRef(0);
  const startedCycle = useRef(-1);

  // The playlist grows from 0 to N once the manifest resolves; restart cleanly when that happens.
  useEffect(() => { if (state.status.length !== length) dispatch({ type: 'reset', length, autoplayAllowed }); }, [length, autoplayAllowed, state.status.length]);
  useEffect(() => { dispatch({ type: 'preferenceChanged', autoplayAllowed }); }, [autoplayAllowed]);

  const running = state.playing && active && clock !== 'none' && length > 0;
  useEffect(() => { latest.current = { state, playlist, clock, running }; });

  // Every scene change restarts progress and clears the pending preload.
  useEffect(() => { elapsed.current = 0; setPreloadPosition(null); }, [state.cycle]);

  // Drive the active video element. Autoplay refusal pauses visibly instead of failing silently.
  useEffect(() => {
    if (clock !== 'media') return;
    const video = videos.current[state.active];
    if (!video) return;
    if (!running) { video.pause(); return; }
    // A newly selected (or re-selected) scene starts from its first frame; resuming after pause does not.
    if (startedCycle.current !== state.cycle) { startedCycle.current = state.cycle; if (video.currentTime > 0) video.currentTime = 0; }
    video.play().catch((error: unknown) => {
      if (isAbort(error)) return;
      if (error instanceof DOMException && error.name === 'NotAllowedError') dispatch({ type: 'autoplayBlocked' });
      else dispatch({ type: 'error', position: state.active });
    });
  }, [clock, running, state.active, state.cycle]);

  // Remove the outgoing layer once the crossfade has finished.
  useEffect(() => {
    if (state.previous === null) return;
    const timer = setTimeout(() => dispatch({ type: 'transitionEnd' }), reducedMotion ? 0 : CROSSFADE_MS);
    return () => clearTimeout(timer);
  }, [state.previous, state.cycle, reducedMotion]);

  // One rAF loop for progress, advancing and preloading. It runs only while the hero can be seen.
  useEffect(() => {
    if (!active || clock === 'none') return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - last, 250);
      last = now;
      const { state: current, playlist: scenes, running: isRunning } = latest.current;
      const scene = scenes[current.active];
      if (scene && isRunning) {
        const video = videos.current[current.active];
        const status = current.status[current.active];
        // Real progress: time only accrues while frames are actually playing. Poster-only or failed scenes dwell on a clock.
        const playingFrames = video && status === 'ready' && !video.paused && !video.seeking && video.readyState >= 3;
        if (status === 'error' || !video || playingFrames) elapsed.current += dt;
        const progress = elapsed.current / scene.durationMs;
        if (progress >= PRELOAD_AT && scenes.length > 1) setPreloadPosition((current.active + 1) % scenes.length);
        if (progress >= 1) { elapsed.current = 0; dispatch({ type: 'advance' }); }
      }
      const progress = scene ? Math.min(1, elapsed.current / scene.durationMs) : 0;
      bars.current.forEach((bar, index) => {
        if (bar) bar.style.transform = `scaleX(${index === current.active ? progress : index < current.active ? 1 : 0})`;
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, clock]);

  const videoRefs = useMemo(() => Array.from({ length }, (_, position) => (element: HTMLVideoElement | null) => {
    const previous = videos.current[position];
    // Release the decoder and network buffers of a video that has really left the DOM (unmounting alone may keep
    // them alive). The check is deferred because React may detach and re-attach the same element (Strict Mode).
    if (!element && previous) {
      setTimeout(() => { if (!previous.isConnected) { previous.pause(); previous.removeAttribute('src'); previous.load(); } }, 0);
    }
    videos.current[position] = element;
    if (element) { element.muted = true; element.defaultMuted = true; }
  }), [length]);
  const progressRefs = useMemo(() => Array.from({ length }, (_, position) => (element: HTMLSpanElement | null) => {
    bars.current[position] = element;
  }), [length]);

  return {
    state, running, preloadPosition,
    select: useCallback((position: number) => dispatch({ type: 'select', position }), []),
    toggle: useCallback(() => dispatch({ type: 'toggle' }), []),
    videoRef: useCallback((position: number) => videoRefs[position] ?? (() => undefined), [videoRefs]),
    progressRef: useCallback((position: number) => progressRefs[position] ?? (() => undefined), [progressRefs]),
    onReady: useCallback((position: number) => dispatch({ type: 'ready', position }), []),
    onError: useCallback((position: number) => dispatch({ type: 'error', position }), []),
  };
}
