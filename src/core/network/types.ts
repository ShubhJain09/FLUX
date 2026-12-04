export type RoadId = string;
export type JunctionId = string;
export type SensorId = string;

export interface Junction {
  readonly id: JunctionId;
  readonly name: string;
  readonly externalInflow: number;
  readonly externalOutflow: number;
}

export interface Road {
  readonly id: RoadId;
  readonly sourceId: JunctionId;
  readonly targetId: JunctionId;
  readonly capacity?: number | null;
  /** A directly supplied reading. Zero is known and null is unknown. */
  readonly measuredFlow: number | null;
}

export interface Sensor {
  readonly id: SensorId;
  readonly roadId: RoadId;
  readonly enabled: boolean;
  readonly reading: number | null;
  readonly synthetic?: boolean;
}

export interface TrafficNetwork {
  readonly id: string;
  readonly junctions: readonly Junction[];
  readonly roads: readonly Road[];
  readonly sensors?: readonly Sensor[];
}

export function byId<T extends { id: string }>(entities: readonly T[]): T[] {
  return entities.toSorted((left, right) => left.id < right.id ? -1 : Number(left.id > right.id));
}
