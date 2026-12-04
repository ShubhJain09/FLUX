// Public engine API. All functions are synchronous and accept read-only inputs.
export type { Junction, JunctionId, Road, RoadId, Sensor, SensorId, TrafficNetwork } from './network/types';
export type { Measurement, MeasurementChange, MeasurementSource } from './network/measurements';
export { changeMeasurement, sensorState } from './network/measurements';
export { validateNetwork } from './network/validate';
export type { ValidationCode, ValidationIssue } from './network/validate';
export { buildEquations, NetworkValidationError } from './solver/equations';
export type { EquationSystem, DisplayEquation } from './solver/equations';
export type { RowOperation } from './algebra/rref';
export { solveNetwork } from './solver/solve';
export type { SolveResult, JunctionFlows, RoadResult, RoadStatus, Feasibility, InvariantSum, Violation } from './solver/result';
export { coverage, observability } from './observability/coverage';
export { invariantRelations } from './observability/relations';
export { recommendMeasurements, measurementCandidates } from './observability/recommend';
export { analyzeMeasurementChange, analyzeSensorRemoval } from './observability/resilience';
