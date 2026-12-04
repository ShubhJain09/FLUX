# Architecture
## Stack (proposed)
React + TypeScript + Vite; CSS tokens with Tailwind/shadcn primitives where useful; Zustand; React Flow (@xyflow/react); Motion; KaTeX; optional Three.js/React Three Fiber/Drei; Vitest and Playwright. Choose compatible versions and commit lockfile. Landing-specific choices (CSS Modules, no Tailwind/KaTeX on the landing page, R3F later for the mascot only) are in docs/handoff/IMPLEMENTATION_PLAN.md; Studio may still use Tailwind/shadcn primitives and React Flow where useful. No backend for core prototype unless rules require one.

## Planned layout (create files only when needed)
```text
src/
  app/                     # entry, routes, shell
  core/
    network/               # types, validation
    algebra/               # matrix, RREF and null space
    solver/                # equation construction and result classification
    observability/         # rank, recommendations, failure impact
  features/
    studio/                # workspace composition and inspector
    network/               # 2D editor and custom edges
    city/                  # scene, geometry, materials, animation
    mathematics/           # equations, matrix and derivation
    sensors/               # measurement controls and analysis
    landing/               # marketing and guided experiment
  store/                   # domain actions, selection, revision
  components/              # reusable UI primitives
  styles/                  # tokens and global styles
  data/                    # synthetic examples
  tests/                   # cross-feature tests if needed
```
Pure core never imports higher layers. Feature components call store actions and consume selectors. The store calls core functions. Layout and display never write calculated values as measurements. Keep unit tests adjacent to code; browser tests under tests/e2e.

## Contracts
```ts
interface Junction { id: string; name: string; externalInflow: number; externalOutflow: number }
interface Road { id: string; sourceId: string; targetId: string; capacity: number; measuredFlow: number | null }
interface TrafficNetwork { junctions: Junction[]; roads: Road[] }
interface JunctionLayout { junctionId: string; x: number; y: number }
type AlgebraicStatus = 'unique' | 'infinite' | 'inconsistent';
type RoadStatus = 'measured' | 'inferred' | 'unresolved';          // algebraic determinacy only
type FeasibilityStatus = 'feasible' | 'violated' | 'not-established' | 'not-applicable';
// Entity IDs are unique within one network; global identity is `${networkId}:${entityId}`.
// Display labels are never identifiers. Full result contract: docs/handoff/IMPLEMENTATION_PLAN.md §4.1.
```
Use stable IDs, deterministic ordering and finite numeric checks. Solver output includes rank, pivot/free columns, null-space or equivalent expressions, road results, conservation residuals and row operations. Separately return physical feasibility (feasible, violated, not established, or not applicable when inconsistent), with its violations and any flows forced by non-negativity (docs/MATHEMATICS.md). For inconsistent systems suppress inferred values. A network revision ties solver result to inputs; layout-only changes need not solve again.

## Rendering
2D is the editing authority. Generate 3D road meshes from endpoints and stable IDs; seeded decorative buildings must not overlap roads. Visual crossing does not create a junction. Shared selection drives all representations. Use CSS 3D + Motion for accessible analytical sheets; do not build a second WebGL renderer for UI. Use instancing, shared geometry, adaptive DPR, reduced motion and a 2D fallback. Never calculate traffic in render callbacks.
