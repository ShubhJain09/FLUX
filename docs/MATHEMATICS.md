# Mathematical specification
All flows use vehicles/hour. Steady-state exact measurements and known external boundary flows are assumed. No queues, speed or travel time inferred. Directed roads have nonnegative flow; capacity is a separate configured constraint.

## Conservation
Let B have +1 at the source and -1 at the target of each directed road. Let d_i = external inflow_i - external outflow_i. Then Bx=d. Partition measured K and unknown U: A=B_U, b=d-B_K x_K; solve A x_U=b. Keep row/column identity. Reject self-loops in v1; parallel roads may be allowed if distinct IDs.

## Validation and tolerance
- Before solving, reject:
  - non-finite numbers (NaN, ±Infinity) anywhere;
  - negative measurements, boundary flows or capacities;
  - missing endpoints, self-loops and duplicate IDs.
- An invalid network is not solved (`valid: false`, `algebraicStatus: null`), and no road values are returned.
- **Tolerance:** `tol = 1e-9 × max(1, |boundary flows|, |measurements|, |b|)`.
  - Consistent means `|residual| ≤ tol`.
  - Bound checks use `v < −tol` and `v > capacity + tol`.
  - Values within tol of 0 display as 0.
  - Never compare floats for exact equality, and report the tolerance used.

## Solve
Use partial pivoting and reduced row echelon form, configurable tolerance with scale awareness; track row operations. rank(A) < rank([A|b]) implies inconsistent; rank(A)=n unknowns implies unique if consistent; otherwise infinite. Zero unknowns is a validation case: all equations must hold. Return particular solution p and null-space basis N for consistent systems: x=p+Nt. A road is individually inferred iff its row of N is zero within numerical tolerance. Do not report p for unresolved roads. Check residuals against input equations; preserve full precision until display. Handle empty graph explicitly.

## Algebraic determinacy vs physical feasibility
These are two independent results and must never be merged.
- **Determinacy:** per road `measured | inferred | unresolved`; per system `unique | infinite | inconsistent`.
- **Feasibility:** `feasible | violated | not-established | not-applicable`.
  - `feasible`: unique and within bounds.
  - `violated`: some violation was proven.
  - `not-established`: infinite, and no exact violation was found.
  - `not-applicable`: inconsistent.
- A uniquely inferred negative flow is still `unique`. Its value is reported and flagged as violated, never hidden.
- **Non-negativity can force algebraically unresolved roads.** If an invariant sum of non-negative unresolved roads (constant over the null space) equals 0, each of those roads is 0. If it is below 0, no feasible solution exists (`violated`). Such roads stay algebraically `unresolved` and their forced value is reported separately.
- Only these exact invariant-sum checks are used. Subtler bound implications are `not-established` unless a tested LP solver is added (see Ranges).
- Case-by-case UI handling and copy: `docs/handoff/DECISIONS.md` §D3.

## Physical constraints
Measured and uniquely inferred negative or over-capacity flows indicate violations. An infinite equality solution with unresolved variables is not necessarily physically feasible. Unless a verified constrained solver is implemented, report feasibility not established when needed. Do not label capacity as a measured volume or claim capacity threshold predicts queues.

## Observability
For consistent equality systems, nullity n-r is the number of independent additional scalar measurements needed for full algebraic determination. Measuring suitable free-variable roads gives one valid minimal-cardinality set under exact known boundary conditions and no inequality-based inference. Rank gain can be recomputed after adding each candidate measurement row. More sophisticated costs, reliability or sensor-placement optimization are outside the core. Coverage = count(measured or individually inferred)/road count; empty network has no coverage metric. Inconsistent systems must not show reliable inferred coverage. For single-sensor resilience, remove each known road measurement in turn and recompute observability. Do not assume all sensors equally useful. Synthetic truth values are separate from active measurements and unavailable to solver until explicitly supplied.

## Ranges and optional optimization
Only if a licensed, tested LP solver is integrated: minimize/maximize each unresolved road under Ax=b, 0<=x<=c, keeping known readings fixed; distinguish infeasible and unbounded. No independent interval assumptions. Optional min-max utilization objective uses x_i<=z c_i, nonnegative flows, conservation and capacities. Never present a proposed assignment as a prediction.

## Reference fixtures
`fixtures/reference-networks.json` includes exact expected outcomes and stays unchanged. `fixtures/landing-page.json` holds the landing networks (approved prototype IDs, explicit entity map) and `fixtures/engine-edge-cases.json` holds the forced-zero, negative-remainder, capacity, tolerance and invalid-input cases. Their expectations were generated by an independent reference solver that reproduces every reference case. Verify additional randomized small matrices against independent SymPy or other reference implementation. Tests should include zero, fractional flow, redundant rows, multiple components, stale state and invalid inputs.
