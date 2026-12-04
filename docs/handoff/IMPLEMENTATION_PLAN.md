# FLUX — implementation plan (foundation, engine, Studio, landing)

This plan targets **React + TypeScript (strict) + Vite + Motion + Zustand**. React Three Fiber and Drei arrive in the later mascot phase. The approved prototype is the visual source of truth. The general-purpose FLUX engine (docs/MATHEMATICS.md) is the computational source of truth.

Nothing in this plan has been implemented yet. The approved decisions are recorded in `DECISIONS.md`. Studio follows docs/PRD.md P0 and docs/ARCHITECTURE.md: `features/studio/`, `features/network/`, `features/mathematics/`, `features/sensors/` alongside `features/landing/`, all sharing `core/`, `store/` and the `network-svg/` primitives.

## 1. Architecture

```
core/            pure TS — network, algebra, solver, observability   (no React/DOM/Motion/three)
   ▲
features/landing/model/   pure TS — demo scenarios + view-model builders (engine result → display props, copy)
   ▲
features/landing/**       React components (DOM, CSS, Motion); per-frame work via refs / MotionValues
   ▲
app/             routes, shell, providers
```

Rules (from AGENTS.md and docs/ARCHITECTURE.md):
- `core` never imports anything above it.
- **No traffic number is typed into a component.** Every flow, count, rank, relation and status comes from `solveNetwork()` over a fixture network, then passes through a pure view-model builder.
- Results are always derived and never stored, so they cannot go stale. Inputs live in state; results are `useMemo(() => solveNetwork(network), [network])`.
- Algebraic status and physical feasibility are separate fields.
- Every demonstration is labelled synthetic.
- The prototype runtime (`support.js`, `x-dc`, `sc-if`, `sc-for`, `style-hover`, CDN React and Babel) is **not** used or vendored. Templates become JSX. `style-hover` and `style-focus` become CSS `:hover` and `:focus-visible` rules.
- SVG `<text>` is rendered normally in React. The prototype's ref-written text was a workaround for its own runtime.

## 2. Repository structure

This follows the layout already planned in docs/ARCHITECTURE.md. Create files only when needed.

```text
src/
  app/
    main.tsx  App.tsx  routes.tsx           # '/' landing; '/studio' placeholder route (next phase)
  core/
    network/   types.ts validate.ts incidence.ts
    algebra/   rref.ts nullspace.ts            # partial pivoting, scale-aware tolerance, row-op log
    solver/    solve.ts equations.ts feasibility.ts
    observability/ coverage.ts relations.ts recommend.ts resilience.ts
    index.ts                                   # public API only
  data/
    threeCorridors.ts                          # loads canonical demo network (+ layout, labels)
  features/landing/
    model/                                     # pure, unit-tested
      scenarios.ts        # experiment/lens/movement inputs → TrafficNetwork
      roadStyles.ts       # ROAD_STATUS_STYLE (DESIGN_SYSTEM §2.2)
      experimentVM.ts movementVM.ts lensVM.ts matrixVM.ts blindSpotsVM.ts companionHints.ts
      geometry.ts         # road paths, control points, label/midpoint anchors, toStage()
    layout/   SiteNav.tsx MobileMenu.tsx SiteFooter.tsx SectionHeader.tsx Container.tsx
    brand/    FluxSymbol.tsx FluxWordmark.tsx BrandLockup.tsx      # from flux-brand.js geometry
    hero/     Hero.tsx HeroMedia.tsx HeroScrim.tsx MascotStage.tsx HeroContent.tsx HeroControls.tsx heroScenes.ts useSceneClock.ts
    scroll-story/ ScrollStory.tsx StageButton.tsx useScrollStage.ts useActiveSection.ts
    blind-spots/  BlindSpots.tsx BlindSpotsDiagram.tsx
    movement/     HowItWorks.tsx ModelStage3D.tsx StageScene.tsx StageToolbar.tsx useStageDrag.ts
    experiment/   BlindCityExperiment.tsx StepTracker.tsx CorridorDiagram.tsx SensorButton.tsx ReadingForm.tsx VisibilityPanel.tsx SuggestionPanel.tsx MathEvidence.tsx experimentReducer.ts useGuidedReplay.ts
    lens/         FluxLens.tsx LensSurface.tsx LensReveal.tsx LensRing.tsx LensControls.tsx useLensLoop.ts lensHit.ts
    foundations/  Foundations.tsx Principles.tsx IncidenceMatrix.tsx
    studio-cta/   StudioCTA.tsx StudioPreview.tsx
    companion/    CompanionDock.tsx
    network-svg/  RoadPath.tsx FlowDots.tsx JunctionNode.tsx SensorGlyph.tsx   # shared SVG primitives
    LandingPage.tsx
  store/
    landingStore.ts                            # Zustand: cross-section UI state only (§3)
  hooks/   useReducedMotionPreference.ts useInView.ts useMediaQuery.ts
  styles/  tokens.css global.css fonts.css    # tokens = DESIGN_SYSTEM §2/§4 as CSS custom properties
  assets/brand/ (production copies, optimised) assets/mascot/placeholder/
tests/e2e/  landing.spec.ts experiment.spec.ts lens.spec.ts a11y.spec.ts visual.spec.ts
```

**Styling: CSS Modules + CSS custom properties.**
- The design is bespoke, and every value is exact and already expressed in CSS (`clamp()`, gradients, 3D transforms).
- Tailwind or shadcn primitives would add a translation layer with no benefit to this page. This is a recommendation for the landing page only; Studio may decide differently.
- Dynamic per-state values (camera transform, stroke colour) are passed as inline style or CSS variables.

## 3. State management

| Kind | Where | Examples |
|---|---|---|
| Domain inputs, per feature | `useReducer` with a pure reducer | Experiment: `{north, central, southPlaced, southReading: number \| null, editing, draft, draftError}` |
| Derived results | `useMemo` of `solveNetwork(scenario(inputs))` | Ranks, statuses, values, relations |
| Cross-section UI | **Zustand** `landingStore` (justified: three distant components read these) | `activeSection`; `experimentPhase` (published by the Experiment, read by the Companion); `lensMode`; `companionDismissed`; `demoRequest` counter (Hero "Watch Demo" → Experiment replay) |
| Local view state | `useState` | Lens size; selected road (Movement); menu open; disclosure open |
| High-frequency | refs / `MotionValue`s, **never** React state | Stage-text opacity, scene progress, lens position and parallax, drag deltas during a gesture |

Selectors are fine-grained (`useLandingStore(s => s.activeSection)`), so a section change re-renders only the nav dot and the Companion.

## 4. Mathematical engine integration

### 4.1 Engine API (implements docs/MATHEMATICS.md; contracts from docs/ARCHITECTURE.md)
```ts
// core/index.ts
export function validateNetwork(n: TrafficNetwork): ValidationIssue[];        // non-finite, negative measurement/boundary, missing endpoint, self-loop, duplicate id
export function buildEquations(n: TrafficNetwork): EquationSystem;            // B, d, stable row(junction)/column(road) maps, A = B_U, b = d − B_K x_K
export function solveNetwork(n: TrafficNetwork, opts?: { tolerance?: number }): SolveResult;
export function coverage(r: SolveResult): { determined: number; total: number } | null; // null for empty/inconsistent/invalid
export function invariantRelations(r: SolveResult, opts?: { maxTerms?: number }): Relation[]; // Σ x_i constant over the null space
export function recommendMeasurements(n: TrafficNetwork, r: SolveResult): RoadId[];          // free-variable roads, verified by rank gain

interface SolveResult {
  valid: boolean; issues: ValidationIssue[];
  algebraicStatus: 'unique' | 'infinite' | 'inconsistent' | null;   // null when invalid
  rank: number; augmentedRank: number; unknownCount: number; nullity: number | null;
  systemRank: number; redundantMeasurementCount: number;             // landing "rank N of 6" = systemRank
  roads: Record<RoadId, { status: 'measured' | 'inferred' | 'unresolved'; value: number | null }>; // algebraic only
  invariantSums: { roadIds: RoadId[]; sum: number }[];
  residuals: Record<JunctionId, number>; tolerance: number;
  feasibility: {                                                      // physical, independent of algebra
    status: 'feasible' | 'violated' | 'not-established' | 'not-applicable';
    violations: ({ roadId: RoadId; kind: 'negative' | 'over-capacity'; value: number } | { roadIds: RoadId[]; kind: 'negative-sum'; sum: number })[];
    forcedByNonNegativity: Record<RoadId, number>;                    // algebraically unresolved, fixed by x ≥ 0
  };
  equations: DisplayEquation[]; steps: RowOperation[];
}
```
The handling of every case is fixed by **DECISIONS.md §D3.1**. It covers unique, underdetermined, forced by non-negativity, negative remainder, inconsistent, negative inferred, capacity violation, invalid input and tolerance. The field names above match the expected objects in `fixtures/landing-page.json` and `fixtures/engine-edge-cases.json`. The UI validator is a second layer; the engine's `validateNetwork` is the first.

`invariantRelations` algorithm (small networks):
1. Take the null-space basis `N` restricted to the unresolved roads.
2. Search subsets of up to `maxTerms` (default 3) of the unresolved roads whose indicator vector `w` satisfies `wᵀN ≈ 0`.
3. The constant is `wᵀp`, where `p` is the particular solution.
4. Return minimal subsets in deterministic order.

The landing adapter maps roads to corridors and removes duplicates, giving "central + south = 640".

### 4.2 Canonical demo network — RESOLVED (DECISIONS D2)
`fixtures/landing-page.json` adopts the prototype IDs. It contains nine three-corridor cases (baseline, blackout, restore, redundant, inconsistent, negative, negative plus over-capacity, capacity, both offline) and the Blind Spots network, each with an explicit entity map. The original fixture is unchanged. For context, here is the collision the map prevents:

| Corridor | Fixture roads | Prototype roads | Fixture midpoint junction | Prototype midpoint junction |
|---|---|---|---|---|
| North (260, sensor) | SA, AT | n1, n2 | A | N |
| Central (340, sensor) | SB, BT | c1, c2 | B | C |
| South (300) | SC, CT | s1, s2 | **C** | **S** |
| Ends | — | — | S (source), T (sink) | A (west), B (east) |

Layout (coordinates, Bézier paths, label anchors and sensor anchors from `ROADS`, `NODES`, `SENS`, `CTRL`) lives in `features/landing/model/geometry.ts`, separate from the network. Capacities come from the fixture (north 400, central 500, south 600). They are not displayed on the landing page.

### 4.3 Scenarios: how each visual becomes engine-driven
| Visual | Scenario passed to `solveNetwork` | Hard-coded today (remove) |
|---|---|---|
| Experiment | Base network, `measuredFlow` for n1 = 260 if north is on, c1 = 340 if central is on, s1 = the user's synthetic reading if supplied. Truth values stay in the fixture and are never visible to the solver until supplied | specialised `solve()` |
| Movement 01 Model | Network with all measurements null; shows equations only, no values | equation strings |
| Movement 02/03 Solve/Inspect | n1 and c1 measured | `solved={260,340,300}`, stage strings, inspect copy |
| Movement 04 Discover | n1 measured only; `recommendMeasurements` picks the slot | "640", "measure s1 or s2" |
| Lens | "All sensors online" = n1 and c1 measured; "Central offline" = n1 only. Junction throughput = Σ incoming determined flows, or "unknown" if any incoming road is unresolved | `lensCount`, junction throughputs, "Shares 640" |
| Matrix | `buildEquations(baseNetwork)` incidence `B` and `d` | `ROWS` literal |
| Blind Spots | **RESOLVED (D3):** the engine runs on the `landing-blind-spots` network (same layout, directed, known boundary flows). Its result: 4 measured, 4 derivable (r03, r08, r09, r10), 9 undetermined. This corrects the prototype's labels on r05, r07, r08 and r12. Stage 01/02 captions ("4 of 17 roads measured", "12 junctions · in = out") are derived from the network | hand-assigned `m/i/u` edges (AUDIT D-M5, D-M9) |

### 4.4 Copy produced from results
View-model builders produce every sentence that contains a number from the `SolveResult`.
- **Feasible and underdetermined states:** use the prototype's exact wording (`FLUX Landing.dc.html` lines 1069–1110 and 1158–1165).
- **Exceptional states:** use the approved table in **DECISIONS.md §D3.2** (inconsistent, negative inferred, negative remainder, over capacity, forced by non-negativity, invalid, offline evidence row).
- **Inspect stage:** a measured road says "Measured by a sensor", never "900 − others" (AUDIT D-M6).

Note: on this network, a state forced by non-negativity is only reachable together with a south over-capacity reading (s1 = 900 > 600). On the landing page it therefore shows as a capacity violation. The forced-zero copy matters mostly for Studio.

## 5. Component mapping (prototype → production)
| Prototype (`data-component` / `data-layer`, source lines) | Production component | State source |
|---|---|---|
| `SiteNav` + mobile menu (41–68) | `layout/SiteNav`, `layout/MobileMenu` | `activeSection` (store), `scrolled` (scroll hook), `menuOpen` (local) |
| `BrandLockup` (43–46, 665–668) | `brand/BrandLockup size="nav" \| "footer"` | props |
| `Hero` (72–154) | `hero/Hero` composing the five layers | — |
| `HeroMedia` (74–84) | `hero/HeroMedia` | `heroScenes.ts`, `useSceneClock` |
| `HeroScrim` (86) | `hero/HeroScrim` | static |
| `MascotStage` (88–100) | `hero/MascotStage` (placeholder still now) | `useMediaQuery` |
| `HeroContent` (102–118) | `hero/HeroContent` | "Watch Demo" → `store.requestDemo()` and scroll to `#discover` |
| `HeroControls` (120–146) | `hero/HeroControls` | `useSceneClock` (progress through refs) |
| Annotation overlays (148–153, 181–183, 653–655) | **not ported** | — |
| `BlindSpots` + `ScrollStory` (157–211) | `blind-spots/BlindSpots` using `scroll-story/ScrollStory` | `useScrollStage` |
| `HowItWorks` + `ModelStage3D` (214–327) | `movement/HowItWorks`, `ModelStage3D`, `StageScene`, `StageToolbar` | `useScrollStage`, `selectedRoad`, `useStageDrag`, `movementVM` |
| `BlindCityExperiment` (330–475) | `experiment/*` | `experimentReducer`, `useGuidedReplay`, `experimentVM`, publishes `experimentPhase` |
| `FluxLens` (478–563) | `lens/*` | `lensMode` (store), `lensSize` (local), `useLensLoop` (refs), `lensVM` |
| `Foundations` + `IncidenceMatrix` (566–629) | `foundations/*` | `matrixVM` from `buildEquations`; hover/focus local |
| `StudioCTA` + `StudioPreview` (632–658) | `studio-cta/*` | "Open Studio" → `/studio` route (prototype showed a note) |
| `SiteFooter` (661–696) | `layout/SiteFooter` | static |
| `CompanionDock` (698–709) | `companion/CompanionDock` | store: section, phase, lensMode, dismissed; `companionHints()` |

### 5.1 Hooks carrying proven logic
- **`useScrollStage`**: the focus-line algorithm and opacity formula (MOTION_SPEC §3).
- **`useActiveSection`**: the section tracking rule.
- **`useSceneClock`**: the 7s clock, or the video clock.
- **`useStageDrag`**: the 5px threshold, factors 0.3 and 0.18, clamps, rAF throttle and click suppression.
- **`useLensLoop`**: easing, idle Lissajous, writes through refs, lock-change-only state updates, and IntersectionObserver gating.
- **`useGuidedReplay`**: the 0, 1.8, 4.2, 6.0 and 7.0s timeline, cancelled on any manual action.

### 5.2 Reusable visualisation architecture
- One `geometry.ts` (paths and anchors) and one `ROAD_STATUS_STYLE` map feed all four network visuals:
  - CorridorDiagram (2D SVG)
  - LensReveal (2D SVG, scaled by `toStage`)
  - StageScene (CSS-3D SVG and DOM pillars)
  - Blind Spots
- `network-svg/` primitives:
  - `RoadPath`: bed, status stroke, `FlowDots` with duration from the flow value.
  - `JunctionNode`.
  - `SensorGlyph`: online, offline, suggested, waiting and synthetic.
- Every primitive takes `{ status, value }` from the view model, never raw numbers chosen by hand.
- **Studio** reuses `core`, `geometry` conventions, `ROAD_STATUS_STYLE` and these primitives. That is the reason they sit outside `landing/`.

### 5.3 Fixes folded into the port (look unchanged)
Every AUDIT defect is fixed in the phase that touches its component. Each one has an acceptance criterion in §8.2.

### 5.4 Companion hint copy
Reuse the prototype's `hints` table (lines 1158–1165) verbatim. It is keyed by section, and by experiment phase or lens mode.

## 6. Rendering decisions
- **Movement stage: port the CSS-3D version first.**
  - It is approved and verified, and it is accessible as DOM.
  - It is the mandatory no-WebGL fallback, and it is consistent with docs/ARCHITECTURE.md ("CSS 3D + Motion … do not build a second WebGL renderer for UI").
  - The R3F version described in the export's `HANDOFF.md` is a **post-hackathon enhancement** behind a capability check, and must match the five camera states.
  - **Contradiction to resolve:** `HANDOFF.md` proposes R3F for this stage, while ARCHITECTURE discourages UI WebGL. Recommendation: CSS 3D now, revisit later.
- **Lens**: SVG only. `HANDOFF.md` suggests an optional R3F stencil; it is not recommended (cost without information gain).
- **Mascot**: one lazy R3F canvas later (MEDIA_INTEGRATION §4.4).
- **Versions**: R3F v9 requires React 19, and its peer range is `react >=19 <19.4` (verified via Context7 against the R3F docs). Pin a React 19 minor inside that range at scaffold time, even though R3F is installed later.

## 7. Phase-wise implementation (approved priority, DECISIONS D8; each phase ends green)
| # | Phase | Output | Gate |
|---|---|---|---|
| 1 | **Foundation and design system** | Vite React TS strict, ESLint, Vitest, Playwright, lockfile, `.env.example`. `tokens.css`, self-hosted fonts, brand components (provenance kept), favicon. Shared primitives: buttons, frame, rail, kicker, `network-svg/`, `ROAD_STATUS_STYLE` | `lint`, `typecheck`, `test`, `build` pass; lockup and type scale match the baselines |
| 2 | **Mathematical engine and tests** | `core/*` per §4.1 | Every case in `reference-networks.json`, `landing-page.json` and `engine-edge-cases.json` passes, plus seeded oracle tests (§10) |
| 3 | **Functional FLUX Studio** (PRD P0) | `/studio`: 2D directed network editor, generated equations and matrix, solve and classification, per-road observability, recommendations, evidence inspector, sensor blackout, reset demo. One state model with selection kept across views. Visual direction from the design system plus docs/DESIGN.md | F-S1 to F-S9 (§8.1); owner review of the first Studio screenshot |
| 4 | **Landing migration and engine integration** | Shell (nav, hero layers, headers, CTA, footer). ScrollStory + Blind Spots (engine statuses). **Blind City Experiment**. Movement CSS-3D stage. Lens. Matrix. Companion. StudioPreview shows a real Studio capture | F-E*, F-M*, F-L*, F-F1, F-C1, F-N1, F-B1; visual check against the baselines |
| 5 | **Responsive and accessibility verification** | Fixes are built in during phases 3–4. This phase sweeps all §8.2 criteria at 1440, 1280 and 390, with reduced motion, forced colours and keyboard | Every §8.2 criterion passes, with evidence |
| 6 | **Footage and mascot** (when assets exist) | `heroScenes.ts` media, lazy R3F mascot, fallbacks (MEDIA_INTEGRATION) | Media criteria in MEDIA_INTEGRATION; performance budget holds |
| 7 | **Final testing, optimisation, deployment, presentation** | Full e2e and visual suite, Lighthouse, README, demo script. Deploy **only with explicit approval** | All criteria reported with actual command output |

Notes:
- Phases 1 and 2 may overlap: tokens and the engine are independent.
- The engine gates both Studio and the landing page, so no UI may hard-code results while the engine is unfinished.
- If time runs short, cut from the bottom of phase 4 (Companion, then Lens polish) and phase 6. **Never cut the engine, Studio P0 or the Blind City Experiment.** Remaining time is unconfirmed (DECISIONS D9).

## 8. Acceptance criteria

### 8.1 Functional
**Engine and integrity**
- **F-0**: No traffic value, count, rank, relation or junction total literal appears in UI code. A test scans `features/**/*.{ts,tsx}` (excluding `data/` and fixtures) for flow literals such as `260|340|640|900` used as values.
- **F-0b**: Every demo surface says "Synthetic" where the prototype does (experiment rail, reading help, footer) and on Studio's demo dataset.
- **F-0c**: Results are derived from inputs on every change. No stale result survives an input edit (revision test).

**Studio (PRD P0)**
- **F-S1**: Add, edit and delete junctions and roads. Boundary flows and capacities are non-negative. Measured flow is known or null. Missing endpoints, non-finite values and self-loops are blocked. "Reset demo" works.
- **F-S2**: Equations and the coefficient matrix are generated from every junction, with stable road-to-column mapping and known terms shown.
- **F-S3**: The system is classified as unique, infinite or inconsistent. No-unknown, redundant, disconnected and empty networks are handled. Residual and tolerance are shown.
- **F-S4**: Per-road determinacy comes from the null space. Unresolved roads never show point values. Invariant sums are shown.
- **F-S5**: Recommendations come from free variables, rank gain is demonstrated, and a value must be entered before it resolves anything.
- **F-S6**: Selecting a road highlights its equations, variable and relevant elimination steps. Selection persists across views.
- **F-S7**: Sensor blackout toggles measurements without deleting roads. Restoring uses only stored or user-entered readings. Coverage is recomputed.
- **F-S8**: Feasibility is shown separately from determinacy (DECISIONS D3.1), including negative, over-capacity and forced-by-non-negativity states.
- **F-S9**: Keyboard operation, accessible labels, reduced motion, no placeholder controls, and a 2D view that is always available.

**Blind City Experiment** (values from `landing-page.json`)
- **F-E1**: Baseline shows **6 of 6**, "The whole network is visible.", rank 6.
- **F-E2**: Central off shows **2 of 6**, the caption "central + south = 640 veh/h together · split unknown", rank 5, and no dots on unresolved roads.
- **F-E3**: Placing a sensor without a reading changes nothing in the results ("A sensor only helps once it reports…").
- **F-E4**: South = 300 shows **6 of 6**, "Visibility restored.", and central inferred as 340. The south value is labelled synthetic.
- **F-E5**: 260 / 340 / 300 gives a unique system with one redundant measurement: "Fully visible, with a reading to spare."
- **F-E6**: s = 200 with all sensors on is inconsistent with residual 100. No inferred values ("?" on n2, c2, s2). The count shows 0 in coral. Tolerance is shown in the evidence panel.
- **F-E7**: Central off with s = 700 is unique and violated. Central shows **−60** in coral with the negative-flow copy. The evidence panel also lists s1 over capacity (700 > 600). North stays "Measured".
- **F-E7b**: Central off with s = 100 shows the over-capacity copy for central (540 > 500).
- **F-E8**: `''`, `-5`, `12.5`, `901` and `1e2` are rejected with "Enter a whole number from 0 to 900." (digits-only check). NaN and Infinity never reach the engine, and the engine rejects them independently.
- **F-E9**: Guided replay at 1.8, 4.2 and 6.0s; any manual action cancels it. "Watch Demo" scrolls, then replays.
- **F-E10**: The step tracker derives "See again" from the result. It is not "now" while the state is inconsistent or violated.

**Movement, Lens, Blind Spots, other**
- **F-M1** to **F-M4**: Camera and content follow MOTION_SPEC §4.2. Drag, ↺, ↻, Reset and the picker work with mouse, touch (horizontal) and keyboard. The Inspect card and stage lines come from the engine; a measured road reads "Measured by a sensor". The Discover slot comes from `recommendMeasurements`.
- **F-L1** to **F-L4**: Readouts and junction totals come from the engine. The toggle shows 6 ↔ 2 roads. "Look at", S/M/L, arrows and touch work. Idle drift stops on interaction and is absent under reduced motion.
- **F-B1**: Blind Spots statuses come from the engine on `landing-blind-spots`: derivable r03, r08, r09, r10; undetermined the other 9 unmeasured roads.
- **F-F1**: Matrix cells and `b` come from `buildEquations`. Hover and focus highlighting work.
- **F-C1**: Companion hints follow section and phase.
- **F-N1**: Nav, anchors and skip link work. "Open Studio" (nav, hero, CTA) → `/studio`.

### 8.2 Defect criteria (every AUDIT finding; never reproduce)
| ID | Criterion (verified at 1440×900, 1280×800, 390×844 unless stated) |
|---|---|
| D-R1 | Below 900 px, both scroll-story visuals stay pinned under the nav for every stage. A Playwright test asserts the sticky element's top is 64 ± 1 px at each stage |
| D-R2 | The Companion dock's rectangle never intersects any focusable element (automated test across all sections). It yields or collapses instead |
| D-R3 | While stage 4 of Movement is active, the full stage panel, including its header, is visible below the nav |
| D-R4 | Below 600 px the reading form renders inline. "Send reading", the input and "Remove sensor" are fully visible and at least 44 px tall where primary |
| D-R5 | The mobile hero mascot does not overlap the nav, Menu button, headline, CTAs or controls. Scene labels do not truncate at 390 px |
| D-A1 | `<html lang="en">` |
| D-A2 | Stage lists use buttons with `aria-current="step"`; there are no `role="tab"` controls without tab panels |
| D-A3 | The mobile menu closes on Escape and moves focus into the menu and back to the trigger; the page behind it is inert |
| D-A4 | The reading form is a labelled group (or a managed non-modal dialog). Focus returns sensibly after Send or Remove |
| D-A5 | The Lens lock readout is announced through a throttled polite live region |
| D-A6 | Brand marks, play icon, status strokes and the scan-line H1 stay visible under `forced-colors: active` |
| D-A7 | No text below 11 px |
| D-A8 | The Companion does not announce on passive scroll |
| D-P1 | Lens and scene loops do zero work while off-screen or while the document is hidden (measured attribute writes = 0) |
| D-P2 | Scrolling causes no React renders except on stage or section index changes (Profiler evidence) |
| D-C1 | No link targets itself or a missing anchor. Open Studio → `/studio` |
| D-C2 | No annotation or handoff overlays in any build |
| D-C3 | Same as F-E10 |
| D-C4 | Stage-4 billboard labels do not overlap |
| D-M1 | The experiment uses the general engine; the specialised `solve()` is not ported |
| D-M2 | Same as F-E6 |
| D-M3 | Same as F-E7 |
| D-M4 | Forced-by-non-negativity and negative-remainder handling per DECISIONS D3.1 (engine edge-case fixtures) |
| D-M5 | Same as F-0, F-M3, F-L1, F-B1 |
| D-M6 | Same as F-M3 |
| D-M7 | Offline evidence row reads "last reading, inactive" |
| D-M8 | Status vocabulary is split into algebraic and feasibility fields (§4.1) |
| D-M9 | Same as F-B1 |
| Input | Engine validation rejects NaN and ±Infinity and negative inputs (`engine-edge-cases.json` → `invalidInputCases`) |
| Tolerance | `tolerance-within` is consistent; `tolerance-beyond` is inconsistent |
| Media | Production builds show no developer placeholders or controls that do nothing (DECISIONS D7) |

## 9. Visual acceptance criteria
- Compare against `docs/handoff/baseline-screenshots/` at **1440×900, 1280×800 and 390×844**.
- The match is faithful but not pixel-identical, because fonts are self-hosted and placeholder text is removed. The same layout, hierarchy, spacing, colours and states are required.
- Automated computed-style checks (Playwright):

  | Element | 1440 | 1280 | 390 |
  |---|---|---|---|
  | H1 font-size | 135.36px | 120.32px | 60px |
  | Section H2 font-size | 89.28px | 79.36px | 46px |
  | Container gutter | 57.6px | 51.2px | 20px |

  Also check: nav height 80 → 64 after scroll; primary button 52px tall with 3px radius; token colours on body, frames and status strokes.
- Every state screenshot in `baseline-screenshots/states/` must have a production equivalent showing the same information. For the corrected states (F-E6, F-E7) the information intentionally differs; see AUDIT D-M2 and D-M3.
- Known prototype defects must **not** be reproduced: D-R1 to D-R5.
- Run the visual check on real Chromium. Note WebKit and Firefox results separately.

## 10. Testing strategy
- **Unit (Vitest), `core/`**:
  - Every case in `fixtures/reference-networks.json` and the new landing fixture.
  - Empty network, no unknowns, redundant rows, disconnected components, parallel roads, self-loop rejection, NaN and Infinity rejection, negative measurement rejection, fractional flows.
  - Tolerance around 1e-7 perturbations.
  - Row and column identity is stable under input reordering.
- **Oracle tests**: random small networks (≤ 6 junctions, ≤ 9 roads, seeded) compared against an independent exact-rational RREF written only for tests, checking rank, status and the set of determined roads. The audit's Node script shows this pattern. If preferred, use SymPy offline to generate expected JSON, as docs/MATHEMATICS.md suggests.
- **Unit, `features/landing/model/`**: view-model builders for every experiment state in §8 (copy, colours, counts) plus the companion hint selection.
- **E2E (Playwright)**, with projects for desktop-1440, desktop-1280, mobile-390 and `reducedMotion: 'reduce'`:
  - Experiment flows F-E1 to F-E9.
  - Lens keyboard.
  - 3D drag and picker.
  - Scroll-stage activation.
  - Menu.
  - Dock-overlap test.
  - Console has no errors.
- **Accessibility**: keyboard-order snapshot; `@axe-core/playwright` (one dev dependency, recommended); forced-colours screenshot; manual VoiceOver pass on the experiment.
- **Visual**: Playwright `toHaveScreenshot` baselines generated from the production build *after* owner review against the prototype baselines. The prototype screenshots are references, not automated goldens.
- **Required before claiming "done"**: `npm run lint && npm run typecheck && npm test && npm run build && npx playwright test`, with actual output reported.

## 11. Performance requirements (targets, to be measured, not claimed)
- **Initial JS** for `/` is ≤ 180 KB gzip, with no three.js, R3F or mascot code in the initial bundle. Use Motion `LazyMotion` with `m` components if the budget is tight.
- **Lighthouse mobile**: LCP < 2.5s (the hero H1 or first poster is the LCP element), CLS < 0.05 (fallback font metrics via `size-adjust`), INP < 200ms.
- **Scrolling**: zero React renders per scroll frame except on stage or section index changes. Verify with the React Profiler.
- **Animation loops**:
  - At most one rAF loop per *visible* feature: scene clock, lens. Each is gated by IntersectionObserver and `visibilitychange`.
  - CSS animations (`fxdots`) are paused when off-screen via `animation-play-state` from `useInView`.
- **Memory**: no unbounded listeners. Every effect cleans up timers (guided replay, spinner), observers and listeners.
- **Fonts**: six woff2 faces, Latin subset, two preloaded.
- **Images**: brand SVGs inline, cat placeholder ≤ 40 KB WebP. C2PA metadata is stripped or kept, per the decision in ASSET_MANIFEST.

## 12. Dependencies (minimal)
- **Runtime now**: `react`, `react-dom` (19.x within R3F's peer range), `motion`, `zustand`, a router (`react-router`; only two routes, so a tiny hand-rolled router is also acceptable), font packages or self-hosted files.
- **Dev**: `vite`, `@vitejs/plugin-react`, `typescript`, `eslint` with `typescript-eslint` and `eslint-plugin-react-hooks`, `vitest`, `@playwright/test`, optionally `@axe-core/playwright`.
- **Later**: `three`, `@react-three/fiber`, `@react-three/drei` (mascot phase).
- **Not needed for the landing page**: Tailwind, shadcn, React Flow, KaTeX (equations are monospace text). These are planned for Studio in docs/ARCHITECTURE.md and should be decided there.
- Review licences on install. Everything listed is MIT or ISC except the fonts (OFL 1.1).
