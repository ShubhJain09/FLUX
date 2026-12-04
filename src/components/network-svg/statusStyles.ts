export const ROAD_STATUS_STYLE = {
  neutral: { color: 'var(--ink-1)', width: 2, opacity: .5, dash: undefined, dots: false },
  measured: { color: 'var(--green)', width: 3, opacity: 1, dash: undefined, dots: true },
  inferred: { color: 'var(--green)', width: 2.5, opacity: .75, dash: undefined, dots: true },
  synthetic: { color: 'var(--green)', width: 3, opacity: 1, dash: undefined, dots: true },
  unresolved: { color: 'var(--amber)', width: 2.5, opacity: 1, dash: '6 7', dots: false },
  selected: { color: 'var(--ink-1)', width: 4, opacity: 1, dash: undefined, dots: true },
  dim: { color: 'var(--ink-1)', width: 2, opacity: .14, dash: undefined, dots: false },
  conflict: { color: 'var(--coral)', width: 2.5, opacity: 1, dash: undefined, dots: false },
} as const;

export type RoadStyle = keyof typeof ROAD_STATUS_STYLE;
export type SensorStyle = 'online' | 'offline' | 'suggested' | 'waiting' | 'synthetic';

export const SENSOR_STATUS_STYLE = {
  online: { fill: 'var(--green)', stroke: 'var(--green)', dash: undefined },
  offline: { fill: 'var(--surface)', stroke: 'var(--coral)', dash: undefined },
  suggested: { fill: 'none', stroke: 'var(--ink-2)', dash: '3 3' },
  waiting: { fill: 'none', stroke: 'var(--ink-1)', dash: '3 3' },
  synthetic: { fill: 'var(--ink-1)', stroke: 'var(--ink-1)', dash: undefined },
} as const;
