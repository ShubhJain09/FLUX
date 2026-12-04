import { useRef, type PointerEvent, type RefObject } from 'react';
import { STAGE, STAGE_CENTER, clampToStage, type Point } from './lensGeometry';
import type { LensReadout, lensCounter, lensRoads, lensSensors } from './lensReadout';
import { CitySurface, LensRing, RevealGround, RevealNetwork } from './LensLayers';
import styles from './FluxLens.module.css';

// One Lens per page, so a fixed id keeps the `url(#…)` reference free of escaping concerns.
const CLIP_ID = 'flux-lens-clip';

/** Converts a pointer position into stage units through the SVG's own transform (handles `slice` cropping). */
function stagePoint(svg: SVGSVGElement, clientX: number, clientY: number): Point | null {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
  return clampToStage(point);
}

export function LensStage({
  frameRef, clipRef, ringRef, parallaxRef, radius, roads, sensors, showDots, counter, readout, ariaLabel, tagLeft, tagBelow, hint, hintHidden, onPoint,
}: {
  /** Written per frame by useLensLoop. */
  frameRef: RefObject<HTMLDivElement | null>;
  clipRef: RefObject<SVGCircleElement | null>;
  ringRef: RefObject<SVGGElement | null>;
  parallaxRef: RefObject<SVGGElement | null>;
  radius: number;
  roads: ReturnType<typeof lensRoads>;
  sensors: ReturnType<typeof lensSensors>;
  showDots: boolean;
  counter: ReturnType<typeof lensCounter>;
  readout: LensReadout;
  ariaLabel: string;
  tagLeft: boolean;
  tagBelow: boolean;
  hint: string;
  hintHidden: boolean;
  /** Moves the lens target; marks the lens as touched. */
  onPoint: (point: Point) => void;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const pointerDown = useRef(false);

  const follow = (event: PointerEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const point = stagePoint(svgRef.current, event.clientX, event.clientY);
    if (point) onPoint(point);
  };
  // Mouse and pen follow on hover. Touch follows only while down, so a vertical swipe still scrolls (pan-y).
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (event.pointerType === 'touch' && !pointerDown.current) return;
    follow(event);
  };
  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => { pointerDown.current = true; follow(event); };
  const onPointerUp = () => { pointerDown.current = false; };

  const roundedRadius = Math.round(radius);
  return (
    <div ref={frameRef} className={styles.frame}>
      <svg
        ref={svgRef} className={styles.stage} viewBox={`0 0 ${STAGE.width} ${STAGE.height}`} preserveAspectRatio="xMidYMid slice"
        role="img" aria-label={ariaLabel}
        onPointerMove={onPointerMove} onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
      >
        <defs>
          <clipPath id={CLIP_ID}>
            <circle ref={clipRef} cx={STAGE_CENTER.x} cy={STAGE_CENTER.y} r={roundedRadius} />
          </clipPath>
        </defs>
        <CitySurface />
        <g style={{ clipPath: `url(#${CLIP_ID})` }}>
          <RevealGround />
          <g ref={parallaxRef}>
            <RevealNetwork roads={roads} sensors={sensors} showDots={showDots} />
          </g>
        </g>
        <LensRing ringRef={ringRef} radius={roundedRadius} tagLeft={tagLeft} tagBelow={tagBelow} readout={readout} />
      </svg>

      <div className={styles.counter} aria-live="polite">
        <span className={styles.counterLabel}>FLUX sees</span>
        <span className={styles.counterValue} data-tone={counter.tone}>{counter.determined} of {counter.total} roads</span>
      </div>
      <div className={styles.hint} aria-hidden="true" data-hidden={hintHidden || undefined}>{hint}</div>
    </div>
  );
}
