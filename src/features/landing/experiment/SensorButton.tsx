import type { CSSProperties, Ref } from 'react';
import { SENSOR_STATUS_STYLE, type SensorStyle } from '../../../components/network-svg/statusStyles';
import { NETWORK_VIEWBOX } from '../networkGeometry';
import styles from './CorridorDiagram.module.css';

/**
 * 44 × 44 sensor target over the diagram (DESIGN_SYSTEM §2.3). Position is a percentage of the 800 × 420
 * network space so it tracks the SVG at every width.
 */
export function SensorButton({ anchor, status, label, pressed, onPress, ref }: {
  anchor: { x: number; y: number }; status: SensorStyle; label: string; pressed: boolean; onPress: () => void;
  ref?: Ref<HTMLButtonElement> | undefined;
}) {
  const { fill, stroke, dash } = SENSOR_STATUS_STYLE[status];
  const position = {
    left: `${(anchor.x / NETWORK_VIEWBOX.width) * 100}%`,
    top: `${(anchor.y / NETWORK_VIEWBOX.height) * 100}%`,
    '--sensor-fill': fill === 'none' ? 'transparent' : fill,
    '--sensor-stroke': stroke,
    '--sensor-border-style': dash ? 'dashed' : 'solid',
  } as CSSProperties;
  return (
    <button ref={ref} type="button" className={styles.sensor} style={position} data-status={status}
      aria-label={label} aria-pressed={pressed} title={label} onClick={onPress}>
      {status === 'suggested' && <span className={styles.sensorRing} aria-hidden="true" />}
      <span className={styles.sensorGlyph} aria-hidden="true">{status === 'offline' ? '×' : ''}</span>
    </button>
  );
}
