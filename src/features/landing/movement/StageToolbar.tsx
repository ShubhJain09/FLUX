import { ROADS, type RoadGeometry } from '../networkGeometry';
import styles from './ModelStage3D.module.css';

/** Keyboard path for every pointer interaction on the stage: rotate, reset and pick a road (DESIGN_SYSTEM §5.6). */
export function StageToolbar({ selectedRoadId, onRotate, onReset, onPick }: {
  selectedRoadId: RoadGeometry['id'] | null;
  onRotate: (direction: -1 | 1) => void;
  onReset: () => void;
  onPick: (roadId: RoadGeometry['id']) => void;
}) {
  return (
    <div className={styles.toolbar}>
      <div role="group" aria-label="Rotate view" className={styles.toolGroup}>
        <button type="button" className={styles.iconButton} aria-label="Rotate left" onClick={() => onRotate(-1)}>↺</button>
        <button type="button" className={styles.iconButton} aria-label="Rotate right" onClick={() => onRotate(1)}>↻</button>
        <button type="button" className={styles.textButton} onClick={onReset}>Reset view</button>
      </div>
      <div role="group" aria-label="Select a road" className={styles.roadGroup}>
        <span className={styles.roadLabel} aria-hidden="true">Road</span>
        {ROADS.map(road => (
          <button key={road.id} type="button" className={styles.roadButton} aria-pressed={selectedRoadId === road.id}
            onClick={() => onPick(road.id)}>{road.id}</button>
        ))}
      </div>
    </div>
  );
}
