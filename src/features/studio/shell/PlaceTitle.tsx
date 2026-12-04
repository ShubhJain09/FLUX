import { sensorState } from '../../../core/index';
import { useStudio } from '../state/StudioStore';
import styles from './PlaceTitle.module.css';

/** Top-left place block: region, synthetic marker, place name and network size. Never interactive. */
export function PlaceTitle() {
  const { state } = useStudio();
  const { network, place } = state.document;
  const sensors = network.sensors ?? [];
  const online = sensors.filter(sensor => ['online', 'synthetic'].includes(sensorState(sensor))).length;
  // The marker states what is invented: the whole network (fictional) or only the readings.
  const marker = place?.fictional ? 'Synthetic network'
    : sensors.some(sensor => sensor.synthetic) ? 'Synthetic readings' : null;
  const region = place?.region ?? '';
  const fictionalSuffix = place?.fictional && !/fictional/i.test(region) ? ' · Fictional' : '';
  const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

  return (
    <div className={styles.title} data-component="PlaceTitle" data-label-reserve>
      <p className={styles.kicker}>
        {region && <span>{region}</span>}
        {region && marker && <span className={styles.rule} aria-hidden="true" />}
        {marker && <span className={styles.marker}><span className={styles.square} aria-hidden="true" />{marker}{fictionalSuffix}</span>}
      </p>
      <h1 className={styles.name}>{place?.name ?? state.document.title}</h1>
      <p className={styles.meta}>
        {plural(network.junctions.length, 'junction')} · {plural(network.roads.length, 'road')} · {online} of {sensors.length} sensors online
      </p>
    </div>
  );
}
