# FLUX landing — design system

Every value below was taken from `docs/design/landing-v1-approved/FLUX Landing.dc.html`, the approved source of truth. Where the export's own `HANDOFF.md` disagrees with the code, the code wins and the difference is noted. Do not restyle anything. Where a value needs to vary, use a CSS custom property; never hard-code a second variant.

## 1. Typography

### 1.1 Families (all SIL OFL 1.1)
| Token | Family | Weights actually used | Fallback |
|---|---|---|---|
| `--font-display` | Funnel Display | **600 only** | `system-ui, sans-serif` |
| `--font-sans` | Funnel Sans | 400, 500, 600 | `system-ui, sans-serif` |
| `--font-mono` | IBM Plex Mono | 400, 500 | `ui-monospace, monospace` |

- The prototype requests Funnel Display 400/500/700 from Google Fonts but never uses them. Ship only the faces listed above.
- `HANDOFF.md` mentions "500 for sub-heads". The code uses 600 for every display element, so production should follow the code.
- Self-host the `woff2` files (via `@fontsource/*` if those packages exist for Funnel; otherwise use the OFL files from Google Fonts). Use `font-display: swap` and preload Funnel Display 600 plus Funnel Sans 400.
- Body text uses `-webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale`.
- Numbers that change (counts, flows) use `font-variant-numeric: tabular-nums`.

### 1.2 Type scale
| Role | Family / weight | Size | Line height | Tracking | Colour | Extra |
|---|---|---|---|---|---|---|
| Hero H1 | Display 600 | `clamp(60px, 9.4vw, 156px)` | 0.90 | −0.048em | ink-1 | Hard line break after "See the" |
| "unseen" | inherits H1 | — | — | — | scan-line fill | §1.3 |
| CTA H2 (Studio) | Display 600 | `clamp(50px, 7.4vw, 124px)` | 0.92 | −0.048em | ink-1 | `text-wrap: balance` |
| Section H2 | Display 600 | `clamp(46px, 6.2vw, 100px)` | 0.94 | −0.044em | ink-1 | `text-wrap: balance` |
| Mobile menu link | Display 600 | 34px | — | −0.03em | ink-1 | 8px padding, bottom border .08 |
| Movement stage title | Display 600 | `clamp(28px, 2.6vw, 38px)` | — | −0.03em | ink-1 | |
| Blind Spots stage title | Display 600 | `clamp(26px, 2.4vw, 34px)` | — | −0.03em | ink-1 | |
| Principle term | Display 600 | `clamp(24px, 2.2vw, 32px)` | — | −0.025em | ink-1 | |
| Visibility count | Display 600 | 96px (`of 6 roads` 32px ink-3) | 1 | −0.04em | ink-1 / amber / coral | tabular |
| Status headline | Display 600 | 24px | — | −0.02em | status colour | role=status |
| Lens tag value | Display 600 | 28px (SVG units) | — | −0.02em | status colour | |
| Lens counter | Display 600 | 22px | — | −0.02em | ink-1 / amber | |
| Hero lede | Sans 400 | `clamp(18px, 1.55vw, 22px)` | 1.45 | — | `#C9C3BA` | max 30ch, pretty |
| Section lede | Sans 400 | `clamp(17px, 1.35vw, 20px)` | 1.55 | — | ink-2 | pretty |
| Body / stage body | Sans 400 | 17px | 1.55 | — | ink-2 | max 40ch (Blind Spots), 36ch (Movement) |
| Explanation | Sans 400 | 16px | 1.55 | — | ink-2 | |
| Nav link | Sans 500 | 15px | — | −0.005em | ink-2 → ink-1 | |
| Footer link | Sans 400 | 15px | — | — | ink-2 → ink-1 | |
| Small UI / legends | Sans 400 | 13–14px | 1.45 | — | ink-2 | |
| Hero eyebrow | Mono 400 | 12px | — | 0.16em | ink-2 | uppercase + 48×1 rule (.35) |
| Section kicker | Mono 400 | 12px | — | 0.14em | ink-3 (number ink-1) | uppercase + 40×1 rule (.25) |
| Panel rail label | Mono 400 | 11px | — | 0.10em | ink-3 | uppercase |
| Equations / stage lines | Mono 400 | 12–13px | 1.7–1.9 | — | per status | `white-space: pre(-wrap)` |
| Formula (principles) | Mono 400 | 15px | — | — | ink-1 | right-aligned, nowrap |
| Matrix | Mono 400 | 15px (headers 13px) | — | — | see §5.9 | |

Raise the prototype's 10px mono labels to 11px in production (AUDIT D-A7).

### 1.3 The "unseen" scan-line treatment
```css
background: repeating-linear-gradient(180deg, #F4F0EB 0 3px, rgba(244,240,235,.3) 3px 6px);
-webkit-background-clip: text; background-clip: text;
-webkit-text-fill-color: transparent; color: transparent;
```
It is static. It means "partially observed" and has no animation in the approved design. Forced-colours mode was verified to keep it readable. Add `@media (forced-colors: active) { color: CanvasText; -webkit-text-fill-color: CanvasText; background: none; }` as a safeguard.

## 2. Colour tokens
| Token | Value | Use | Contrast on bg-0 (computed) |
|---|---|---|---|
| `--bg-0` | `#0B0B0D` | Page; Blind Spots, Experiment, Foundations, Studio sections | — |
| `--bg-1` | `#111114` | Alternate sections (Movement, Lens, Footer) | — |
| `--bg-2` | `#17171B` | Raised: Companion dock | — |
| `--surface` | `#0E0E11` | Diagram frames, stage-text strips | — |
| `--ink-1` | `#F4F0EB` | Primary text, primary button bg, focus contrast | 17.3:1 |
| `--ink-2` | `#B8B2AA` | Secondary text | 9.4:1 |
| `--ink-3` | `#8C877F` | Labels, metadata | 5.5:1 (5.0:1 on bg-2) |
| `--ink-lede` | `#C9C3BA` | Hero lede only (not in `HANDOFF.md`) | 11.2:1 |
| `--coral` | `#FF7A64` | Brand surface line, focus outline, `::selection`, sensor offline, conflict, "synthetic" marker | 7.7:1 |
| `--green` | `#86FF9A` | Measured **and** determined/inferred flow only | 15.7:1 |
| `--amber` | `#FFC857` | Unresolved only | 12.8:1 |
| `--white` | `#FFFFFF` | Hover state of ink-1 buttons and links | — |

Hairline alphas of ink-1 (`rgba(244,240,235,α)`):
- .06: section top borders
- .07–.08: inner dividers
- .10: rails
- .12: frames
- .14: stage/tab dividers and main frames
- .20–.24: tool-button borders
- .28–.34: secondary-button and Menu borders
- dashed .22–.45: placeholder frames and editable input

**Analytical colour rules (mandatory):**
- Green, amber and coral encode solver status. Do not use them decoratively. Coral is the one exception: it is also the brand accent, the focus ring and the selection colour.
- Measured and inferred roads share green. They differ by stroke weight and opacity (measured w3 at op 1; inferred w2.5 at op .75), by the sensor square, and by text labels in the table and tags. Colour alone never carries status: unresolved roads are dashed and show "?", conflicts carry the word "Conflicting", and so on.

### 2.1 Scene materials (non-semantic)
| Value | Where |
|---|---|
| `#141418` | 3D foundation plate (with 40px grid of .035 lines) |
| `#0E0E11`, `#101013` | Plate sides |
| `#222228` | Asphalt bed, Movement stage (stroke 24) |
| `#1C1C21` | Asphalt bed, Experiment (16) and Lens reveal (22) |
| `#1D1D22`, `#17171B` | Junction pillar sides |
| `#26262C` / `#3A3A42` | Pillar top, normal / related ("hot") |
| `#16161B` | Lens city ground and carved streets |
| `#25252B`, `#1C1C21`, `#202026` | Lens city blocks (deterministic pattern, §5.8) |

Hero placeholder scene tints are `oklch(0.33 0.05 350 / .9)` (Tokyo), `oklch(0.33 0.05 195 / .9)` (Singapore), `oklch(0.35 0.06 65 / .9)` (Mumbai) and `oklch(0.33 0.04 255 / .9)` (New York). They are placeholders and disappear once video exists.

### 2.2 Road status styles (shared by every network visual)
| Status | Stroke | Width | Opacity | Dash | Vehicle dots |
|---|---|---|---|---|---|
| neutral | ink-1 | 2 | .5 | — | no |
| measured | green | 3 | 1 | — | yes |
| inferred | green | 2.5 | .75 | — | yes |
| synthetic | green | 3 | 1 | — | yes |
| unresolved | amber | 2.5 | 1 | `6 7` | **never** |
| selected | ink-1 | 4 | 1 | — | yes if determined |
| dim | ink-1 | 2 | .14 | — | no |
| conflict | coral | 2.5 | 1 | — | no |

- **States added by the engine** (DECISIONS D3.1), reusing existing styles with no new visual language:
  - *Forced by non-negativity*: the `unresolved` style with the forced value (for example `0`) as its label instead of "?".
  - *Negative or over-capacity (inferred or measured)*: the `conflict` style, with the value shown in coral.
  - *Inconsistent*: measured roads use `conflict`; all other roads are `unresolved` with "?".
- In the Lens, all widths are 5 (7 when locked) and the unresolved dash is `10 10`.
- Vehicle dots are an ink-1 stroke of width 4–5, `stroke-dasharray: 0.01 18`, round caps, opacity .85–.9.
- Labels take the status colour (selected = ink-1, neutral = ink-2).
- Production needs one exported `ROAD_STATUS_STYLE` map, used by all four visuals.

### 2.3 Sensor glyphs
| State | Square (18px) | Border | Other |
|---|---|---|---|
| Online | green fill | green 1.5 solid | — |
| Offline | bg fill | coral 1.5 solid | "×" glyph (coral, mono 12) |
| Suggested | transparent | ink-2 1.5 **dashed** | pulsing ring (§MOTION) |
| Placed, waiting | transparent | ink-1 1.5 dashed | blink |
| Synthetic reading | ink-1 fill | ink-1 solid | — |

On the Experiment diagram, sensors are 44×44 hit targets. On the 3D stage they are posts 44 units high with a head.

## 3. Brand: Horizon symbol and FLUX wordmark (final, do not alter)
- **Symbol "Horizon"** (100-unit grid):
  - Head: circle r34 centred (50,51), cut by a chord at y=67.
  - Eye: r5.5 at (64,41), cut out with `evenodd`.
  - Coral surface bar: 84×10, r5, at (8,73).
  - Path data lives in `assets/brand/flux-brand.js` (`FLUX_SYMBOL`). Coral appears **only** on the surface bar. Minimum size 16px.
- **Wordmark**: custom uppercase "FLUX" on a 326×100 viewBox.
  - Monoline 20-unit stroke, butt caps, miter joins, F middle arm 8 units shorter than the top arm.
  - U bowl is a true semicircle. X is clipped flat top and bottom.
  - Path data: `FLUX_WORDMARK`. The supplied SVGs are **stroke-based**; an outlined version is still owed (see ASSET_MANIFEST).
- **Lockup**: bottom-aligned on the symbol's coral line.

  | Placement | Symbol | Wordmark height | Wordmark bottom offset | Gap |
  |---|---|---|---|---|
  | Nav | 34px | 18px | 6px | 8px |
  | Footer | 52px | 28px | 9px | 12px |

- **Variants**: `-light` (ink-1 on dark) is used everywhere on the landing page. `-dark` (#0B0B0D) is for light backgrounds. The favicon is a 64px tile, `#0B0B0D`, r14, with the symbol scaled 0.54.
- Production should render the marks as React components (inline SVG from `flux-brand.js`) using `currentColor` for the head and wordmark and `--coral` for the bar. This fixes forced-colours visibility (AUDIT D-A6). The accessible name is "FLUX home" on the nav link and `role="img" aria-label="FLUX"` in the footer.
- The standalone brand SVGs keep their embedded C2PA provenance in production copies (DECISIONS D7).
- The **cat is not the logo**. It survives only as the temporary mascot placeholder (`assets/flux-cat-light.png`).

## 4. Layout, spacing and borders
- Spacing scale: `4 8 12 16 20 24 32 40 48 64 80 96 128 168`.
- Container: `max-width: 1440px; margin: 0 auto; padding-inline: clamp(20px, 4vw, 64px)`.
- Section padding (top / bottom):
  - Blind Spots: `clamp(96px,13vw,184px) / clamp(64px,8vw,120px)`
  - Movement: `clamp(96px,12vw,168px) / clamp(64px,8vw,120px)`
  - Experiment, Lens, Foundations: `clamp(96px,12vw,168px)` both
  - Studio: `clamp(96px,12vw,168px) / clamp(72px,8vw,120px)`
  - Footer: `clamp(64px,8vw,104px) / 36px`
- Section header: kicker, then H2 32px below, beside the lede in a wrapping flex row (`gap: 24px 64px; align-items: flex-end; justify-content: space-between`). The H2 has `flex: 1 1 480–640px`; the lede has `flex: 0 1 380–460px`.
- **Radius**: 3px on buttons, inputs and the Menu button. Frames have 0. **No pills.** The only round controls are the hero play button (40px circle), node circles and pulse rings.
- **Frames**: 1px solid ink-1 at .12–.14 on `--surface` or bg-0. Rails inside frames use padding 14px 18–20px with a .08–.10 divider.
- Placeholder frames use 1px **dashed** .14–.25 with 18px corner brackets (MascotStage).
- Fixed nav height: 80px at top on wide screens, 64px when scrolled or narrow. Sticky offsets must clear 64px.

## 5. Component specifications
### 5.1 SiteNav
- Fixed, `z-index: 50`.
- Background transparent → `rgba(11,11,13,.96)` once scrolled past 40px or when the menu is open. Bottom border alpha 0 → .10.
- Transitions: `background .35s, border-color .35s, height .35s`.
- Items, in order: Studio, Technology, Discover, About. Gap 36px.
- The active item shows a 5×5 coral square before its label (opacity 0/1, .3s) and `aria-current`. Section → item mapping: technology/xray/foundations → Technology; discover → Discover; studio → Studio; about → About.
- CTA "Open Studio ↗": 40px tall, ink-1 background.
- Below 900px the items are replaced by a "Menu"/"Close" button (mono 12 uppercase, .1em, 40px, border .28). It opens a full-width panel at `top: 64px` with 34px display links and a 52px-tall CTA.

### 5.2 Buttons
| Variant | Height | Padding | Type | Visuals | Hover |
|---|---|---|---|---|---|
| Primary | 52 | 0 24 | 16/600, −0.01em | bg ink-1, text bg-0, r3, trailing arrow `→`/`↗` aria-hidden | bg #FFF |
| Secondary | 52 | 0 20–22 | 16/500 | border .30–.34, bg `rgba(11,11,13,.2)` | border ink-1, bg .06 |
| Nav CTA | 40 | 0 16 | 14/600 | as primary | as primary |
| Panel action | 40–44 | 0 14–18 | 14–15 | primary or outline .24 | border ink-1 |
| Tool / toggle | 34–38 square | — | mono 11–12 | outline .20–.22. Pressed = bg ink-1, text bg-0, `aria-pressed` | border ink-1 |
| Segmented (Lens sensors) | 38 | 0 14 | 14 | shared border .22, r3, overflow hidden; selected = ink-1 fill; 8px status dot | — |

Focus is a global `:focus-visible { outline: 2px solid #FF7A64; outline-offset: 3px }`.

### 5.3 Hero
- Section: `height: 100svh; min-height: 680px; max-height: 1200px; overflow: hidden; isolation: isolate`.
- Layers in z order: HeroMedia 0, HeroScrim 1, MascotStage 2, HeroContent 3, HeroControls 4. Details are in MEDIA_INTEGRATION.
- Scrim, exactly:
  ```
  linear-gradient(90deg, rgba(11,11,13,.88) 0%, rgba(11,11,13,.55) 38%, transparent 68%),
  linear-gradient(0deg, rgba(11,11,13,.95) 0%, transparent 34%),
  linear-gradient(180deg, rgba(11,11,13,.7) 0%, transparent 18%)
  ```
- Content sits bottom-left, max 880px, with bottom padding `clamp(132px,17vh,180px)`. Spacing: eyebrow → H1 26px, → lede 30px, → buttons 38px (gap 12).
- Controls bar (padding-bottom 28px):
  - Play button: 40px circle.
  - Scene group: max 560px, 4 equal columns, gap `clamp(8px,1.4vw,20px)`. Each scene shows a mono number, the city name (14/500) and a 1px progress track (.2) with an ink-1 fill using `scaleX`.
  - "Scroll" link (wide screens only) with a 1×40 animated line.

### 5.4 ScrollStory (shared by Blind Spots and Movement)
- Grid columns: Blind Spots `5fr / 7fr`; Movement `4fr / 8fr`. Gap `clamp(32px,5vw,88px)` and `clamp(32px,4vw,64px)` respectively.
- Stage blocks: `min-height: 62vh` (52vh narrow), vertically centred.
- Blind Spots stage: a button with a top border .14, 40px number column and 22px padding.
- Movement stage: a button with a 1px left rail .14 and a 2px ink-1 indicator scaled by `scaleY(0|1)` (.5s ease-out-expo).
- Sticky visual:
  - Blind Spots: `top: max(104px, 50vh − 250px)`
  - Movement: `top: max(84px, 50vh − 350px)`, height `min(720px, 100vh − 112px)`
  - Narrow screens: `top: 64px`, `order: −1`, height `min(460px, 62vh)`, and the visual must pin (AUDIT D-R1).
- Below the Blind Spots diagram are three 2px progress segments (ink-1 when reached, .14 otherwise).

### 5.5 Blind Spots diagram
- SVG viewBox 720×420 with 12 nodes and 17 edges (`BSN`/`BSE` in the source).
- The header rail reads "Illustrative network · {stage}" plus a caption.
- Legend: Measured (10px green square), Junction · in = out (10px ring), Derivable (18×2 green .6), Cannot be determined (18px dashed amber). Each legend item's opacity follows the stage.
- Per-stage styles are listed in MOTION_SPEC §3.1.

### 5.6 ModelStage3D (Movement)
- Frame: bg-0, border .12. The header rail reads "Synthetic network · 3 corridors" on the left and "{nn} {Stage} · {tag}" on the right.
- Viewport: `perspective: 1700px; perspective-origin: 50% 40%`. The 800×420 scene sits at 50% / 57%.
- Stage-text strip: surface background, mono 12/1.7, `aria-live="polite"`, three lines.
- Toolbar:
  - ↺ ↻ (34px) and "Reset view".
  - On the right: "ROAD" label plus six 34px road buttons (`aria-pressed`).
- A hint reads "Drag to rotate · tap a road" (mono, bottom-right).
- The inspect card is 230px wide, bg-0 with border .5. It holds a kicker (mono 10 → use 11), title 15/600, body 13/1.45 and value mono 13 in the status colour. It sits on a 64-unit vertical leader line.

### 5.7 BlindCityExperiment
- Frame: border .14 on surface.
- Rail: "Blind City · three-corridor network" with a 6px coral square and "Synthetic demonstration · not live data".
- Step tracker: `<ol>` with 4 equal columns. Each step has a 2px top bar (current = ink-1, done = green .6), "nn · now/done" and a title (15/600). Future steps sit at opacity .45.
- Body: a wrapping flex row.
  - Diagram column: `flex: 1.7 1 560px`. 800/420 aspect ratio, padding 24px.
  - Visibility aside: `flex: 1 1 340px`, left border.
- Diagram:
  - In/out stubs: green 3px with "900 in" / "900 out" labels (mono 12, ink-2).
  - Each road: a 16px asphalt bed, the status stroke and the dots.
  - Labels: mono 15. Node circles: r7.
- Pair caption: mono 13, below the diagram, `aria-live`.
- Visibility aside:
  - Label, count (§1.2) and 6 bars (6px tall, 4px gap). Bar colours: green when determined; `rgba(255,200,87,.3)` when blind or bad; .12 otherwise.
  - Status row with a 12px braille spinner slot, then the explanation.
  - Optional Suggestion block: dashed 8px icon, text and a 44px primary button.
  - Footer actions: "Replay experiment" / "Playing…" and "Reset".
- Reading form:
  - Title 14/600, label 13.
  - Dashed input field 40px tall with a "veh/h" suffix, plus the "Send reading" primary button.
  - Help text 12 (ink-3, coral on error) and an underlined "Remove sensor" link.
  - On narrow screens it must render inline (AUDIT D-R4).
- Disclosure ("How does this work?" + "View mathematical evidence", `+`/`−`) opens a 3-column `auto-fit minmax(280px,1fr)` grid: Equations · rank, Road values table, Why.

### 5.8 FluxLens
- Frame: border .14, bg-0, `overflow: hidden`.
- SVG viewBox 1200×600, `preserveAspectRatio="xMidYMid slice"`. Height `auto` on wide screens, 440px on narrow.
- The network is drawn at `translate(100 37.5) scale(1.25)` (`toStage`).
- Surface layer:
  - Ground `#16161B`.
  - Blocks: a 21×11 grid with `x = gx·58 − 8`, `y = gy·56 − 6`, `w = 44 + (h%3)·4`, `h = 40 + ((gx+gy)%3)·4`, where `h = (gx·13 + gy·7) % 5` picks the fill.
  - Roads are carved out as 24-unit strokes of `#16161B`.
- Reveal layer (clipped to the lens circle):
  - bg-0 ground with block outlines (.07).
  - Inside a parallax group: the network with status styles, mono 20 labels, r9 nodes and 18-unit sensors.
- Ring:
  - Shadow circle at r+9, stroke 18, `rgba(0,0,0,.45)`.
  - Ink-1 ring of width 2 with 4 ticks (±10 around r).
  - A 236×88 readout tag on a 45° leader. It flips left when x > 820 and below when y < 240.
- Overlays:
  - Top-left "FLUX sees N of 6 roads" chip.
  - Bottom-centre hint chip.
- Controls row (wraps, gap 14px 32px):
  - Sensors segmented toggle.
  - "Look at" ×4.
  - Lens S/M/L.
  - A dashed "Focus here · move with ← ↑ → ↓" keyboard target, pushed right.
- Lens radius: S 110, M 150, L 200, ×0.8 below 700px.

### 5.9 Foundations and IncidenceMatrix
- Principles list: rows with top/bottom borders and 28px padding. Columns are number (40px), term (`1 1 220px`), body (`2 1 360px`) and formula (`1 1 200px`, right-aligned).
- Matrix table: mono 15.
  - Column headers are buttons (56×44, bottom border .2). Row headers are buttons (52×48). Cells are 56×48.
  - Non-zero cells are ink-1; zeros are .28. Signs display as `+1`, `−1`, `0`.
  - The `b` column has a left border .2.
  - Hover or focus on a row or column highlights it (bg .06; non-zero cells turn green) and updates an `aria-live` caption.
- Three-up legend, `auto-fit minmax(260px,1fr)`:
  - **Can be calculated**: green square.
  - **Remains unknown**: amber dashed rule.
  - **Doesn't add up**: coral outlined square.

### 5.10 StudioCTA, SiteFooter, CompanionDock
- **StudioCTA**: H2 plus a 380px column holding the lede, primary "Open Studio ↗" and outline "Read the methodology".
- **StudioPreview**: `aspect-ratio: 16/8; min-height: 280px`, diagonal-hatch placeholder (135°, 1px at .03 per 13px).
- **Footer** (bg-1):
  - Lockup and description on the left (max 460px).
  - Three link columns: Product, Research, About.
  - Bottom bar (mono 12, ink-3): "PS-08 · City Traffic Flow Solver · Polaris School of Technology" / "All demonstration data is synthetic" / "© 2026 FLUX".
- **CompanionDock**:
  - Fixed at right 20 / bottom 20, 300px wide, bg-2, border .14, `z-index: 40`.
  - Contents: a 52px dashed icon box, a "Guide" label, 14px hint text and a × dismiss button (28px).
  - Shown only when the viewport is ≥ 760px and the user has scrolled past the hero.
  - It must not cover controls (AUDIT D-R2).

## 6. Responsive breakpoints
| Width | Behaviour |
|---|---|
| ≥ 900 | Wide layout: inline nav, two-column scroll stories, sticky offsets as in §5.4, Lens height auto, "Scroll" affordance visible |
| < 900 | Menu button; single-column stories with the visual first, pinned at 64px; Movement stage `min(460px, 62vh)`; Lens 440px |
| ≥ 760 | Companion dock allowed |
| < 700 | Mobile mascot (130px wide); Lens radius × 0.8; Lens hint "Tap or drag sideways to move the lens" |

Elsewhere the layout relies on wrapping flex with `flex-basis` and on `clamp()`. Keep that approach; do not add extra breakpoints except where the AUDIT fixes need one (reading form ≤ 600px; scene labels ≤ 600px).

## 7. Accessibility requirements
- WCAG 2.2 AA. All token text pairs pass. The lowest is ink-3 on bg-2 at 5.0:1. Use ink-3 only for labels ≥ 11px.
- Set `<html lang="en">`. Use one `<h1>` and one `<h2>` per section, in order.
- Keyboard:
  - Every pointer interaction has a keyboard path: road picker, rotate and reset buttons, Lens "Look at" buttons, the Lens arrow-key target, sensor buttons, matrix header buttons.
  - Visible coral focus ring.
  - Skip link to `#blind-spots`.
- Stage lists use buttons with `aria-current="step"`, not a fake tablist (AUDIT D-A2).
- The mobile menu closes on Escape, moves focus in and back, and makes the page behind it inert.
- Live regions cover stage text, experiment status (`role="status"`), the pair caption, the Lens counter plus a throttled lock readout, and the matrix caption. Keep the Companion dock quiet (AUDIT D-A8).
- Touch targets are ≥ 44px for primary interactions (sensors, CTAs). Tool buttons at 34–38px meet WCAG 2.2's 24px minimum.
- Motion: honour `prefers-reduced-motion` (MOTION_SPEC §9). The hero has a pause control and autoplay is off under reduced motion.
- Colour is never the only signal (dash, "?", words, icons). Add forced-colours rules for brand marks, scan-line text and status strokes.
- Every synthetic value is labelled synthetic.
