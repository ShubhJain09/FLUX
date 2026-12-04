# FLUX landing — audit of the approved prototype

Audited source: `docs/design/landing-v1-approved/FLUX Landing.dc.html` (1,213 lines) with `support.js` (dc-runtime, generated) and `HANDOFF.md`.
Audit date: 2026-12-03. Browser: Playwright-controlled Chromium. The export was served read-only with `python3 -m http.server 4719` from the export directory.

Each finding is marked:
- **Verified**: observed in the running prototype or reproduced by executing its code.
- **Code reading**: established by reading the source, not exercised in a browser.
- **Recommendation**: a proposed change. It has not been implemented.

---

## 1. Browser verification results

### 1.1 Runtime load — Verified
| Check | Result |
|---|---|
| Page loads and hydrates | Yes. React 18.3.1 is loaded from unpkg (SRI-pinned) by `support.js`. Title: "FLUX — See the unseen flow". |
| Network needed | Yes. The prototype **cannot run offline**: React, ReactDOM and Babel come from `unpkg.com`, and the fonts come from `fonts.googleapis.com`. |
| Fonts actually loaded | Funnel Display 600 · Funnel Sans 400/500/600 · IBM Plex Mono 400/500. Funnel Display 400/500/700 are requested but never used. |
| Console errors (52) | All are SVG attribute parse errors such as `<path> attribute d: Expected moveto… "{{item.d}}"`. The browser raises them while parsing the raw template, before the runtime replaces the `{{…}}` holes. They are **harmless prototype artefacts** and do not occur in a React build. |
| Console warnings (4) | `{{ c.id }} / {{ row.id }} / {{ cell.v }} / {{ row.b }} never resolved`. These are **transient**: after hydration the DOM check confirmed that the incidence matrix renders every header, cell and `b` value correctly. |
| 404 | `/favicon.ico`. The SVG favicon is injected through `<helmet>` after the browser's first request. Production should declare it statically. |
| Document height at 1440×900 | 12,232 px. |

### 1.2 Interactions exercised — Verified
| Area | Result |
|---|---|
| Fixed nav | Transparent at the top. Becomes solid (`rgba(11,11,13,.96)`, height 80→64 px) after 40 px of scroll. The active-section coral dot follows scroll. |
| Hero playback | Pause/play toggles the label ("Pause/Play background video"). The four scene buttons switch scene and reset progress. Progress bars fill over 7 s. |
| Blind Spots scroll story | Scrolling to stages 1–3 updates the active tab, the sticky diagram, the legend and the progress segments. |
| Movement scroll story | Stages 1–4 drive the camera, colours, sensors, labels and stage text. **Drag rotate** changed the camera from `rotateX(54) rotateZ(−22)` to `rotateX(61.2) rotateZ(26)`. **Reset view** restored it. The road picker selects roads. |
| Blind City Experiment | All states reproduced. See §2.1. Bad inputs (`901`, `-5`, `12.5`, empty) show "Enter a whole number from 0 to 900." |
| Math disclosure | Expands and collapses. It shows equations, rank, a road table and the status. |
| Lens | Cursor lock-on: "CENTRAL CORRIDOR · c2: 340 veh/h. Worked out, never measured". Blind mode shows "2 of 6 roads". Junction C shows "In = out · Balanced, but the amount is unknown". Size S/M/L works. Arrow keys move the lens when its keyboard button has focus. |
| Incidence matrix | Values are correct: A `+1 0 +1 0 +1 0 \| 900` … B `0 −1 0 −1 0 −1 \| −900`. |
| Keyboard order | Skip link → logo → nav ×4 → Open Studio → hero CTAs → play → scenes ×4 → Scroll → stage tabs. The focus ring is a 2 px coral outline throughout. The skip link appears at `top:12px` when focused. |
| Reduced motion (`prefers-reduced-motion: reduce`) | Hero autoplay stays off ("Play background video"). CSS animations are `none`. 3D camera transitions are `0s`. The Lens does not drift (`cx` stayed identical across 1 s). There are no flow dots. |
| Forced colours | "unseen" stays readable. The light-only brand SVGs, the play icon and the cat PNG nearly disappear on the forced light background (`states/forced-colors-hero.png`). |
| Mobile 390×844 | No horizontal page overflow (scrollWidth 390). The menu opens with all links. The Companion dock is hidden below 760 px. The matrix scrolls horizontally inside its own container (430 / 350 px). |
| 1280×800 | Layout holds. The dock-overlap and sticky-release defects get worse at this size (see §4). |

### 1.3 Baseline screenshots
53 PNGs are stored in `docs/handoff/baseline-screenshots/`, separate from the design export:
- `desktop-1440/`: 17 files. Hero (annotated and clean), Blind Spots stages 1–3, Movement stages 1–4, experiment, lens, foundations, matrix, Studio CTA, footer.
- `desktop-1280/`: 5 files. Hero, Movement stages 1 and 4, experiment, lens.
- `mobile-390/`: 14 files. Hero, open menu, both scroll stories, experiment, reading form, lens, matrix, principles, CTA, footer.
- `states/`: 17 files. Seven experiment states, lens states, 3D drag and road selection, reduced motion, forced colours.

Capture notes:
- All screenshots except `01-hero-annotated.png` were taken with `annotate:false`. Most `states/` captures also used `companion:false`, so the controls are visible.
- `states/lens-02…04` carry lens position and size left over from an earlier automated run. The readouts in §1.2 are correct, but the lens position in those frames is an automation artefact.
- Screenshot tools render `position: sticky` and CSS 3D reliably in Chromium. They were not checked in Safari or Firefox.

---

## 2. Computational findings

### 2.1 Experiment state results — Verified in the browser
| State | Count | Headline | Notes |
|---|---|---|---|
| Baseline (n, c on) | 6 of 6 | "The whole network is visible." | Correct. |
| Central off | 2 of 6 | "The city lost sight of 4 roads." | "central + south = 640 veh/h together · split unknown". Correct. |
| Sensor placed, no reading | 2 of 6 | unchanged | "A sensor only helps once it reports." Correct: placing a sensor changes nothing. |
| South = 300 | 6 of 6 | "Visibility restored." | Central is inferred as 340. Correct. |
| All three on, s = 300 | 6 of 6 | "Fully visible, with a reading to spare." | Correct: one measurement is redundant. |
| All three on, s = 200 | 0 of 6 | "These readings don't agree." | Residual 100. **Defect D-M2**: the labels still show `n2 = 260`, `c2 = 340`, `s2 = 200`, which are inferred values in an inconsistent system. |
| Central off, s = 700 | 0 of 6 | "That reading can't be right." | **Defect D-M3**: see §2.3. |
| North and central off, s = 900 | 2 of 6 | "lost sight of 4 roads" | Reads "north and central carry **0** vehicles per hour together, but not how they split". **Defect D-M4**. |
| Input `1e2` | — | accepted as 100 | Scientific notation passes `Number()`. Minor. |

### 2.2 `solve()` at the domain boundary — Verified by executing the prototype function
The prototype's `solve(north, central, south)` was extracted read-only and run in Node 24. It was compared against an independent pivoted-RREF rank computation of the full 5-junction, 6-road system (`/tmp/flux-audit/audit.mjs`, not stored in the repo):

| Input | Prototype | Independent | Verdict |
|---|---|---|---|
| baseline / blackout / restore / redundant | unique / under / unique / redundant | ranks 6 / 5 / 6 / 6 | Agree |
| s = 200, all on | inconsistent, rank 6 | rank(A)=6, rank([A\|b])=7 | Agrees, but the augmented rank is never shown |
| central off, s = 700 | **infeasible**, det 0 | **unique**, rank 6 | Conflates algebra with feasibility |
| both off, s = 1000 | **under**, `n + c = −100`, det 2 | infinite, rank 5 | Negative remaining flow is not flagged |
| central off, s = −50 | unique, `c = 690` | unique | A negative measurement is accepted |
| central off, s = NaN | **unique, det 6**, values NaN | inconsistent | Non-finite input is not rejected |
| all on, s = 300.0000001 | inconsistent | inconsistent | Exact equality with no tolerance |

The UI validator (whole numbers 0–900) masks most of these cases. The pure function, however, has **no validation at its domain boundary**.

### 2.3 Specific mathematical defects
- **D-M1, Code reading. Specialised, not general.** `solve()` reasons only about three corridor totals. The rank is computed with the formula `min(6, 4 + nMeasurements)`. Segment 2 is assumed to equal segment 1 without being derived. "Determined" is counted as corridors × 2. None of this generalises to another network.
- **D-M2, Verified. Inferred values shown in an inconsistent state.** `docs/MATHEMATICS.md` requires inferred values to be suppressed when the system is inconsistent.
- **D-M3, Verified. The infeasible state misclassifies.** The system is algebraically **unique** (c1 = c2 = 900 − 260 − 700 = **−60**; an earlier draft of this audit wrongly said −140) and physically **violated**. The south reading of 700 also exceeds the configured south capacity of 600. The prototype instead hides the value as "?", relabels the valid north measurement "Conflicting" and reports 0 of 6. The project fixture `negative-inferred` expects `algebraicStatus: unique` with the negative flow reported, so the prototype contradicts it.
- **D-M4, Verified. Feasibility is ignored in underdetermined systems.** When the remaining shared flow is 0, nonnegativity forces both roads to 0, yet the copy says the split is unknown. When the remaining flow is negative (reachable only through the function), no state can be feasible, yet the result is reported as merely underdetermined.
- **D-M5, Code reading. Hard-coded results outside the experiment.**
  - The Movement stage uses literal `solved={n:260,c:340,s:300}`, literal stage-line strings and literal "640".
  - The Lens uses `BASE` values directly. It hard-codes `lensCount = blind ? 2 : 6`, the junction throughputs `{A:900,B:900,N:260,C:340,S:300}` and "Shares 640 veh/h".
  - `lensVals` is computed and never used.
  - The Blind Spots network labels edges `m`/`i`/`u` (measured/derivable/undetermined) **by hand**, on an undirected illustrative graph with no boundary flows. Its "Derivable" and "Cannot be determined" claims were never computed.
- **D-M6, Code reading. The Inspect stage gives a misleading derivation.** For a selected first-segment road, the stage line reads `A  n1 = 900 − others`, including for `n1`, which is *measured*.
- **D-M7, Code reading. Truth values leak.** When a sensor is offline, the math table still shows `n1 = 260` struck through. Because the solver does not use it this is acceptable, but production should label it "last reading (inactive)". It must not be presented as current knowledge.
- **D-M9, Verified by computation (closeout). 4 of 17 Blind Spots labels are wrong.** The illustration assumes that boundary flows are known. With every junction conserving flow, an unmeasured road is determined exactly when it is a bridge of the unmeasured subgraph. The engine-style rank analysis and an independent bridge analysis agree on the result:
  - r05 (j06–j07), r07 (j09–j10) and r12 (j05–j09) lie on cycles of unmeasured roads. They are marked "derivable" but **cannot be determined**.
  - r08 (j10–j11) is a bridge. It is marked "cannot be determined" but **is derivable**.
  - The corrected statuses are in `fixtures/landing-page.json` (`landing-blind-spots`).
- **D-M8, Code reading. Status vocabulary.** The prototype's kinds (`unique`, `redundant`, `under`, `inconsistent`, `infeasible`) mix algebraic status with feasibility. `docs/ARCHITECTURE.md` keeps these separate (`unique | infinite | inconsistent`, plus feasibility `feasible | violated | not established`).

What is correct:
- Rank values and degrees of freedom for every reachable state.
- The "fixes four of six degrees of freedom" explanation.
- The incidence-matrix sign convention (+1 leaving, −1 entering, b = inflow − outflow), which matches `docs/MATHEMATICS.md`.
- The rule that a placed sensor changes nothing until it reports.
- No vehicle dots are drawn on unresolved roads.
- "Synthetic" labels appear on the experiment frame, the reading form and the footer.

---

## 3. Existing implementation strengths
- **Clear layering.** The stack runs scroll-stage controller → stage index → pure view models → template. Stage text opacity is written directly to the DOM, so scrolling never re-renders.
- **Per-frame work stays out of React.** Lens position updates are written through refs (`clipPath` circle, ring transform, parallax). React state changes only when the locked entity changes.
- **Real computation in the experiment.** The specialised solver gets every reachable demo state right, and the copy refuses to guess ("FLUX won't guess").
- **Considered accessibility basics.** There is a skip link, coral focus rings and 44 px sensor targets. The 3D stage has keyboard equivalents (road picker, rotate buttons) and the Lens has one (arrow-key button). Live regions cover stage text, lens counts and companion hints. Reduced motion is handled through both CSS and JS.
- **Gesture handling respects page scroll.** `touch-action: pan-y` on the 3D stage and Lens keeps vertical page scroll on touch devices.
- **Independently replaceable hero layers** (media / scrim / mascot / content / controls), each with its own z-index.

---

## 4. Identified defects (prototype)
Severity ratings: **H** blocks usability or correctness · **M** visible or semantic defect · **L** polish.

| ID | Sev | Evidence | Defect | Recommendation |
|---|---|---|---|---|
| D-R1 | H | Verified. `mobile-390/06-movement-stage-3.png`; measured wrapper height = sticky height (373/460 px). | **Below 900 px the sticky visuals never pin.** The sticky panel is the only child of its own grid row, so it scrolls away and stages 2+ of both stories have no visual. `HANDOFF.md` intends the panel to be "pinned under the nav". | In single-column mode, place the visual and the stage list in **one** container so sticky has room to work. |
| D-R2 | H | Verified at 1440×900 and 1280×800. `desktop-1440/03-movement-stage-3.png`, `05-lens-idle.png`. | **The Companion dock (fixed, 300 px, bottom-right) covers interactive controls.** It covers road-picker buttons `c2 s1 s2` and the Lens size `S M L` buttons plus the keyboard control. | Dock must avoid interactive regions. Options: offset when a section's control bar intersects it, collapse to the icon, or reserve bottom padding. The look stays unchanged. |
| D-R3 | M | Verified. Final-stage panel top −40 px at 1280×800; header under the nav at 1440×900. | The Movement sticky panel (up to 720 px) is taller than the remaining space below the last stage block, so it starts releasing **before** stage 4 is centred. | Add trailing space after the last stage block equal to (panel height − block height), or end the grid on the panel's bottom. This fits "nothing extra after the last stage" in spirit. |
| D-R4 | H | Verified. `mobile-390/08-experiment-reading-form.png`. | On mobile the reading dialog is 206 px wide. **"Send reading" overflows and is clipped** at the viewport edge, and the dialog overflows its diagram by ~150 px. | Below ~600 px, render the form inline under the diagram (same content and styles). |
| D-R5 | M | Verified. `mobile-390/01-hero.png`. | The mobile MascotStage box (`top:auto; right:12px`) sits **over the nav and Menu button**. Scene labels truncate ("Singapo…", "Mumba…"). | Anchor the mobile mascot under the hero content or hide the placeholder frame. Use 2×2 scene grid or abbreviations ≤ 600 px. Get design sign-off. |
| D-A1 | M | Verified | `<html>` has no `lang`. | `lang="en"`. |
| D-A2 | M | Verified | `role="tablist"/"tab"` is used without `tabpanel`, `aria-controls` or roving tabindex, and arrow keys do nothing. Each "tab" actually scrolls the page. | Use plain buttons with `aria-current="step"`, or implement the full tabs pattern. Recommended: buttons. |
| D-A3 | M | Code reading | Mobile menu: Escape does not close it (verified), focus is not moved into the menu or returned, and it is not inert behind. | Use the disclosure pattern with Escape, focus return and `inert` on main. |
| D-A4 | M | Code reading | The reading form uses `role="dialog"` but is non-modal, has no `aria-modal`, and does not return focus after "Send". | Treat it as an inline region (`role="group"`, labelled), or make it a proper non-modal dialog with focus management. |
| D-A5 | L | Code reading | The Lens SVG is `role="img"` with a changing `aria-label`, and screen readers do not announce label changes. | Mirror the lock readout in a visually hidden `aria-live="polite"` node, throttled. |
| D-A6 | L | Verified (forced colours) | Light-only `<img>` brand marks and the play icon vanish in forced-colours light themes. | Inline SVG with `currentColor` + `@media (forced-colors: active)` rules. |
| D-A7 | L | Code reading | 10 px mono text: mascot labels, "Drag to rotate", rail labels. This is below the spec's own 11 px label minimum. | Raise to 11 px. Placeholder labels disappear with real media anyway. |
| D-A8 | L | Code reading | The Companion dock announces through `aria-live` on every section change. | Announce only on user-triggered state changes, or make the live region opt-in. |
| D-P1 | M | Verified: 244 lens attribute writes/s while scrolled to the hero | One perpetual rAF loop runs Lens easing and 192-sample hit-testing every frame, even when off-screen. | Gate per-feature loops with IntersectionObserver and `visibilitychange`. |
| D-P2 | M | Code reading | A single class component holds all page state. An 80 ms spinner interval, section changes and lens locks re-render the entire page. | Split by section and isolate high-frequency state. See IMPLEMENTATION_PLAN §3. |
| D-C1 | L | Code reading | Footer "About FLUX" and "PS-08 brief" both link to `#about`, which is the footer itself. Nav "Open Studio" goes to `#studio` (the CTA section), not `/studio`. | Define real targets: an About section or route, the PS-08 brief, and the `/studio` route once it exists. |
| D-C2 | L | Verified | `annotate` defaults to `true`, so layer-stack and perch boxes show by default. | Production has no annotation layer. These are handoff aids only. |
| D-C3 | L | Code reading | Experiment phase 4 "See again · now" is shown even when the state is inconsistent or infeasible. | Derive the phase from the solver result, not from `south != null`. |
| D-C4 | L | Code reading | In the Discover stage, the "Add a sensor here" label overlaps the `s1 · ?` label (`desktop-1440/03-movement-stage-4.png`). | Offset the sensor-callout billboard. |

Each fix is designed to keep the approved look unchanged. D-R5 and the D-C1 targets need design or product confirmation.

---

## 5. Responsive behaviour (prototype)
Breakpoints in code: **900 px** (wide/narrow layout, nav ↔ Menu, scroll-story columns), **760 px** (Companion dock shown at ≥ 760), **700 px** (mobile mascot box; Lens radius × 0.8; touch hint copy).
- At ≥ 900 the scroll stories use two columns (5fr/7fr and 4fr/8fr) with sticky visuals. Below 900 they collapse to one column with the visual first — but see D-R1.
- The Lens is 2:1 (`height:auto`) on wide screens and fixed at 440 px on narrow ones (`slice` crop).
- `HANDOFF.md` says "Mobile < 760px: static cat, no dock". The code uses 700 for the static mascot and 760 for the dock. Production should use these three values exactly as the code does.

## 6. Known limitations
- The CSS-3D stage's depth sorting of intersecting planes is approximate (acknowledged in `HANDOFF.md`).
- All media is placeholder: the hero video, the mascot (raster cat), the Studio preview and the dock icon.
- The specialised solver applies to one fixed network only (§2).
- Not tested: Safari, Firefox, real touch hardware, screen readers (VoiceOver/NVDA), 200 % zoom and real-device performance. Treat these as unverified targets.

## 7. Remaining blockers (status after the closeout, 2026-12-03; see DECISIONS.md)
1. ~~Private references not ignored~~: **resolved.** `docs/design/*/uploads/` is now ignored (files kept on disk).
2. ~~Placeholder policy~~: **resolved** (DECISIONS D7). Development builds may show placeholders. Production builds use polished fallbacks and never show controls that do nothing.
3. ~~Canonical demo IDs~~: **resolved** (DECISIONS D2). Implemented in `fixtures/landing-page.json` with an explicit entity map.
4. **Outlined wordmark**: still owed (ASSET_MANIFEST §7). It does not block development.
5. **Unresolved, not assumed** (DECISIONS D9): hackathon language, library and AI-use rules; remaining time; deployment target and approval; Studio visual review; media sourcing; social preview; mobile mascot still placement.

## 8. Export integrity
The SHA-256 of all 31 files in `docs/design/landing-v1-approved/` was recorded before the audit and re-checked after the documentation was written. None of the files changed (see the final report). To re-check:
```sh
find docs/design/landing-v1-approved -type f -print0 | sort -z | xargs -0 shasum -a 256
```
