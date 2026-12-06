# FLUX — Spatial Monochrome
Updated at the 2026-12-03 handoff closeout. The approved landing page (`docs/design/landing-v1-approved/`, never edited) and `docs/handoff/DECISIONS.md` override earlier visual instructions.

## Approved identity
- **Name:** FLUX.
- **Brand:** the **Horizon** symbol (round head rising above a coral surface line) and the custom uppercase monoline **FLUX** wordmark.
  - Files: `docs/design/landing-v1-approved/assets/brand/`.
  - Geometry and lockup rules: `docs/handoff/DESIGN_SYSTEM.md §3`.
- The shipped rooftop cat is a static storytelling mascot. The Horizon symbol and uppercase wordmark identify the product.
- Private references (`docs/references/`, the design export's `uploads/`) are art direction only and never production assets.

## Tokens and typography (approved)
Full specification: `docs/handoff/DESIGN_SYSTEM.md`.

| Role | Token |
|---|---|
| Page / alternate / raised / diagram surfaces | `#0B0B0D` / `#111114` / `#17171B` / `#0E0E11` |
| Text | `#F4F0EB` / `#B8B2AA` / `#8C877F` |
| Measured or determined flow | green `#86FF9A` (measured and inferred differ by weight and opacity, sensor glyphs and labels) |
| Unresolved | amber `#FFC857`, always dashed with "?" |
| Brand accent, sensor offline, conflict, violation, focus | coral `#FF7A64` |

- Analytical colours encode solver status only. Status is never carried by colour alone.
- Type: Funnel Display (600) for headlines; Funnel Sans (400/500/600) for body and UI; IBM Plex Mono (400/500) for data, equations and labels. All are SIL OFL and self-hosted.
- Numbers use tabular figures.
- Radius is 3px on controls and 0 on frames. No pills, no glass navigation, no decorative gradients, no generic card grids.
- *Superseded proposal, kept for history:* obsidian `#101111`, graphite `#1C1E1D`, blue measured `#739DC8`, Inter.

## Studio workspace composition
Studio follows the approved [Studio design archive](design/studio-v2-approved) and its [implementation closeout](handoff/PHASE_04C_CLOSEOUT_REPORT.md).
- **Layout:** full-bleed spatial city or network canvas, compact top navigation, a left summary rail (only meaningful metrics), a contextual inspector floating over or alongside the canvas, and a restrained footer with dataset and solver state.
- **Look:** map-like dark terrain, soft white routes, crisp labels. Keep controls readable; never use tiny low-contrast text to mimic a screenshot.

## Original X-Ray proposal

The early X-Ray concept informed the analytical views. Shipped Studio uses Model, Solve, Discover, and Blackout, with a separate verification panel.
- Fanned translucent analytical sheets (City / Network / Sensors / Equations / Results) built with CSS perspective and Motion, real DOM text and keyboard-selectable controls.
- The selected sheet opens the matching functional panel, and selection persists.
- Provide a plain accessible tab fallback, and limit blur and refraction.
- On the landing page this idea became **The Lens** (section 04), which follows its own spec in `docs/handoff/MOTION_SPEC.md`.

## Motion
- Motion marks meaningful transitions only: selection, mode, solve result, sensor blackout. It follows the approved motion language (`docs/handoff/MOTION_SPEC.md`).
- Unicode sequences are allowed only as brief feedback or for actual computation. They never delay a result.
- Pause decorative motion under reduced motion.
- Traffic markers show direction and relative volume, not vehicle speed or physics. Unresolved roads never get markers.

## Verification
- Capture 1440×900 and 1280×800 plus a narrow viewport (390×844), and compare the landing page against `docs/handoff/baseline-screenshots/`.
- Check contrast, typography, spacing, clipping, alignment, hierarchy, selection, keyboard access, reduced motion, forced colours and the non-WebGL fallback.
- Use real browser screenshots as evidence.
