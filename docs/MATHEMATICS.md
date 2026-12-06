# Mathematical method

FLUX answers a steady-state question. Given a directed network, known boundary inflows and outflows, and available readings, which road flows follow from conservation? All flows use vehicles per hour. Roads are oriented in the direction of positive flow.

![Pipeline from validated network and readings to junction equations, row reduction, road determinacy, physical checks, and verification.](assets/diagrams/computation.svg)

## 1. Generate the equations

Define the directed incidence matrix `B` with one row per junction and one column per road. A road contributes `+1` at its source and `−1` at its target. The boundary vector `d` is external inflow minus external outflow, so conservation is `Bx = d`.

Partition the roads into known values `x_K` and unknown flows `x_U`. Substituting the known values yields `A x_U = b`, with `A = B_U` and `b = d − B_K x_K`. Stable IDs preserve row and column identity. A disabled or missing reading contributes no known value. A recorded zero is a known value.

Inputs must be finite and structurally valid. Negative readings, boundary flows, or capacities, duplicate IDs, self-loops, and missing endpoints are rejected before solving. Parallel roads can be represented by distinct IDs. Conflicting valid measurements are handled as evidence of inconsistency.

## 2. Classify the equality system

The engine applies partial-pivot reduced row echelon form (RREF) and tracks its row operations. Rank captures how many independent directions the equations constrain. With `n` unknown roads:

| Result | Rank condition | Interpretation |
| --- | --- | --- |
| Unique | `rank(A) = rank([A\|b]) = n` | Every unknown is determined. |
| Multiple | `rank(A) = rank([A\|b]) < n` | The solution family has free directions. |
| Inconsistent | `rank(A) < rank([A\|b])` | A contradictory equation remains after elimination. A conflicting measurement can also make the full stacked system inconsistent. |

The unknown-road rank applies to the partitioned system. The full-system rank applies to the junction equations stacked with measurement equations. The engine checks original residuals, dependent rows, and measurement conflicts against the flow tolerance. With no unknowns, this becomes a consistency check on the supplied values. Studio handles an empty network separately.

The default flow tolerance is `1e-9 × max(1, |boundary flows|, |readings|, |b|)`, where the maximum is over magnitudes. The solver uses a separate coefficient tolerance for pivot and null-space calculations. A residual within flow tolerance passes. Non-negativity and capacity comparisons use the same flow tolerance, and values near zero are displayed as zero.

## 3. Read each road and check physical bounds

For a consistent equality system, write the family as `x_U = p + Nt`. Here `p` is a particular assignment, the columns of `N` span the null space, and `t` varies over the free coordinates. An unknown road is individually determined when every null-space direction is zero in that road's coordinate. Otherwise, the road stays unresolved. Invariant sums can still describe what is known.

Physical feasibility is a separate result:

- A unique solution within the implemented bounds is **feasible**. A determined negative or over-capacity flow is a **violation**, with the computed value retained as evidence.
- All-positive invariant sums, including certificates found from directed cuts, can prove a violation if the total is negative or force the participating unresolved roads to zero when the total is zero. A forced zero is reported separately from algebraic determination.
- For an underdetermined system without a proved violation, general feasibility is **not established**. For an inconsistent equality system, feasibility is **not applicable**.

General capacity-constrained feasibility and feasible ranges require additional methods. See the [roadmap](ROADMAP.md).

## 4. Verify the original junctions

The Studio verification view reconstructs each original junction balance using its incoming, outgoing, and boundary terms. It checks the residual against tolerance without relying on an eliminated row as proof. For a multiple-solution system, it can check the labelled representative obtained by setting free coordinates to zero. This assignment is for verification. The unresolved roads still have no point estimate in the network. For inconsistent inputs the panel shows contradiction evidence.

## Worked example

In the Bengaluru teaching case, the boundary input is 900 vehicles/hour. The synthetic north and central readings are 260 and 340.

```text
900 = 260 + 340 + s
s   = 300 vehicles/hour
```

The synthetic example has six directed roads, two in each corridor. With both readings, all six road values are determined. Switch off the central sensor and the two north road values stay fixed at 260. The remaining four roads are unresolved, although the central and south corridor flows still sum to 640. The [scenario definitions](../src/features/studio/model/scenarios.ts) and [Studio tests](../tests/unit/studio-model.test.ts) record these results.

## Discover and Blackout

For a consistent equality system, nullity `n − rank(A)` counts the independent additional scalar measurements needed for full algebraic determination. Discover compares candidate roads by rank gain and the roads each reading could make determinate. It recommends a location. The user supplies the reading.

Blackout compares current determinacy with the same network evaluated with all stored sensors enabled. It reports which roads lost their values. Coverage counts measured and individually inferred roads in a consistent network.

[Core implementation](../src/core) · [Reference fixtures](../fixtures/reference-networks.json) · [Edge cases](../fixtures/engine-edge-cases.json) · [Testing](TESTING.md)
