# Phase 04 — FLUX Studio (production implementation)

Date: 2026-12-04. Route: `/studio` (all "Open Studio" buttons on the landing page link to it).

## PS-08 acceptance (verified through the real UI and the existing engine)
| Requirement | How Studio demonstrates it | Evidence |
|---|---|---|
| 1. Conservation rules → equations | Inspector "Equations" lists one equation per junction (`A: in 900 = c1 + s1 + n1`) plus each active reading; Verify drawer shows the coefficient matrix `[B \| d]` and reduced `[A \| b]` | unit `studio-model.test.ts`; screenshots |
| 2. Solve unknown flows | Existing `src/core` RREF engine (unchanged); inferred roads show value + derivation `s1 = 900 − n1 − c1` | unit + e2e |
| 3. One / none / many | Status banner, inspector and verdict: "Exactly one solution", "No solution", "Multiple possible solutions"; physical feasibility kept separate ("Physically infeasible", algebra: unique) | e2e, 4 scenarios × 4 viewports |
| 4. Verify by substitution | "Verify by substitution" drawer substitutes values into each original junction equation, recomputes in/out totals and residuals independently of the solver, and checks the documented tolerance. Multiple solutions: general relations plus a labelled representative member. No solution: contradiction evidence (900 ≠ 950, eliminated row `0 = −50`) and no fake values | unit + e2e |

Scenarios (Bengaluru CBD, synthetic readings): unique (260/340/300), multiple (central sensor off → `c1 + s1 = 640`), no solution (exit 950 vs 900 in), physically infeasible (central 700 → `s1 = −60`), blank network.

## Architecture
- `src/features/studio/model/` (pure): `document.ts` (StudioDocument: one network + separate geo/schematic layouts + OSM geometry), `editor.ts` (all edits as a reducer), `scenarios.ts`, `verification.ts` (independent substitution), `derivation.ts` (exact linear dependencies by re-solving with each reading +1), `persistence.ts` (localStorage, JSON import/export).
- `state/`: one `useReducer` store; the engine runs once per document change (`buildStudioDerived`) and every panel reads that single result. `focus.ts` drives dependency highlighting in both views.
- Views share the same state: `map/` (MapLibre GL 6.20 + deck.gl 9.4 interleaved overlay, lazy chunk), `schematic/` (SVG editor), `builder/`, `inspector/`, `verify/`, `shell/`.
- Measurements are sensors (`m:<roadId>`); switching one off keeps its last reading as evidence but removes it from the equations (sensor blackout).

## Geography
- Bengaluru chosen: OSM road and building coverage in the MG Road CBD is good, and OpenFreeMap serves it with `render_height` buildings.
- `scripts/build-bengaluru-network.py` builds `fixtures/geo/bengaluru-cbd.json` from an Overpass export. Topology comes only from shared OSM vertices (never geometric crossings), so flyovers connect only where OSM says. Paths are directed shortest paths that respect `oneway`. Junctions were chosen by exhaustive search for legal, near-disjoint corridors (8 m shared, max detour 1.15×). The fixture contains geometry and provenance only, no traffic values.
- Decorative basemap streets are muted and never enter the solver; only the six curated analytical roads do.

## Feature inventory (verified in the browser unless noted)
- Builder: add, rename and delete junctions; inflow and outflow; add roads (by pointer or the accessible form); reverse; delete; enter, clear and switch off readings; field validation ("Enter a finite number, 0 or more."); scenarios; reset.
- Schematic: drag junctions, arrow-key nudges, click-to-place, two-click road drawing, keyboard selection, parallel roads drawn as curves.
- Map: OpenFreeMap dark style tinted graphite; extruded OSM buildings; perspective, top-down and fit-network camera; selection easing; wide ribbons (measured solid, inferred translucent with a centre line, unresolved amber dashed, conflict coral); direction chevrons; TripsLayer trails only on determined positive roads (off under reduced motion); sensor and suggested-sensor markers; anchored labels; attribution.
- Inspector: system, road and junction views; derivation and dependencies; sensor blackout with a before/after observability preview; sensor recommendations ("a location, not a reading").
- Verify: per-junction substitution table, measurement checks, tolerance rule, and progressive disclosure (matrices, RREF with pivots, rank and free variables, elimination steps).
- WebGL failure falls back to the schematic with a notice (e2e). Local persistence and JSON import/export round-trip (unit; the export download itself was not tested in the browser).
- Landing: the Studio preview frame now shows a real capture (D7); landing layout is otherwise unchanged.

## Verification run (production build)
- `npm run typecheck`, `npm run lint`: clean.
- `npm test`: 127 / 127 (19 new in `tests/unit/studio-model.test.ts`).
- `npm run build`: OK.
- `npx playwright test`: 103 passed, 0 failed, 33 skipped (all pre-existing per-project skips). It includes 11 Studio tests × 4 projects: navigation from the landing page, the 4 scenarios with verdicts, no values on unresolved roads, a user-built network, sensor blackout, and the WebGL fallback.
- Browser console: no errors in the captured runs. Known warnings: a missing "wood-pattern" image in the hosted style, and one deck.gl `texSubImage2D` warning.

## Performance (local production preview, Apple Silicon, Chromium)
- Studio shell to solver result visible: ~0.82 s from navigation.
- Chunks (gzip): StudioPage 25.6 KB, MapCanvas 546 KB (lazy, map view only), MapLibre worker 557 KB raw. The landing bundle does not include any Studio or map code.

## Dependencies and licences
- maplibre-gl 6.20.0 (BSD-3-Clause)
- @deck.gl/core, layers, mapbox and geo-layers 9.4.2 (MIT)
- @luma.gl/core 9.4 (MIT)

Notices are in `public/licenses/`. Data: OpenStreetMap (ODbL) via OpenFreeMap / OpenMapTiles, attributed on the map. No keys, billing or AI services are used.

## Limitations and follow-ups
- `MapCanvas.tsx` shims `map.transform` because `@deck.gl/mapbox` 9.4.2 reads a field that MapLibre 6 removed. Remove the shim once deck.gl supports MapLibre 6.
- Analytical ribbons render on top of buildings (depth-tested ribbons were fragmented by street-edge walls).
- Map junction dragging is not implemented (the schematic supports it). Moving a junction in the schematic never changes its map position.
- Labels can crowd on short roads. Road renaming is in the model but not exposed in the UI.
- Touch drag, screen-reader announcements and the 10 s map-timeout path are not verified.
- Animated 3D mascot: not integrated. The FLUX-assets handoff keeps production on stills (the candidate GLB is 3.96 MB, over the 1.5 MB limit).
- Studio visual direction awaits owner and Claude Design review (D4). Panels are modular CSS modules over a shared store, so restyling does not touch the logic.

## Deployment (not performed; needs approval)
`npm ci && npm run build` produces a static `dist/`. Host it on any static host with an SPA fallback so `/studio` serves `index.html` (e.g. Netlify `_redirects`: `/* /index.html 200`; Vercel rewrites). No environment variables are needed. The map needs outbound access to `tiles.openfreemap.org`; without it Studio still works through the schematic fallback.

## Demo walkthrough (≈2 min)
1. On the landing page, click **Open Studio**. The map of Bengaluru's CBD loads with the **Exactly one solution** scenario.
2. Point out the measured roads (solid, with sensor diamonds), the inferred roads (translucent) and the light trails. Click **s1**: the inspector shows `s1 = 900 − n1 − c1 = 300` and its dependencies.
3. Open **Verify by substitution**: every junction equation holds with residual 0, and the verdict is PASS.
4. Choose **Multiple solutions**: the amber roads show `?`, the banner reads `c1 + s1 = 640`, "measure here" markers appear, and the verify drawer shows the relations and a labelled representative member.
5. Choose **No solution**: the drawer shows 900 in ≠ 950 out and the row `0 = −50`, with no values.
6. Choose **Physically infeasible**: s1 = −60 in coral, algebra unique and physics violated.
7. Switch to **Schematic**, choose **Blank network**, add three junctions and two roads, set inflow and outflow to 500, and watch it solve. Type a conflicting reading to get No solution, then clear it.
