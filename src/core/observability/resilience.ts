import { changeMeasurement, type MeasurementChange } from '../network/measurements';
import type { TrafficNetwork } from '../network/types';
import { solveNetwork } from '../solver/solve';
import { coverage } from './coverage';

export function analyzeMeasurementChange(network: TrafficNetwork, change: MeasurementChange) {
  return compareChange(network, change, solveNetwork(network));
}

function compareChange(network: TrafficNetwork, change: MeasurementChange, before: ReturnType<typeof solveNetwork>) {
  const updatedNetwork = changeMeasurement(network, change);
  const after = solveNetwork(updatedNetwork);
  const beforeCoverage = coverage(before);
  const afterCoverage = coverage(after);
  const countChange = beforeCoverage && afterCoverage ? afterCoverage.determined - beforeCoverage.determined : null;
  const beforeIds = beforeCoverage ? Object.keys(before.roads).filter(id => before.roads[id].value !== null) : [];
  const afterIds = afterCoverage ? Object.keys(after.roads).filter(id => after.roads[id].value !== null) : [];
  return {
    network: updatedNetwork, before, after, beforeCoverage, afterCoverage, countChange,
    lostRoadIds: beforeIds.filter(id => !afterIds.includes(id)),
    gainedRoadIds: afterIds.filter(id => !beforeIds.includes(id)),
  };
}

/** Single-reading resilience includes direct inputs and individual online sensors. */
export function analyzeSensorRemoval(network: TrafficNetwork) {
  const baseline = solveNetwork(network);
  return (baseline.equationSystem?.measurements ?? []).map(({ source, roadId }) => {
    const change: MeasurementChange = source.kind === 'road'
      ? { kind: 'road-reading', roadId, value: null }
      : { kind: 'sensor-enabled', sensorId: source.id, enabled: false };
    return { source, roadId, ...compareChange(network, change, baseline) };
  });
}
