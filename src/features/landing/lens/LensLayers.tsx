import { memo, type RefObject } from 'react';
import { flowDuration, JUNCTIONS, ROADS } from '../networkGeometry';
import {
  CITY_BLOCKS, LENS_BOUNDARY_STUBS, NETWORK_TRANSFORM, STAGE, STAGE_CENTER, TAG, ringTicks, tagLayout,
} from './lensGeometry';
import type { LensReadout, lensRoads, lensSensors } from './lensReadout';
import styles from './FluxLens.module.css';

const BLOCK_SHADE = [styles.block0, styles.block1, styles.block2] as const;

/** The city from above: ground, blocks and carved streets. Static. */
export const CitySurface = memo(function CitySurface() {
  return (
    <>
      <rect className={styles.ground} width={STAGE.width} height={STAGE.height} />
      {CITY_BLOCKS.map(block => (
        <rect key={`${block.x},${block.y}`} className={BLOCK_SHADE[block.shade]} x={block.x} y={block.y} width={block.width} height={block.height} />
      ))}
      <g transform={NETWORK_TRANSFORM}>
        <path className={styles.carve} d={LENS_BOUNDARY_STUBS} />
        {ROADS.map(road => <path key={road.id} className={styles.carve} d={road.d} />)}
      </g>
    </>
  );
});

/** Reveal-layer ground: the same blocks as outlines on bg-0. Static. */
export const RevealGround = memo(function RevealGround() {
  return (
    <>
      <rect className={styles.revealGround} width={STAGE.width} height={STAGE.height} />
      {CITY_BLOCKS.map(block => (
        <rect key={`${block.x},${block.y}`} className={styles.blockOutline} x={block.x} y={block.y} width={block.width} height={block.height} />
      ))}
    </>
  );
});

/** The network as FLUX sees it, in network coordinates. Re-renders only when the lock or engine result changes. */
export function RevealNetwork({ roads, sensors, showDots }: {
  roads: ReturnType<typeof lensRoads>; sensors: ReturnType<typeof lensSensors>; showDots: boolean;
}) {
  return (
    <g transform={NETWORK_TRANSFORM}>
      <path className={styles.stubs} d={LENS_BOUNDARY_STUBS} />
      {roads.map(road => (
        <g key={road.id}>
          <path className={styles.roadBed} d={road.d} />
          <path className={styles.road} d={road.d} style={{ stroke: road.stroke, strokeWidth: road.width, strokeDasharray: road.dash ?? 'none' }} />
          {showDots && road.flowVolume !== null && (
            <path className={styles.dots} d={road.d} style={{ animationDuration: `${flowDuration(road.flowVolume).toFixed(2)}s` }} />
          )}
          <text className={styles.roadLabel} x={road.labelX} y={road.labelY} style={{ fill: road.labelColor }}>{road.label}</text>
        </g>
      ))}
      {JUNCTIONS.map(junction => <circle key={junction.id} className={styles.junction} cx={junction.x} cy={junction.y} r={9} />)}
      {sensors.map(sensor => (
        <rect key={sensor.id} className={styles.sensor} x={sensor.x} y={sensor.y} width={18} height={18} style={{ fill: sensor.fill, stroke: sensor.stroke }} />
      ))}
    </g>
  );
}

/**
 * Ring, ticks and readout tag. The group's transform is written per frame by useLensLoop; React renders
 * only the initial centre and never changes it, so the two never fight.
 */
export function LensRing({ ringRef, radius, tagLeft, tagBelow, readout }: {
  ringRef: RefObject<SVGGElement | null>; radius: number; tagLeft: boolean; tagBelow: boolean; readout: LensReadout;
}) {
  const tag = tagLayout(radius, tagLeft, tagBelow);
  return (
    <g ref={ringRef} className={styles.ring} transform={`translate(${STAGE_CENTER.x} ${STAGE_CENTER.y})`}>
      <circle className={styles.ringShadow} r={radius + 9} />
      <circle className={styles.ringLine} r={radius} />
      {ringTicks(radius).map((tick, index) => <line key={index} className={styles.tick} {...tick} />)}
      <g transform={`translate(${tag.x} ${tag.y})`}>
        <line className={styles.leader} x1={tag.leaderX} y1={tag.leaderY} x2={0} y2={0} />
        <rect className={styles.tagBox} x={tag.rectX} y={-TAG.height / 2} width={TAG.width} height={TAG.height} />
        <text className={styles.tagKicker} x={tag.textX} y={-20}>{readout.kicker}</text>
        <text className={`${styles.tagValue} ${styles[`tone-${readout.tone}`]}`} x={tag.textX} y={10}>{readout.value}</text>
        <text className={styles.tagDetail} x={tag.textX} y={32}>{readout.detail}</text>
      </g>
    </g>
  );
}
