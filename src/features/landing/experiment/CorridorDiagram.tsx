import { useCallback, useRef, type CSSProperties, type Ref } from 'react';
import { ROAD_STATUS_STYLE, type SensorStyle } from '../../../components/network-svg/statusStyles';
import { corridorForRoad, southRoad } from '../model/scenarios';
import { BOUNDARY_STUBS, flowDuration, JUNCTIONS, NETWORK_VIEWBOX, ROADS } from '../networkGeometry';
import {
  boundaryFlows, diagramLabel, hasDots, roadLabelTone, sensorAnchor, sensorLabel, showSuggestion, suggestedSlotLabel,
  type ExperimentView, type SensorView,
} from './experimentPresentation';
import { ReadingForm } from './ReadingForm';
import { SensorButton } from './SensorButton';
import styles from './CorridorDiagram.module.css';
import tones from './tones.module.css';

export interface ReadingFormProps {
  open: boolean; draft: string; error: string | null; inputRef: Ref<HTMLInputElement>;
  onDraft: (draft: string) => void; onSubmit: () => void; onClose: () => void; onRemove: () => void;
}

const SENSOR_STYLE: Record<SensorView['state'], SensorStyle> = {
  online: 'online', offline: 'offline', waiting: 'waiting', synthetic: 'synthetic',
};

/** Diagram column: corridor SVG, sensor targets, the reading form, the pair caption and the legend. */
export function CorridorDiagram({ view, reducedMotion, form, onToggleSensor, onPlaceSensor, onEditReading }: {
  view: ExperimentView; reducedMotion: boolean; form: ReadingFormProps;
  onToggleSensor: (sensor: 'north' | 'central') => void; onPlaceSensor: () => void; onEditReading: () => void;
}) {
  const southButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useCallback(() => { window.setTimeout(() => southButton.current?.focus(), 0); }, []);
  const { entering, leaving } = boundaryFlows(view);
  const southCorridor = corridorForRoad(southRoad) ?? southRoad;
  const southAnchor = sensorAnchor(southRoad);
  const southPlaced = view.sensors.some(sensor => sensor.roadId === southRoad);
  const suggestedAnchor = view.suggestedRoad ? sensorAnchor(view.suggestedRoad.roadId) : null;
  const captionTone = view.severity === 'unresolved' ? tones.amber : tones.green;

  return (
    <div className={styles.column}>
      <div className={styles.stagePad}>
        <div className={styles.stage}>
          <div className={styles.aspect}>
            <svg className={styles.svg} viewBox={`0 0 ${NETWORK_VIEWBOX.width} ${NETWORK_VIEWBOX.height}`} role="img" aria-label={diagramLabel(view)}>
              <path className={styles.stub} d={BOUNDARY_STUBS} />
              <text className={styles.stubLabel} x={10} y={192}>{entering} in</text>
              <text className={styles.stubLabel} x={790} y={192} textAnchor="end">{leaving} out</text>
              {ROADS.map(geometry => {
                const road = view.roads.find(candidate => candidate.id === geometry.id);
                const style = ROAD_STATUS_STYLE[road?.presentation ?? 'neutral'];
                const flowing = !reducedMotion && road !== undefined && hasDots(road) && road.value !== null;
                return (
                  <g key={geometry.id}>
                    <path className={styles.bed} d={geometry.d} />
                    <path className={styles.road} d={geometry.d} style={{
                      stroke: style.color, strokeWidth: style.width, strokeDasharray: style.dash ?? 'none', opacity: style.opacity,
                    }} />
                    {!reducedMotion && (
                      <path className={styles.dots} d={geometry.d} data-flowing={flowing}
                        style={{ '--flow-duration': `${flowDuration(road?.value ?? 0)}s` } as CSSProperties} />
                    )}
                    <text className={`${styles.roadLabel} ${road ? tones[roadLabelTone(road)] : tones.ink2}`}
                      x={geometry.label.x} y={geometry.label.y} textAnchor="middle">{road?.label ?? ''}</text>
                  </g>
                );
              })}
              {JUNCTIONS.map(junction => <circle key={junction.id} className={styles.node} cx={junction.x} cy={junction.y} r={7} />)}
            </svg>
            {view.sensors.map(sensor => {
              const anchor = sensorAnchor(sensor.roadId);
              const corridor = corridorForRoad(sensor.roadId);
              if (!anchor || !corridor) return null;
              const toggle = sensor.id === 'north' || sensor.id === 'central' ? sensor.id : null;
              return (
                <SensorButton key={sensor.id} anchor={anchor} status={SENSOR_STYLE[sensor.state]} label={sensorLabel(sensor, corridor)}
                  pressed={sensor.state === 'online' || sensor.state === 'synthetic'}
                  ref={sensor.roadId === southRoad ? southButton : undefined}
                  onPress={toggle ? () => onToggleSensor(toggle) : onEditReading} />
              );
            })}
            {!southPlaced && showSuggestion(view) && suggestedAnchor && view.suggestedRoad?.roadId === southRoad && (
              <SensorButton anchor={suggestedAnchor} status="suggested" label={suggestedSlotLabel(southCorridor)}
                pressed={false} ref={southButton} onPress={onPlaceSensor} />
            )}
          </div>
          {form.open && southAnchor && (
            <ReadingForm corridor={southCorridor} anchor={southAnchor} draft={form.draft} error={form.error} limit={view.readingLimit}
              inputRef={form.inputRef} onDraft={form.onDraft} onSubmit={form.onSubmit} onClose={form.onClose} onRemove={form.onRemove}
              onClosedWithFocus={returnFocus} />
          )}
        </div>
        <div className={`${styles.caption} ${captionTone}`} aria-live="polite">{view.caption}</div>
      </div>
      <div className={styles.legend}>
        <span className={styles.legendItem}><span className={styles.swatchSensor} aria-hidden="true" />Sensor online · tap to switch off</span>
        <span className={styles.legendItem}><span className={styles.swatchFlow} aria-hidden="true" />Visible flow</span>
        <span className={styles.legendItem}><span className={styles.swatchUnknown} aria-hidden="true" />Unknown flow</span>
      </div>
    </div>
  );
}
