# Phase 04C — Studio closeout

Date: 2026-12-04. Focused refinement of the approved Studio (no redesign). The engine (`src/core`) and the homepage are unchanged. Not pushed or deployed.

## Corrections
1. **Model-mode ledger is now consistent.** Model shows inputs only.
   - The ledger reads "Not solved yet" with a dash count and the measured row only.
   - Its footer shows roads, readings and unknowns.
   - It no longer shows a classification, rank or feasibility next to the NOT SOLVED tag.
2. **Physically infeasible breakdown.**
   - The determined count stays the engine's algebraic coverage (6/6, coral, per DECISIONS D3.1).
   - The ledger adds "4 of 6 physically valid · 2 break x ≥ 0" and a coral legend row, "Infeasible — determined, breaks x ≥ 0 — 2". The rows now sum to 6: 2 measured, 2 calculated, 2 infeasible.
   - For inconsistent systems the same row reads "Conflicting — readings contradict".
3. **The two ranks are labelled.**
   - Ledger: "unknowns rank 4/4" (rank(A) of the reduced system over the unknown roads) and "full system 6/6" (junction equations stacked with the active readings, over all roads), each with an explanatory tooltip.
   - The Solve brief and the verification details spell out both.

## Environment (map)
- **Buildings.**
  - Real OSM footprints via OpenFreeMap / OpenMapTiles `render_height`, with a graphite height ramp (#16161A → #2C2C33).
  - Vertical gradient and a stronger north-west map-anchored light.
  - A 0.7 m lighter roof-cap slab gives crisp roof rims, plus a faint footprint outline.
- **Building-height provenance.**
  - Heights come from OSM height / levels tags where present; otherwise OpenMapTiles defaults, or 9 m when there is no height at all.
  - The attribution line states: "Heights: OSM tags where present, else estimated · illustrative massing".
  - No building details are presented as verified.
- **Clutter and contrast.**
  - Street names only for trunk, primary and secondary roads from z15, muted and widely spaced.
  - Asphalt and land are separated more clearly; attribution stays visible.
- **Analytic roads.**
  - A dark shadow band under every ribbon, and a bright centre line on solid ribbons.
  - The selected or hovered road shows strongly through buildings (0.85 x-ray plus hairline); ordinary x-ray copies are fainter.
- **Traffic particles.**
  - Comet trails with a bright head make direction legible.
  - Count and speed still come only from the handoff formula on engine values.
  - Determined positive roads only; off in Model mode, under reduced motion and in the low tier. Labelled illustrative.
- **Adaptive quality** (`map/quality.ts`, `data-quality` on the map root, `?quality=high|balanced|low` override).
  - The starting tier comes from hardware hints. After the first idle, the map samples frames for 3 s and steps down one tier if p90 exceeds 28 ms.
  - **high:** roof caps, outlines, full particles, pulse, antialiasing.
  - **balanced:** roof caps, 60% particles, no outlines.
  - **low:** plain extrusions, no particles or pulse.
  - **fallback:** schematic. It is used automatically with software WebGL, no WebGL, or a tile outage.
- **Camera.** Switching 3D ↔ Plan now re-fits the network. Mobile uses no panel padding.
- **Not done** (avoided game-like results or new rendering stacks):
  - The facade window-band pattern was skipped: MapLibre's extrusion pattern would also tile across roofs.
  - No Three.js custom layer.
  - Many Bengaluru blocks lack height tags, so much of the massing is uniformly low. This is honest data, not a rendering bug.
  - Roof caps are lighter than walls, against handoff §2 ("roofs one step darker"). This was chosen for the requested edge highlights and is easy to reverse in `mapStyle.ts`.

## Performance (production preview, 1440×900, Metal GPU, 5 s animated sample; `scripts/measure-studio-perf.mjs`)
| Build | fps | p95 frame | Long tasks |
|---|---|---|---|
| Before 04C | 60 | 17 ms | 1, max 59 ms |
| After, high (default here) | 60 | 17 ms | 1, max 53–65 ms |
| After, balanced | 60 | 17 ms | 1, max 63–66 ms |
| After, low | 60 | 17 ms | 1–2, max 50–52 ms |

The automatic step-down has not been observed on real slow hardware; this GPU never crossed the threshold. Software WebGL goes straight to the schematic.

## Verification (production build)
- `npm run typecheck`, `npm run lint`: clean.
- `npm test`: 133 / 133.
- `npm run build`: OK.
- `npx playwright test`: **127 passed, 0 failed, 33 skipped** (pre-existing per-project skips).
  - The new regression test covers the Model-mode state, the physically-valid breakdown and both rank labels.
  - The user-built-network test now classifies in Solve after each edit made in Model.
  - All four classification flows (unique, multiple, inconsistent, infeasible) pass with their verification verdicts, together with blackout, Discover, JSON export / reimport and every map fallback.
- GPU screenshots: no console or page errors.

## Screenshots — `docs/handoff/phase-04c-screenshots/`
1. Unique, Solve
2. Unique, verification
3. Multiple, s1 selected
4. No solution, verification (contradiction evidence)
5. Infeasible, s1 selected
6. Model mode
7. Discover
8. Plan view
9. Harbourside schematic
10. Mobile 390

## Remaining limitations
- No map junction dragging.
- The mobile network fits rather small.
- The compact attribution starts expanded on narrow screens.
- Range bars and the companion anchor are deliberately absent.
- Not verified: touch, screen readers, forced colours.

Deployment instructions are unchanged (`PHASE_04B_STUDIO_DESIGN_REPORT.md` and the README): publish the locally built `dist/`. It needs the SPA rewrite for `/studio`, which is provided for Netlify and Vercel.
