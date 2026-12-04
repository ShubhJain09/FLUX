import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { useDocumentVisible } from '../hero/media/useMediaEnvironment';
import {
  STAGE_CENTER, clampToStage, easingFactor, idleDriftTarget, lensHit, parallaxOffset, tagSide,
  type LensLock, type Point,
} from './lensGeometry';

export interface LensSnapshot { lock: LensLock | null; tagLeft: boolean; tagBelow: boolean }

export interface LensLoopOptions {
  /** The lens frame: the loop only runs while it intersects the viewport (AUDIT D-P1). */
  frameRef: RefObject<Element | null>;
  /** The whole section: idle drift only runs while it crosses the middle of the viewport. */
  sectionRef: RefObject<Element | null>;
  clipRef: RefObject<SVGCircleElement | null>;
  ringRef: RefObject<SVGGElement | null>;
  parallaxRef: RefObject<SVGGElement | null>;
  radius: number;
  reducedMotion: boolean;
  /** Once the visitor interacts, idle drift stops for good. */
  touched: boolean;
  /** Called only when the locked entity or tag side changes, never per frame. */
  onSnapshot: (snapshot: LensSnapshot) => void;
}

const SETTLED = 0.05;
const MAX_FRAME_MS = 100;

/**
 * Per-frame Lens motion (MOTION_SPEC §6). Writes the clip circle, ring and parallax transforms directly
 * through refs; React state changes only through `onSnapshot`. The loop sleeps when the lens is off-screen,
 * the tab is hidden, or the lens has settled with no drift to follow.
 */
export function useLensLoop({
  frameRef, sectionRef, clipRef, ringRef, parallaxRef, radius, reducedMotion, touched, onSnapshot,
}: LensLoopOptions) {
  const documentVisible = useDocumentVisible();
  const position = useRef<Point>({ ...STAGE_CENTER });
  const target = useRef<Point>({ ...STAGE_CENTER });
  const snapshot = useRef<LensSnapshot>({ lock: null, tagLeft: false, tagBelow: false });
  const frame = useRef(0);
  const lastTime = useRef<number | null>(null);
  const inView = useRef(false);
  const sectionActive = useRef(false);
  /** Set synchronously by setTarget, so drift cannot overwrite a target before React commits `touched`. */
  const steered = useRef(false);
  const settings = useRef({ radius, reducedMotion, touched, documentVisible, onSnapshot });

  const tick = useCallback((now: number) => {
    frame.current = 0;
    const { radius: r, reducedMotion: reduce, touched: interacted } = settings.current;
    const drifting = !interacted && !steered.current && !reduce && sectionActive.current;
    const dt = lastTime.current === null ? 1000 / 60 : Math.min(MAX_FRAME_MS, now - lastTime.current);
    lastTime.current = now;
    if (drifting) target.current = idleDriftTarget(now / 1000);

    const p = position.current;
    const q = target.current;
    const k = easingFactor(dt, reduce);
    p.x += (q.x - p.x) * k;
    p.y += (q.y - p.y) * k;
    const settled = Math.abs(q.x - p.x) < SETTLED && Math.abs(q.y - p.y) < SETTLED;
    if (settled) { p.x = q.x; p.y = q.y; }

    const x = p.x.toFixed(1);
    const y = p.y.toFixed(1);
    clipRef.current?.setAttribute('cx', x);
    clipRef.current?.setAttribute('cy', y);
    ringRef.current?.setAttribute('transform', `translate(${x} ${y})`);
    const offset = parallaxOffset(p);
    parallaxRef.current?.setAttribute('transform', `translate(${offset.x.toFixed(2)} ${offset.y.toFixed(2)})`);

    const lock = lensHit(p.x, p.y, r);
    const { tagLeft, tagBelow } = tagSide(p);
    const previous = snapshot.current;
    if (lock !== previous.lock || tagLeft !== previous.tagLeft || tagBelow !== previous.tagBelow) {
      snapshot.current = { lock, tagLeft, tagBelow };
      settings.current.onSnapshot(snapshot.current);
    }

    if (!settled || drifting) frame.current = requestAnimationFrame(tick);
    else lastTime.current = null;
  }, [clipRef, ringRef, parallaxRef]);

  /** Starts the loop if it may run and is not already running. */
  const wake = useCallback(() => {
    if (frame.current || !inView.current || !settings.current.documentVisible) return;
    lastTime.current = null;
    frame.current = requestAnimationFrame(tick);
  }, [tick]);

  const sleep = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    lastTime.current = null;
  }, []);

  useLayoutEffect(() => {
    settings.current = { radius, reducedMotion, touched, documentVisible, onSnapshot };
  });

  // Inputs that change the drift, the jump size or the lock radius need one more pass.
  useEffect(() => {
    if (documentVisible) wake(); else sleep();
  }, [documentVisible, radius, reducedMotion, touched, wake, sleep]);

  useEffect(() => {
    const frameElement = frameRef.current;
    const sectionElement = sectionRef.current;
    if (!frameElement || !sectionElement || typeof IntersectionObserver === 'undefined') return;
    const visibility = new IntersectionObserver(([entry]) => {
      inView.current = entry?.isIntersecting ?? false;
      // Also pauses the CSS vehicle-dot animations while the lens is off-screen.
      frameElement.toggleAttribute('data-paused', !inView.current);
      if (inView.current) wake(); else sleep();
    });
    // A zero-height root at the viewport's midline: the section is "current" while it crosses it (MOTION_SPEC §3).
    const midline = new IntersectionObserver(([entry]) => {
      sectionActive.current = entry?.isIntersecting ?? false;
      wake();
    }, { rootMargin: '-50% 0px -50% 0px' });
    visibility.observe(frameElement);
    midline.observe(sectionElement);
    return () => { visibility.disconnect(); midline.disconnect(); sleep(); };
  }, [frameRef, sectionRef, wake, sleep]);

  const setTarget = useCallback((point: Point) => {
    steered.current = true;
    target.current = clampToStage(point);
    wake();
  }, [wake]);

  const nudge = useCallback((dx: number, dy: number) => {
    setTarget({ x: target.current.x + dx, y: target.current.y + dy });
  }, [setTarget]);

  return { setTarget, nudge };
}
