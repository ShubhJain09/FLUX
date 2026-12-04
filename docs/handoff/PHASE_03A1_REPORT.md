# Phase 03A.1: homepage restoration report (2026-12-04)

## Section inventory (all live on `/`, in approved order)
| Section | Component | Engine source | Notes |
|---|---|---|---|
| Hero | `hero/*`, `mascot/MascotStage` | — | Approved typography and controls. Original night-city still plus a static render of the approved character on a parapet |
| 01 Every city has blind spots | `blind-spots/BlindSpots` | `buildBlindSpotsView` | Statuses from the engine; corrects the prototype's 4 mislabelled roads (r05, r07, r08, r12) |
| 02 Movement, understood | `movement/*` (CSS 3D) | `buildMovementView` | Camera table, build-in, drag, picker, inspect card; D-R1 and D-R3 fixed |
| 03 Blind City Experiment | `experiment/*` | `buildExperimentView` | Every state, guided replay, Watch Demo hook, maths disclosure; D-R4, D-A4, D-C3, D-M2, D-M3 fixed |
| 04 The Lens | `lens/*` | `buildLensView` | rAF loop gated on view and visibility, lock-on, keyboard, touch, live region |
| 05 Foundations and incidence matrix | `foundations/*` | `buildLandingMatrixView`, unmeasured rank | Matrix shown in the approved order; captions and the rank sentence derived |
| 06 Studio CTA | `studio-cta/StudioCTA` | — | Studio preview frame stays as approved until Studio exists |
| Footer, Companion dock | `layout/SiteFooter`, `companion/CompanionDock` | hint total from the engine | The dock uses the character face and steps aside from controls (D-R2) |

## Remaining asset dependencies
- **Licensed city footage** (4 scenes): `public/media/hero/scenes.json` is empty. Shortlist in `HERO_MEDIA_SOURCING.md`.
- **Rigged, animated GLB** (Phase 03C): `MASCOT_ASSET` is `null`. The runtime, behaviour model, fallbacks and the `?mascotModel=` preview are in place. Spec: `MASCOT_ASSET_SPEC.md`.
- **Real Studio capture** for the Studio preview, after Studio exists.
- **Not yet supplied:** outlined wordmark, favicon set, social preview image.

## Known visual differences from the prototype
- **Intentional:**
  - The hero environment and character replace the labelled placeholders.
  - Engine corrections (Blind Spots statuses, inconsistent and negative experiment states).
  - Defect fixes: mobile pinning, final Movement stage, mobile reading form, step tracker, labels raised to 11 px.
  - Matrix exit equation row.
- **Open for review:**
  - The parapet's near end fades softly where it meets the hero's bottom scrim.
  - The night-city still is an interim original render, not footage.
  - At the very end of the page the dock steps aside over footer text.
