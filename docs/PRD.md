# FLUX — PRD v0.1 (proposed for implementation)

This document preserves the original PS-08 requirements and early scope proposals. The original problem requires junction equations, classification of unknown-flow solutions, and verification by substitution. For the shipped Studio modes, geographic renderer, mandatory sign-in, and cloud workspaces, see [Architecture](ARCHITECTURE.md). The [roadmap](ROADMAP.md) lists current proposals. The release and design reports in [handoff](handoff) record how the product evolved.

## Original planning record

## Objective
Build an interactive browser-based traffic reconstruction and sensor observability prototype for PS-08 within a 12-hour individual hackathon. Model junction conservation equations, solve unknown flows, explain underdetermination and recommend additional independent measurements. The distinctive experience combines a dark spatial workspace, synchronized mathematical inspection and a sensor-blackout demonstration.

## Users and non-goals
Initial users: students and researchers exploring small directed networks; traffic monitoring teams are a future audience, not validated customers. No live traffic, predictive travel times, vehicle physics, accounts, payments or backend dependency. Synthetic data is explicitly labeled.

## Product surfaces
- Discover (`/`): concise original FLUX branding, one guided Blind City experiment, methodology and launch Studio. Build after the core works.
- Studio (`/studio`): central city/network canvas; compact navigation, selection-aware inspector, status strip. Modes: City, Network, X-Ray, Sensors; Scenarios optional. One state model, not disconnected dashboards.

## P0 — release gate
| ID | Requirement | Acceptance |
|---|---|---|
| F01 | Directed network editor | Add/edit/delete junctions and roads, set nonnegative external inflows/outflows, capacity and known/null flow; prevent missing endpoints and invalid numbers; reset demo. |
| F02 | Conservation equations | Automatically generate equations and coefficient matrix from every junction; show known terms and stable road-to-column mapping. |
| F03 | Linear solver | Correctly classify unique, infinite and inconsistent systems; handle no unknowns, redundancy, disconnected networks; expose residual and tolerance. |
| F04 | Partial observability | In consistent infinite systems, distinguish uniquely determined unknowns from unresolved ones using null-space dependence; display no fake point values. |
| F05 | Sensor recommendations | Suggest independent free-variable measurements; demonstrate rank gain and require actual user input or explicitly synthetic measurement to resolve. |
| F06 | Evidence inspector | Select a road and highlight related equation(s), variable and relevant elimination steps; preserve selection across modes. |
| F07 | Sensor blackout | Toggle known measurements off without changing underlying road existence; restore only explicitly stored demo or user-provided readings; recompute coverage. |
| F08 | Frontend quality | Refined reference-driven responsive desktop workspace, functional controls, accessible labels, keyboard operation, reduced motion, no broken or placeholder UI. Development builds may show labelled media placeholders; production builds use polished fallbacks and never show controls that do nothing (docs/handoff/DECISIONS.md D7). |
| F09 | Quality | Unit fixtures, typecheck, lint, production build, real browser interaction checks and README; static deployment if allowed. |

## Approved delivery priority (2026-12-03)
1. Foundation and design system.
2. General-purpose engine and tests.
3. Functional Studio (P0).
4. Landing-page migration on the engine.
5. Responsive and accessibility verification.
6. Footage and mascot.
7. Final testing, optimisation, deployment (only with approval) and presentation.

The engine and Studio are never deferred behind marketing work. Details: docs/handoff/DECISIONS.md D8. Hackathon rules and remaining time are still unconfirmed (D9).

## P1 — time-boxed
Procedural 3D city from the same graph; animated flow indicators; CSS 3D analytical layer explorer; marketing experiment driven by solver; simple scenario comparison. City view selection is read/write through shared inspector, while topology editing happens in 2D. 2D is always available.

## P2 — only after P0/P1 stable
Capacity-constrained ranges using verified optimization, minimum peak-utilization assignment, richer terrain and geographic datasets. Do not imply a general LP feature if it is not implemented.

## Demo
Use the three-corridor fixture. Two measured roads of six determine all six (100% observable). Disable one sensor: two of six remain determined (33.3%). Recommend an independent measurement on another corridor. Explicitly enter its synthetic value to restore 100%. Show X-Ray evidence and then edit an arbitrary road. A measurement is not a sensor installation alone; the new reading must be supplied.

## Delivery constraints
Frontend first in visual investment, but verify the mathematical engine early. Time-box first visual spike to 45–60 minutes. Freeze feature additions with at least two hours remaining; prioritize testing, polish and demo. Actual remaining time and mandatory language/library/AI-use rules must be confirmed by the participant; if Python is mandatory, adapt domain boundary without discarding the UI. No external dependencies at runtime beyond bundled assets for core operation. Targets are not measured results.
