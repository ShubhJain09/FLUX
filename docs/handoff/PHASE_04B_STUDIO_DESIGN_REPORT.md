# Phase 04B — Approved Studio design integration

Date: 2026-12-04. Visual authority: `docs/design/studio-v2-approved/` (unchanged). Functional authority: the FLUX engine (`src/core`, unchanged) and the real Bengaluru renderer. Follows `PHASE_04_STUDIO_REPORT.md`.

## What changed
- **Workspace (handoff §3–4).**
  - Full-bleed canvas with the top, bottom and vignette scrims.
  - `StudioBar`: brand, STUDIO, centred Model / Solve / Discover / Blackout tabs (keys 1–4), Layers popover (5 switches), a 3D | Plan | Schematic toggle, a scenario select, a File menu (Reset, Export JSON, Import) and "Verify by substitution".
  - `PlaceTitle`.
  - `ObservabilityLedger` (bottom-left). It also carries the PS-08 classification heading: Exactly one / Multiple / No solution / Physically infeasible.
  - Floating `ContextPanel` (right): a mode brief, or the road / junction inspector.
  - `CameraControls`: compass, zoom, rotate, reset.
- **World labels (§6.4).** DOM road chips, elevated sensor flags, Discover candidate tags, IN/OUT boundary tags, real district names, and the selected-road flag with leader line and orthogonal connector to the panel. Placement is a greedy collision pass against the bar, title, ledger and panel, in the §6.4 priority order.
- **Map (§6.1–6.3).**
  - Palette repainted. Road surfaces are sized by class, with curbs and centre lines.
  - Buildings are lit, map-anchored extrusions (default 9 m), dimmed when a focus set is active.
  - Status ribbons follow the §2 pattern table (solid / long dash / animated short dash / thin unsolved / coral lost).
  - Direction chevrons, sensor posts with pulse, and traffic dots on determined roads only.
  - Selected-road surface grid, localized road-aligned analytical grid with corner brackets, and an amber focus grid for ledger filters and Discover.
  - Camera: 58° / −19.5°, a Plan view, panel-aware padding, and easing per the handoff (jumps under reduced motion).
- **Depth ordering.**
  - Ground-level analytic layers are inserted below the building layer, so buildings now occlude the streets behind them.
  - A faint "x-ray" copy (alpha 0.18, 0.55 when selected or hovered) keeps hidden stretches traceable.
  - Depth-tested ribbons were rejected because deck.gl's depth range only roughly matches MapLibre's, which fragmented them.
- **One status vocabulary.** `state/look.ts` maps engine results to measured / calculated / forced / unresolved / conflict / infeasible / not-solved. The map, labels, ledger, panel and schematic all read it, so they cannot disagree.
- **Engine-derived additions.**
  - `relationFor` ("What is known", e.g. `QS2 = SR3 + 600`) comes from RREF rows or invariant sums.
  - `discoverPlan` gives structurally grouped candidates plus a greedy "N readings resolve all"; placeholders are never shown.
  - Blackout "lost" roads are those determined with every sensor on but not now.
- **Production gaps closed.**
  - Road renaming.
  - Localized grid.
  - Label collision handling.
  - JSON export download and reimport, plus rejection of bad files: e2e-tested. Revoking the download URL is now deferred.
  - Tile-outage fallback: e2e-tested.
  - The MapLibre / deck.gl workaround is isolated in `map/deckMaplibreCompat.ts`.
  - luma.gl deduplicated: a 9.4.0 pin had loaded two copies and crashed the map.
  - Map crashes are contained by an error boundary that falls back to the schematic.
- **Homepage → Studio delay (investigated, not masked).**
  - Measured on the production build:
    - With a GPU, Studio is interactive in about 0.85 s.
    - With software-rasterised WebGL (SwiftShader in headless Chromium; also VMs and GPU-blocklisted machines), map and deck.gl initialisation is one 4.2 s main-thread task, then about 590 ms per frame.
    - With WebGL off, Studio is ready in 0.82 s.
  - Fix: `renderCapability.ts` detects software renderers and opens the schematic with an explanation; `?map=force` overrides.
  - The test timeout workaround was removed. The full e2e suite fell from 1.4 min to 28 s.

## Harbourside (additional scenario)
- Added as **fictional, schematic-only**:
  - Its streets and place are invented, so it has no map geometry and is never drawn over Bengaluru.
  - 3D and Plan are disabled while it is loaded.
  - Its readings are the prototype's 4 synthetic sensors. Ground truth is not copied.
- Our engine independently reproduces handoff §9 (`tests/unit/studio-harbourside.test.ts`):
  - 15 / 22 determined (4 measured, 11 calculated).
  - Unresolved: HB, KS3, MA2, MS1, MS2, QS2, SR3.
  - System rank 20, nullity 2.
  - `QS2 = SR3 + 600`.
  - Sensor influence: FA2 → RB2, FA1, FA2, KS2, QS1; FA3 → 9; SR2 → 4; KS1 → 7.
  - Discover groups {HB, MA2, MS2}, {MS1, QS2, SR3}, {KS3}; two readings resolve all 22.
- **Not reproduced on purpose:** the prototype's feasible ranges (QS2 600–1,000, HB 600–1,250) and its range bar. The engine does not compute x ≥ 0 intervals (DECISIONS D3.1: no LP solver yet), so Studio never shows them.

## Verification (production build)
- `npm run typecheck`, `npm run lint`: clean.
- `npm test`: 133 / 133 (new: Harbourside acceptance, relation choice; Phase 04 tests kept).
- `npm run build`: OK.
- `npx playwright test`: **123 passed, 0 failed, 33 skipped** (pre-existing per-project skips). There are 15 Studio tests, each run on 4 projects:
  - landing → Studio navigation;
  - the 4 PS-08 scenarios with verification verdicts;
  - no values on unresolved roads;
  - a user-built network in Model mode, with values appearing in Solve;
  - contradiction and infeasible verdicts;
  - sensor blackout;
  - JSON export, reimport and bad-file rejection;
  - Harbourside acceptance;
  - mode keys;
  - software-WebGL fallback, map-tile outage fallback and no-WebGL fallback.
- GPU screenshots (Metal, 1440×900): no console errors. The only warning is the hosted style's missing "wood-pattern" sprite.

## Screenshots — `docs/handoff/phase-04b-screenshots/`
| Approved prototype | Production |
|---|---|
| `approved-prototype-solve.png` | `studio-solve-multiple-selected.png`, `studio-solve-unique.png`, `studio-infeasible-selected.png` |
| `approved-prototype-model.png` | `studio-model.png` |
| `approved-prototype-blackout.png` | `studio-blackout-multiple.png` |
| — | `studio-discover-multiple.png`, `studio-plan.png`, `studio-harbourside-schematic.png`, `studio-1280.png`, `studio-mobile-390.png` |

## Remaining visual discrepancies (intentional or deferred)
- **Not reproduced:**
  - **Range bar** (unsupported mathematics).
  - **Companion · 3D anchor** (character rig not approved).
  - **Terrain, contours, relief stipple, floor bands and lit windows** (optional in the handoff; would need a DEM source).
- **Real geography differs from the procedural city:**
  - Six long corridors instead of a dense grid of short blocks.
  - Traffic dots are sparser per kilometre, using the handoff formula.
  - Ribbons are about 5 px wide at district zoom.
- **Ledger:** taller than the prototype's, because it carries the PS-08 classification heading and a one-line explanation.
- **Sensor flags:** read `S-n1` / `S-c1` (derived from road ids) rather than the prototype's `S-04` numbering. Harbourside keeps `S-01`…`S-04`.
- **Narrow layouts:** below 900 px Studio stacks in normal flow. The approved design has no mobile layout yet.
- **Junction proof chips:** for inferred roads they show the endpoint junctions. The engine has no per-equation provenance output.

## Remaining limitations
- No junction dragging on the map (the schematic supports it).
- Plan view keeps the current zoom.
- An imported document is not re-framed automatically.
- Chips are pointer-only, as in the prototype; keyboard users go through the ledger and panel rows.
- Not verified: touch gestures, screen-reader announcements, forced-colours mode.
- Bundle: MapCanvas is 559 KB gzip plus a 557 KB worker. Both are lazy and loaded only for the map view.

## Deployment readiness (not deployed; requires approval)
- Static build: `npm ci && npm run build` produces `dist/` (no environment variables, no keys).
- SPA routes: `public/_redirects` (Netlify) and `vercel.json` rewrite `/studio` and `/design-tokens` to `index.html`. Any other host needs the same rewrite.
- **Media:** the licensed hero footage (`public/media/hero/*`, 51 MB) is git-ignored, but `scenes.json` is tracked. **Deploy the locally built `dist/`** (e.g. `netlify deploy --dir dist`, or `vercel deploy --prebuilt` after `vercel build`). A deploy built from a git clone would reference missing videos.
- Licences and attribution:
  - Map attribution stays visible, bottom-right above the camera controls.
  - Notices for MapLibre (BSD-3-Clause), deck.gl / luma.gl (MIT), fonts (OFL) and React (MIT) are in `public/licenses/`.
  - OSM provenance is in `fixtures/geo/bengaluru-cbd.json` and `src/assets/studio/PROVENANCE.md`.
- Secrets: none in `src`, `public` or `dist` (scanned). `.mcp.json` only references an environment variable.
- Fallback: the schematic works offline, without WebGL, and with software WebGL; every calculation is identical.
- Network: the 3D map needs `tiles.openfreemap.org`.
