# Roadmap

FLUX currently supports steady-state flow reconstruction on directed networks, structural sensor recommendations, blackout experiments, and authenticated workspaces. The directions below are proposals. They carry no delivery dates or commitments.

## Mathematical capability

| Direction | What would make it ready |
| --- | --- |
| **General constrained feasibility** | Evaluate feasible assignments under non-negativity and configured capacities. Validate the solver against independent small-network cases and retain separate algebraic and physical verdicts. |
| **Feasible flow ranges** | Compute per-road lower and upper bounds over the same constrained system. Distinguish infeasible, bounded, and unbounded cases and show the constraints behind each range. |
| **Noise-aware measurements** | Model reading error and boundary uncertainty explicitly. Report residuals and uncertainty under stated assumptions while preserving the exact-input workflow. |
| **Sparse matrix solvers** | Benchmark larger directed networks against the current method. Preserve classification, determinacy, stable IDs, and independently checkable results. |

## Network and sensor workflows

| Direction | What would make it ready |
| --- | --- |
| **Advanced placement** | Compare multi-sensor plans with coverage, cost, redundancy, or reliability constraints. Surface assumptions and trade-offs for each plan. |
| **Real-world data integrations** | Import well-defined traffic datasets with source, timestamp, units, direction, and licence metadata. Validate how imported readings map to road IDs and document missing data. |

## Product and operations

| Direction | What would make it ready |
| --- | --- |
| **Mobile Studio** | Validate editing, mode changes, and evidence inspection on touch devices. Improve canvas framing and test assistive-technology flows. |
| **Account lifecycle** | Define account deletion and workspace export behavior. Verify real-inbox email delivery and document access and retention expectations. |
| **Production monitoring** | Design privacy-conscious health checks and an operational playbook for authentication, workspace failures, map availability, and Hosting transfer usage. |

See [Architecture](ARCHITECTURE.md) and [Mathematics](MATHEMATICS.md) for what ships today. [Product requirements](PRD.md) preserves the original PS-08 scope.
