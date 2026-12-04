# FLUX landing — asset manifest

Base path: `docs/design/landing-v1-approved/` (the approved export; **read-only, never edit**). Sizes are bytes on disk.

**Separation rule:**
- Production assets get *copied and optimised* into `src/assets/` (or `public/`) during implementation.
- The export stays an untouched archive.
- Reference images never enter production.
- Baseline screenshots live in `docs/handoff/baseline-screenshots/`.

## 1. Final branding assets (Horizon, approved)
| File | Size | Content | Production use |
|---|---|---|---|
| `assets/brand/flux-brand.js` | 556 | `FLUX_SYMBOL` and `FLUX_WORDMARK` path data and geometry | **Source of truth** for the `FluxSymbol`, `FluxWordmark` and `BrandLockup` React components (inline SVG). Port to `.ts` with types |
| `assets/brand/flux-symbol-light.svg` | 8,079 | Symbol, ink `#F4F0EB` head, coral bar, `role="img" aria-label="FLUX"` | Static uses: OG image source, README |
| `assets/brand/flux-symbol-dark.svg` | 8,079 | Symbol, `#0B0B0D` head | Light backgrounds |
| `assets/brand/flux-wordmark-light.svg` | 8,368 | Stroke-based wordmark, 326×100 | Static uses |
| `assets/brand/flux-wordmark-dark.svg` | 8,368 | Same, dark | Light backgrounds |
| `assets/brand/flux-favicon.svg` | 8,153 | 64px tile, r14, `#0B0B0D`, symbol scaled 0.54 | `<link rel="icon" type="image/svg+xml">`, declared statically in `index.html` |

About 7.5 KB of each SVG is an embedded **C2PA content-credentials manifest**. It is signed by "Anthropic Claude Content Signing" and states that Claude provided or modified the file. The visible geometry is under 500 bytes.
- **Decision (D7): provenance is preserved.**
  - Production copies of these files keep their C2PA `<metadata>`. Any optimiser (SVGO) must be configured to keep `<metadata>`.
  - Inline React marks are derived from `flux-brand.js`. Their provenance is recorded in the repository's asset credits (README or `CREDITS.md` when it is created).
  - Never alter the archive copies.

## 2. Temporary mascot placeholders (cat — *not* the logo)
| File | Size | Use |
|---|---|---|
| `assets/flux-cat-light.png` | 50,974 (748×595 RGBA) | Hero `MascotStage` and `CompanionDock` placeholder. Convert to WebP or AVIF (≤ 40 KB) for production |
| `assets/flux-cat-dark.png` | 49,820 | Unused in the approved page. Do not ship |

## 3. Historical / superseded (archive only, do not ship)
| File | Why it is superseded |
|---|---|
| `FLUX Landing v1.dc.html` (84,095) | Previous version. Replaced by `FLUX Landing.dc.html` |
| `assets/flux-lockup-light.png` (89,908) | Cat and rounded-wordmark raster lockup from the cat-logo era. Referenced only by v1 |
| `assets/v1/xray-{network,sensors,equations,results}.svg` (~9 KB each) | v1 X-Ray sheets, replaced by the Lens. Referenced only by v1 |
| `uploads/…/01-approved-cat-logo.png`, `02-approved-logo-wordmark.png` | Despite the filenames, **superseded by Horizon** (export HANDOFF "Brand identity v4") |
| `support.js` (69,150) | Proprietary dc-runtime for the prototype. Not used in production |
| `.thumbnail` (WebP, 20,966) | Editor thumbnail |

## 4. Private references (never ship; see blocker below)
`uploads/FLUX-Claude-Design-References/`, 7.4 MB total:
- `03` brand board (palette suggestions only)
- `04` cinematic hero composition
- `05` traffic-management screenshot
- `06` spatial-glass screenshot
- `07` motion contact sheet
- `10` original cat inspiration (third party)
- `11` Aura wordmark inspiration (third party)
- `12` motion reference video
- `13` official PS-08 problem slide
- `08-PRD.md` (identical to `docs/PRD.md`)
- `09-current-design-brief.md`

**Resolved (D1):** `docs/design/*/uploads/` is git-ignored, alongside `docs/references/*`. The files remain on disk for local art direction and are never published.

## 5. Font dependencies
| Family | Faces to ship | Licence | Prototype source | Production |
|---|---|---|---|---|
| Funnel Display | 600 | SIL OFL 1.1 | Google Fonts CDN (also requests unused 400/500/700) | Self-host woff2 (Latin subset), preload |
| Funnel Sans | 400, 500, 600 | SIL OFL 1.1 | Google Fonts CDN | Self-host; preload 400 |
| IBM Plex Mono | 400, 500 | SIL OFL 1.1 | Google Fonts CDN | Self-host |

- Include the OFL licence text in the repository if the font files are committed (e.g. `src/assets/fonts/OFL.txt`).
- Define fallback `@font-face` metrics with `size-adjust` to keep CLS low.

## 6. External dependencies
**Prototype (verified at load):**
- `unpkg.com`: React 18.3.1, ReactDOM 18.3.1, `@babel/standalone` 7.29.0 (SRI-pinned).
- `fonts.googleapis.com` / `fonts.gstatic.com`.
- The prototype needs network access to run at all.

**Production:** zero runtime third-party requests for core operation (PRD delivery constraint). Everything is bundled. See IMPLEMENTATION_PLAN §12 for packages.

## 7. Missing assets (needed later; not to be created in this phase)
| Asset | Needed for | Owner / phase |
|---|---|---|
| **Outlined wordmark** (strokes converted to fills, ±1 unit accuracy) | Robust static SVG and favicon pipelines. The export HANDOFF says "Outline the strokes before final export" | Brand, before launch |
| Favicon set: 32px PNG, 180px `apple-touch-icon`, `manifest` icons 192/512, `.ico` fallback | Browsers without SVG favicons; fixes `/favicon.ico` 404 | Derive from `flux-favicon.svg` (mechanical export, no redesign) |
| Open Graph / social image (1200×630) | Link previews | Needs design approval |
| Hero footage ×4 (Tokyo, Singapore, Mumbai, New York) plus posters | `HeroMedia` | Media phase. Licensed or original (MEDIA_INTEGRATION §2) |
| 3D mascot `.glb` plus static pose stills for fallbacks and the dock | `MascotStage`, perches, `CompanionDock` | Mascot phase. Design undecided |
| Studio preview capture | `StudioPreview` | After Studio exists |
| `docs/BRAND.md`, `docs/UI_TARGETS.md`, `docs/EXECUTION_PLAN.md` | Were empty; now short pointers to the handoff documents | Done (closeout) |

## 8. Licensing considerations
- **Fonts**: OFL 1.1. Self-hosting and bundling are permitted. Keep the licence and do not sell the fonts on their own.
- **Brand marks**: original Horizon geometry generated in Claude Design for this project (C2PA manifest). The owner should confirm ownership and usage terms in the hackathon context.
- **References** (`uploads/`, `docs/references/`): private art direction only (docs/references/README.md). No production use, no publication.
- **Footage and mascot**: must be original or licensed for web use with credits recorded (`HeroScene.credit`). The motion reference video is not a source.
- **Dependencies**: review each licence on install. The planned stack is MIT or ISC.
- **Data**: all numbers are synthetic and are labelled as such in the UI. PS-08 and Polaris School of Technology attribution appears in the footer.

## 9. Production optimisation requirements
- Brand marks: inline React SVG (no network request; `currentColor` plus forced-colours support).
- Raster: WebP or AVIF with explicit `width` and `height`, lazy-loaded below the fold.
- SVGO or equivalent for any standalone SVG, **preserving `<metadata>`** (C2PA provenance, D7).
- Fonts: woff2, subset, six faces, `font-display: swap`, two preloads.
- Video: see MEDIA_INTEGRATION §2.3. Lazy-load everything except the first poster.
- Hashed filenames for long-term caching; no runtime CDN.
