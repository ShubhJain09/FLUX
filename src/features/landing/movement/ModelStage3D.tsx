import { useEffect, useMemo, useRef, useState } from 'react';
import { buildMovementView } from '../model/views';
import { usePrefersReducedMotion } from '../hero/media/useMediaEnvironment';
import type { RoadGeometry } from '../networkGeometry';
import { StageScene } from './StageScene';
import { StageToolbar } from './StageToolbar';
import {
  DEFAULT_INSPECT_ROAD, MOVEMENT_STAGES, TONE_COLOR, cameraTransforms, presentStage, stageFit,
} from './stagePresentation';
import { useStageDrag } from './useStageDrag';
import styles from './ModelStage3D.module.css';

type RoadKey = RoadGeometry['id'];

/** Viewport width the approved prototype assumes before the first measurement. */
const INITIAL_VIEWPORT_WIDTH = 800;

/**
 * The spatial stage panel: header rail, CSS-3D viewport, live stage text and toolbar (DESIGN_SYSTEM §5.6).
 * The scene, lines and tag are derived from the engine for the active stage on every change.
 */
export function ModelStage3D({ stageIndex, built }: { stageIndex: number; built: boolean }) {
  const stage = MOVEMENT_STAGES[stageIndex] ?? MOVEMENT_STAGES[0]!;
  const reducedMotion = usePrefersReducedMotion();
  const drag = useStageDrag();
  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewportWidth, setViewportWidth] = useState(INITIAL_VIEWPORT_WIDTH);
  // A road the visitor picked. Inspect falls back to the approved road; that automatic choice is
  // derived, so it disappears on leaving Inspect while a visitor's pick persists.
  const [pickedRoad, setPickedRoad] = useState<RoadKey | null>(null);
  const selectedRoad = pickedRoad ?? (stage.id === 'inspect' ? DEFAULT_INSPECT_ROAD : null);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry?.contentRect.width;
      if (width !== undefined) setViewportWidth(current => Math.abs(width - current) > 4 ? width : current);
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  const view = useMemo(() => buildMovementView(stage.id, selectedRoad ?? undefined), [stage.id, selectedRoad]);
  const revealed = built || reducedMotion;
  const presentation = useMemo(
    () => presentStage(view, stage.id, { selectedRoadId: selectedRoad, revealed, animate: !reducedMotion }),
    [view, stage.id, selectedRoad, revealed, reducedMotion],
  );
  const camera = cameraTransforms(stage.id, stageFit(viewportWidth), drag.offset, presentation.pan);

  const toggleRoad = (roadId: RoadKey) => setPickedRoad(selectedRoad === roadId ? null : roadId);
  const pickFromScene = (roadId: RoadKey) => { if (!drag.endedDrag()) toggleRoad(roadId); };
  const resetView = () => { drag.reset(); setPickedRoad(null); };

  return (
    <div className={styles.panel} data-component="ModelStage3D">
      <div className={styles.rail}>
        <span>Synthetic network · 3 corridors</span>
        <span className={styles.railStage}>{`0${stageIndex + 1} ${stage.title} · ${presentation.tag}`}</span>
      </div>

      <div ref={viewportRef} className={styles.viewport} data-dragging={drag.dragging || undefined} onPointerDown={drag.onPointerDown}>
        <StageScene presentation={presentation} transform={camera.scene} billboard={camera.billboard}
          animateCamera={!drag.dragging && !reducedMotion} revealed={revealed} onPick={pickFromScene} />
        <div className={styles.hint} aria-hidden="true">Drag to rotate · tap a road</div>
      </div>

      <div className={styles.lines} aria-live="polite">
        {presentation.lines.map((line, index) => (
          <div key={index} style={{ color: TONE_COLOR[line.tone] }}>{line.text}</div>
        ))}
      </div>

      <StageToolbar selectedRoadId={selectedRoad} onRotate={drag.rotate} onReset={resetView} onPick={toggleRoad} />
    </div>
  );
}
