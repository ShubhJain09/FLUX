import { useCallback, useMemo, useRef, useState } from 'react';
import { landingActions, useLanding, type LensMode } from '../landingStore';
import { SectionHeader } from '../layout/SectionHeader';
import { buildLensView } from '../model/views';
import { useMediaQuery, usePrefersReducedMotion } from '../hero/media/useMediaEnvironment';
import { lensRadius, lockTarget, type LensLock, type Point } from './lensGeometry';
import { lensCounter, lensReadout, lensRoads, lensSensors, readoutSentence } from './lensReadout';
import { LensControls } from './LensControls';
import { LensStage } from './LensStage';
import { useLensLoop, type LensSnapshot } from './useLensLoop';
import { useLiveAnnouncement } from './useLiveAnnouncement';
import styles from './FluxLens.module.css';

/** Readouts reach screen readers only after the lock has held this long (AUDIT D-A5). */
const ANNOUNCE_DELAY_MS = 450;

/** 04 · The Lens: a movable lens over a city plan reveals what the engine knows about each road. */
export function FluxLens() {
  const mode = useLanding(state => state.lensMode);
  const [sizeIndex, setSizeIndex] = useState(1);
  const [touched, setTouched] = useState(false);
  const [snapshot, setSnapshot] = useState<LensSnapshot>({ lock: null, tagLeft: false, tagBelow: false });
  const narrow = useMediaQuery('(width < 700px)');
  const reducedMotion = usePrefersReducedMotion();

  const sectionRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const clipRef = useRef<SVGCircleElement>(null);
  const ringRef = useRef<SVGGElement>(null);
  const parallaxRef = useRef<SVGGElement>(null);

  const radius = lensRadius(sizeIndex, narrow);
  const { setTarget, nudge } = useLensLoop({
    frameRef, sectionRef, clipRef, ringRef, parallaxRef, radius, reducedMotion, touched, onSnapshot: setSnapshot,
  });

  // One engine solve per sensor mode; every value, status and relation below derives from it.
  const view = useMemo(() => buildLensView(mode === 'all'), [mode]);
  const roads = useMemo(() => lensRoads(view, snapshot.lock), [view, snapshot.lock]);
  const sensors = useMemo(() => lensSensors(view), [view]);
  const counter = lensCounter(view);
  const readout = lensReadout(view, snapshot.lock);
  const sentence = readoutSentence(readout);
  const ariaLabel = `City plan with a movable lens. FLUX sees ${counter.determined} of ${counter.total} roads. ${sentence}`;
  // Idle drift changes the lock on its own; only announce what the visitor pointed at.
  const announcement = useLiveAnnouncement(touched ? sentence : null, ANNOUNCE_DELAY_MS);

  const touch = useCallback(() => setTouched(true), []);
  const pointAt = useCallback((point: Point) => { setTarget(point); touch(); }, [setTarget, touch]);
  const look = useCallback((lock: LensLock) => pointAt(lockTarget(lock)), [pointAt]);
  const move = useCallback((dx: number, dy: number) => { nudge(dx, dy); touch(); }, [nudge, touch]);
  const chooseMode = useCallback((next: LensMode) => { landingActions.setLensMode(next); touch(); }, [touch]);
  const chooseSize = useCallback((index: number) => { setSizeIndex(index); touch(); }, [touch]);

  return (
    <section ref={sectionRef} id="xray" data-component="FluxLens" className={styles.section} aria-labelledby="xray-title">
      <div className="flux-container">
        <SectionHeader
          number="04" kicker="The Lens" title="Look beneath the surface." titleId="xray-title"
          lede="From above, a city is streets and rooftops. Move the lens across it to see what FLUX sees: the traffic on every road, including the ones no sensor counts."
          titleBasis="520px" titleMax="820px" ledeBasis="420px"
        />
        <LensStage
          frameRef={frameRef} clipRef={clipRef} ringRef={ringRef} parallaxRef={parallaxRef}
          radius={radius} roads={roads} sensors={sensors} showDots={!reducedMotion}
          counter={counter} readout={readout} ariaLabel={ariaLabel} tagLeft={snapshot.tagLeft} tagBelow={snapshot.tagBelow}
          hint={narrow ? 'Tap or drag sideways to move the lens' : 'Move your cursor over the city'} hintHidden={touched}
          onPoint={pointAt}
        />
        <p className={styles.visuallyHidden} aria-live="polite">{announcement}</p>
        <LensControls
          mode={mode} lock={snapshot.lock} sizeIndex={sizeIndex}
          onMode={chooseMode} onLook={look} onSize={chooseSize} onNudge={move}
        />
      </div>
    </section>
  );
}
