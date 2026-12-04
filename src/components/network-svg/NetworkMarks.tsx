import { ROAD_STATUS_STYLE, SENSOR_STATUS_STYLE, type RoadStyle, type SensorStyle } from './statusStyles';
import styles from './NetworkMarks.module.css';

export function RoadPath({ path, status }: { path: string; status: RoadStyle }) {
  const { color, width, opacity, dash } = ROAD_STATUS_STYLE[status];
  return <path className={styles.road} d={path} fill="none" stroke={color} strokeWidth={width}
    strokeOpacity={opacity} strokeDasharray={dash} strokeLinecap="round" />;
}

export function JunctionNode({ x, y, radius = 4 }: { x: number; y: number; radius?: number }) {
  return <circle className={styles.junction} cx={x} cy={y} r={radius} fill="var(--surface)" stroke="currentColor" />;
}

export function SensorGlyph({ x, y, status }: { x: number; y: number; status: SensorStyle }) {
  const { fill, stroke, dash } = SENSOR_STATUS_STYLE[status];
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect className={dash || status === 'offline' ? styles.outline : styles.sensor}
        x={-9} y={-9} width={18} height={18} fill={fill} stroke={stroke} strokeWidth={1.5} strokeDasharray={dash} />
      {status === 'offline' && <path className={styles.road} d="M-3 -3 L3 3 M3 -3 L-3 3" stroke={stroke} strokeWidth={1.5} />}
    </g>
  );
}
