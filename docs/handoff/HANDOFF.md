# FLUX landing — engineering handoff

This is the entry point for anyone (human or coding agent) implementing the approved FLUX landing page. It assumes no access to the original Claude Design conversation. The documents here, together with the export, are sufficient.

**Status:** the handoff phase is complete and accepted, and its decisions are recorded in **`DECISIONS.md`**, which overrides anything below that conflicts with it. Production implementation has **not** started.

## 1. Read in this order
1. `DECISIONS.md`: the authoritative engineering decisions (priority, identity, engine semantics, copy, media policy, unresolved items).
2. This file: context, authority, contradictions, reproduction.
3. `AUDIT.md`: what was verified in a real browser, the mathematical findings, defects and blockers.
4. `DESIGN_SYSTEM.md`: fonts, type scale, tokens, brand, components, breakpoints, accessibility.
5. `MOTION_SPEC.md`: every animation, scroll rule, camera state and interaction timing.
6. `IMPLEMENTATION_PLAN.md`: architecture, engine integration, phases (foundation → engine → **Studio** → landing → …), acceptance and defect criteria, tests.
7. `MEDIA_INTEGRATION.md`: the hero video and future 3D mascot integration points.
8. `ASSET_MANIFEST.md`: what to ship, what is archive-only, what is missing, licensing.
9. The export's own notes: `docs/design/landing-v1-approved/HANDOFF.md`. These documents build on it. Where they differ, the differences are listed in §4.

## 2. Project context
- **Official problem (mandatory):** PS-08 City Traffic Flow Solver: *model junction flow as equations and solve for unknown traffic.*
- **FLUX** answers it with a pure, framework-independent linear-algebra engine:
  - Conservation `Bx = d`, partitioned into measured and unknown roads.
  - Pivoted RREF, with each system classified as unique, infinite or inconsistent.
  - Per-road determination from the null space; separate physical feasibility; observability and recommendations (docs/MATHEMATICS.md).
- **Landing page** (`/`): a storytelling page that demonstrates that engine on one synthetic three-corridor network (900 veh/h; north 260, central 340, south 300).
- **Studio** (`/studio`): an essential hackathon deliverable, built **before** the landing migration (DECISIONS D8). It has no approved visual design yet; it is built from this design system and goes to owner review at its first screenshot.
- No live data, no sensors, no hardware, no backend. **Everything shown is synthetic and must say so.**

## 3. Authority and precedence
| Topic | Authority |
|---|---|
| Visual design, layout, copy, interactions | `docs/design/landing-v1-approved/FLUX Landing.dc.html`. **Final, approved by the product owner.** `FLUX Landing v1.dc.html` is historical and never overrides it |
| Brand | **Horizon** symbol + custom uppercase monoline **FLUX** wordmark (`assets/brand/`). Final |
| Typography | Funnel Display / Funnel Sans / IBM Plex Mono. Final |
| Mathematics and computed results | docs/MATHEMATICS.md and the shared engine. **Not** the prototype's specialised `solve()` |
| Product scope and acceptance | docs/PRD.md (P0) and the official problem statement. The expanded scope remains "proposed" until approved (AGENTS.md) |
| Engineering decisions | `docs/handoff/DECISIONS.md` |
| Engineering rules | AGENTS.md, docs/ARCHITECTURE.md |

Where these documents and the prototype disagree on **looks**, the prototype wins. They disagree only where a verified defect is being fixed without changing the look (AUDIT §4). Where they disagree on **numbers or status semantics**, the engine wins (AUDIT §2).

## 4. Contradictions between older specs and the approved design
| # | Older instruction | Approved design / current decision | Action |
|---|---|---|---|
| C1 | AGENTS.md, docs/DESIGN.md and the `flux-design` skill: "original cat icon and custom rounded FLUX wordmark" (Aura-inspired) | **Horizon** symbol + uppercase monoline wordmark. The cat remains only as a temporary mascot | **Resolved:** AGENTS.md, DESIGN.md and the skill now name Horizon |
| C2 | DESIGN.md tokens: obsidian `#101111`, green `#8BDBA0` inferred, **blue `#739DC8` measured**, amber `#D5AA69`, red `#E56B73` | bg `#0B0B0D`; **one green `#86FF9A` for measured and inferred** (differentiated by weight and opacity, sensors and labels); amber `#FFC857`; coral `#FF7A64` for brand accent, offline and conflict | **Resolved:** DESIGN.md now carries the approved tokens (old values kept as history) |
| C3 | DESIGN.md: "Interface typography Inter or similar" | Funnel Display / Funnel Sans / IBM Plex Mono | **Resolved:** DESIGN.md updated |
| C4 | Export HANDOFF: "Funnel Display 600 (500 for sub-heads)" | Code uses 600 everywhere | Follow the code |
| C5 | Export HANDOFF: "Mobile < 760px: static cat, no dock" | Code: dock ≥ 760, static mascot < 700, layout switch < 900 | Follow the code's three breakpoints |
| C6 | DESIGN.md and design brief §4: X-Ray as fanned sheets (City / Network / Sensors / Equations / Results) | Section 04 became **The Lens** (reveals flows only; the section id is still `xray`) | Lens on the landing page. Fanned sheets remain a Studio idea |
| C7 | ARCHITECTURE.md: "CSS 3D + Motion… do not build a second WebGL renderer for UI" | Export HANDOFF proposes R3F for the Movement stage and an optional R3F Lens | **Resolved (D5):** CSS 3D first and kept as the fallback |
| C8 | PRD F08: "no broken or placeholder UI" | Approved hero video, mascot and Studio preview are placeholders | **Resolved (D7):** development placeholders allowed; production uses polished fallbacks; PRD F08 annotated |
| C9 | prompts/01-visual-spike.md: build Studio first, "not a marketing-only shell"; PRD: build Discover "after the core works" | Current request: landing handoff first | **Resolved (D8):** foundation → engine → Studio → landing → … `prompts/01` marked historical |
| C10 | Fixture IDs `S A B C T` / `SA…CT` | Prototype IDs `A N C S B` / `n1…s2`. **`S` collides** | **Resolved (D2):** `fixtures/landing-page.json` with an entity map |
| C11 | Export HANDOFF: "Flow ticks: dash-offset loop 1.6s" | Code: duration = `1.8 × 300 / max(60, v)` s (1.59–2.08s) | Follow the code. Dot speed represents relative volume (DESIGN.md) |
| C12 | Export HANDOFF routes: Open Studio → `/studio` | Prototype nav and hero "Open Studio" link to `#studio`; the CTA shows a note | Production: `/studio` route (a placeholder page is acceptable until Studio exists) |
| C13 | MATHEMATICS.md: suppress inferred values when inconsistent; report negative inferred flow as unique + violated | Prototype shows inferred values when inconsistent and hides negative flows as "?" | **Resolved (D3):** engine semantics; MATHEMATICS.md extended |
| C14 | `docs/BRAND.md`, `docs/UI_TARGETS.md`, `docs/EXECUTION_PLAN.md` | Exist but are empty | **Resolved:** each now points to the relevant handoff document |

## 5. Authoritative design decisions (summary; details in the linked docs)
- Dark, cinematic and restrained. Full-bleed hero with five independent layers. No generic SaaS sections, no card grids, no glass nav, no pills, no decorative gradients beyond the specified scrims.
- **Sections** (`id` → nav item):

  | # | Section | id | Nav item |
  |---|---|---|---|
  | — | Hero | `#top` | — |
  | 01 | Every city has blind spots | `#blind-spots` | — |
  | 02 | Movement, understood | `#technology` | Technology |
  | 03 | What happens when a city goes blind? | `#discover` | Discover |
  | 04 | Look beneath the surface | `#xray` | Technology |
  | 05 | No guesswork. Just relationships. | `#foundations` | Technology |
  | 06 | There's more to movement than meets the eye. | `#studio` | Studio |
  | — | Footer | `#about` | About |

  The CompanionDock floats bottom-right.
- **Copy:** use the prototype's text verbatim. All static copy is in the template (lines 36–709). Dynamic copy is in `renderVals()` (lines 936–1208). Changes are limited to the engine-driven corrections in IMPLEMENTATION_PLAN §4.4, and those need copy approval.
- **Analytical colours** encode status only. Green means measured or determined. Amber means unresolved (always dashed, with "?"). Coral means offline or conflict (and is the brand accent).
- **Interactions to preserve without simplification:**
  - Scroll-driven stages with continuous opacity.
  - Sticky visuals.
  - The CSS-3D camera choreography with drag, rotate, reset and road picking.
  - The experiment state machine with a synthetic reading, guided replay and math disclosure.
  - The Lens with easing, idle drift, lock-on, parallax, a sensor toggle, size options, "Look at" targets, keyboard and touch.
  - The matrix hover and focus.
  - Section-aware companion hints.
  - Reduced motion everywhere.

## 6. Reproducing the approved prototype locally
Requires internet access: React and Babel load from unpkg and fonts from Google Fonts.
```sh
cd "docs/design/landing-v1-approved"
python3 -m http.server 4719 --bind 127.0.0.1
# open http://127.0.0.1:4719/FLUX%20Landing.dc.html
```
- **Props**, settable from the browser console (the name is the file name without `.dc.html`):
  ```js
  window.__dcSetProps('FLUX Landing', { annotate: false, companion: true, autoplay: true, reducedMotion: false })
  ```
  - `annotate` defaults to **true**: it shows handoff overlays (layer stack, mascot perch boxes). Turn it off to see the production look.
- **Expected console noise:** about 52 SVG attribute errors from the raw `{{…}}` template being parsed before hydration, plus 4 transient "never resolved" warnings. Both are harmless (AUDIT §1.1).
- **Serving rules:** do not run a dev server that writes into the export, and do not edit any file under `docs/design/landing-v1-approved/`.

## 7. Baseline screenshots (visual acceptance references)
`docs/handoff/baseline-screenshots/` holds 53 PNGs:
- `desktop-1440/` and `desktop-1280/`: sections and every scroll stage.
- `mobile-390/`: the full page, including the defects to fix.
- `states/`: experiment states, Lens, 3D interaction, reduced motion, forced colours.

How they were captured is described in AUDIT §1.3. They are references for a faithful match, not pixel goldens (IMPLEMENTATION_PLAN §9).

## 8. Decisions
Phase 0 decisions are resolved in `DECISIONS.md` (D1–D8). The items in **D9** are still open and must not be assumed: hackathon rules, remaining time, deployment, Studio visual review, media sourcing, social preview, outlined wordmark, mobile mascot placement.

## 9. Next step
`IMPLEMENTATION_PLAN.md §7`, phases 1 and 2: the foundation and design system, then the engine against all three fixture files. Studio (phase 3) follows immediately.
