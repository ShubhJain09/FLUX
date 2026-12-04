import type { CSSProperties } from 'react';
import { NETWORK_VIEWBOX } from '../networkGeometry';
import { STAGE_BOUNDARY_STUBS, TONE_COLOR, type StagePresentation } from './stagePresentation';
import styles from './StageScene.module.css';

const BUILD_STAGGER_SECONDS = 0.12;

/**
 * The approved CSS-3D scene (FLUX Landing.dc.html lines 240–310), 800 × 420 units, in DOM layers:
 * foundation plate, road SVG (bed, status line, vehicle dots), junction pillars, sensors,
 * billboard labels, the inspect card and a transparent hit layer on top. Purely presentational;
 * the scene is aria-hidden because the stage text strip and the road picker carry the same information.
 */
export function StageScene({ presentation, transform, billboard, animateCamera, revealed, onPick }: {
  presentation: StagePresentation;
  transform: string;
  billboard: string;
  /** False while dragging or under reduced motion: the camera then follows immediately. */
  animateCamera: boolean;
  revealed: boolean;
  onPick: (roadId: StagePresentation['roads'][number]['id']) => void;
}) {
  const { roads, junctions, sensors, labels, card } = presentation;
  const cameraTransition = animateCamera ? undefined : 'none';
  return (
    <div className={styles.scene} aria-hidden="true" style={{ transform, transition: cameraTransition }}>
      <div className={styles.plate}>
        <div className={styles.plateFront} />
        <div className={styles.plateBack} />
        <div className={styles.plateRight} />
        <div className={styles.plateLeft} />
      </div>

      <svg className={styles.roads} viewBox={`0 0 ${NETWORK_VIEWBOX.width} ${NETWORK_VIEWBOX.height}`}>
        <path className={styles.stubs} d={STAGE_BOUNDARY_STUBS} style={{ opacity: revealed ? 1 : 0 }} />
        {roads.map((road, index) => (
          <g key={road.id}>
            <path className={styles.bed} d={road.d} pathLength={1}
              style={{ strokeDashoffset: revealed ? 0 : 1, transitionDelay: `${(index * BUILD_STAGGER_SECONDS).toFixed(2)}s` }} />
            <path className={styles.line} d={road.d}
              style={{ stroke: road.stroke, strokeWidth: road.width, strokeDasharray: road.dash ?? 'none', opacity: road.opacity }} />
            <path className={styles.dots} d={road.d}
              style={{ opacity: road.dots ? 0.85 : 0, animationDuration: `${road.dotSeconds.toFixed(2)}s`, animationPlayState: road.dots ? 'running' : 'paused' }} />
          </g>
        ))}
      </svg>

      {junctions.map(junction => (
        <div key={junction.id} className={styles.anchor} data-related={junction.related || undefined}
          style={{ left: junction.x, top: junction.y, '--pillar-height': `${junction.height}px` } as CSSProperties}>
          <div className={`${styles.pillarFace} ${styles.pillarFront}`} />
          <div className={`${styles.pillarFace} ${styles.pillarBack}`} />
          <div className={`${styles.pillarSide} ${styles.pillarLeft}`} />
          <div className={`${styles.pillarSide} ${styles.pillarRight}`} />
          <div className={styles.pillarTop} />
        </div>
      ))}

      {sensors.map(sensor => (
        <div key={sensor.roadId} className={`${styles.anchor} ${styles.sensor}`} data-state={sensor.state}
          style={{ left: sensor.x, top: sensor.y }}>
          <div className={styles.sensorRingLayer}><div className={styles.sensorRing} /></div>
          <div className={styles.sensorPost} />
          <div className={styles.sensorHead} />
        </div>
      ))}

      {labels.map(label => (
        <div key={label.key} className={`${styles.anchor} ${styles.billboard}`}
          style={{ left: label.x, top: label.y, opacity: label.visible ? 1 : 0, transform: `translateZ(${label.z}px) ${billboard}`, transition: animateCamera ? undefined : 'opacity .5s' }}>
          <div className={label.callout ? `${styles.label} ${styles.callout}` : styles.label} style={{ color: TONE_COLOR[label.tone] }}>{label.text}</div>
        </div>
      ))}

      {card && (
        <div className={styles.anchor} style={{ left: card.x, top: card.y }}>
          <div className={styles.leader} />
          <div className={`${styles.anchor} ${styles.cardBillboard}`}
            style={{ transform: `translateZ(64px) ${billboard}`, transition: cameraTransition }}>
            <div className={styles.card}>
              <span className={styles.cardKicker}>{card.kicker}</span>
              <span className={styles.cardTitle}>{card.title}</span>
              <span className={styles.cardBody}>{card.body}</span>
              <span className={styles.cardValue} style={{ color: TONE_COLOR[card.tone] }}>{card.value}</span>
            </div>
          </div>
        </div>
      )}

      <svg className={styles.hits} viewBox={`0 0 ${NETWORK_VIEWBOX.width} ${NETWORK_VIEWBOX.height}`}>
        {roads.map(road => <path key={road.id} className={styles.hit} d={road.d} onClick={() => onPick(road.id)} />)}
      </svg>
    </div>
  );
}
