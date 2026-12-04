# FLUX landing page — handoff notes

Prototype: `FLUX Landing.dc.html` (v2 refinement). Previous approved version kept as `FLUX Landing v1.dc.html`. Target stack: React + TypeScript + Vite + Motion + React Three Fiber.

## Typography
| Role | Family | Weights | Licence | Fallback |
|---|---|---|---|---|
| Display / headlines | Funnel Display | 600 (500 for sub-heads) | SIL OFL 1.1 (Google Fonts) | system-ui, sans-serif |
| Body / UI | Funnel Sans | 400, 500, 600 | SIL OFL 1.1 | system-ui, sans-serif |
| Data, equations, labels | IBM Plex Mono | 400, 500 | SIL OFL 1.1 | ui-monospace, monospace |

Funnel Display's soft terminals sit next to the rounded FLUX wordmark without imitating it; Funnel Sans keeps the same skeleton at reading sizes. Self-host via `@fontsource` in production.

- Display: `clamp(60px, 9.4vw, 156px)` / 0.90 / −0.048em (hero H1)
- H2: `clamp(46px, 6.2vw, 100px)` / 0.94 / −0.044em
- H3: 24–34px / 600 / −0.02 to −0.03em
- Lede: `clamp(17px, 1.35vw, 20px)` / 1.55
- Body: 15–17px / 1.5–1.6
- Label (mono): 11–12px, uppercase, +0.08 to +0.16em

Headline treatment: “unseen” uses a scan-line text fill (partially observed) — `background-clip: text` on a 3px/6px repeating gradient.

## Colour tokens
```
--bg-0      #0B0B0D   page
--bg-1      #111114   alternate section
--bg-2      #17171B   raised (companion dock)
--surface   #0E0E11   diagram frames
--ink-1     #F4F0EB   primary text
--ink-2     #B8B2AA   secondary text (≈9:1 on bg-0)
--ink-3     #8C877F   labels (≈5.4:1 on bg-0)
--line      rgba(244,240,235,.10–.14)
--coral     #FF7A64   brand accent, sensor offline, conflicts
--green     #86FF9A   measured / determined flow only
--amber     #FFC857   unresolved only
```
Analytical colours never appear decoratively.

## Spacing, radius, motion
- Spacing scale: 4 8 12 16 20 24 32 40 48 64 80 96 128 168
- Container: max 1440px, gutter `clamp(20px, 4vw, 64px)`; section padding `clamp(96px, 12vw, 168px)`
- Radius: 3px on buttons/inputs, 0 on frames. No pills.
- Easing: `cubic-bezier(.2,.7,.2,1)`, 400–700ms. Flow ticks: dash-offset loop 1.6s. Solver spinner: braille frames at 80ms (ref 07).
- `prefers-reduced-motion`: all animation off, hero autoplay off.

## Brand identity (v4 — current)
Directions evaluated internally this pass: (1) "Visor": a disc with a horizontal slot and coral lens. Rejected because it reads as a toggle switch. (2) "Flow ligature": L and U sharing one continuous stroke. Rejected because "LU" reads as "W". (3) "Horizon": selected.

**Symbol, "Horizon".** A round head rising above a coral line, with one eye glancing up and to the right. The line is the surface of the city (what is measured); the shape peeking over it is what FLUX finds underneath. Cute through posture rather than features: one eye, no mouth, no limbs.
- Geometry (100 grid): circle r34 centred at (50,51), cut by a chord at y=67; eye r5.5 at (64,41), cut out (evenodd, so the background shows through); coral surface bar 84×10 r5 at y=73, a 6-unit gap below the head. The visible content spans y 17–83.
- Coral is used only for the surface line.
- Files (`assets/brand/`): `flux-symbol-light.svg` (for dark backgrounds), `flux-symbol-dark.svg` (for light), `flux-favicon.svg` (64px tile, r14), `flux-brand.js` (path data for React/R3F; the future mascot can inherit the head and eye proportions).
- Minimum size 16px.

**Wordmark.** Custom uppercase "FLUX". Monoline 20-unit stroke on a 100-unit cap height, flat terminals, miter corners. The F's middle arm is 8 units shorter than the top arm. The L foot is tight to the U. The U's bowl is a true semicircle, the symbol's head turned upside down, which is the link between the two. The X is clipped flat top and bottom. Optical spacing: F→L 18, L→U 22, U→X 10 (X opens in the middle). Files: `flux-wordmark-light.svg` / `-dark.svg` (viewBox 326×100). Outline the strokes before final export.

**Lockup.** Bottom-aligned on the symbol's coral line. Wordmark cap height = 0.53 × the symbol box. Nav: 34px symbol, 18px wordmark, 6px baseline offset, 8px gap. Footer: 52 / 28 / 9 / 12.

**Typography.** Unchanged (Funnel Display / Funnel Sans / IBM Plex Mono). The constructed wordmark sits between the soft Funnel Display headlines and the mono labels, so no type change was needed.

The 3D mascot placeholder and companion dock still use the previous cat until the mascot's relationship to the new identity is decided.

## Components
SiteNav · BrandLockup (FluxSymbol + FluxWordmark) · Hero (HeroMedia, HeroScrim, MascotStage, HeroContent, HeroControls) · BlindSpots + ScrollStory · HowItWorks + ScrollStory + ModelStage3D · BlindCityExperiment (StepTracker, CorridorDiagram, SensorToggle, SuggestionPanel, ReadingPopover, VisibilityMeter, MathEvidence disclosure) · FluxLens · Foundations + IncidenceMatrix · StudioCTA + StudioPreview · SiteFooter · CompanionDock

## Media layers (replace independently)
1. `HeroMedia` — `<video muted playsinline loop>` per scene + poster; crossfade 1.2s. Scenes: Tokyo, Singapore, Mumbai, New York (7s each, progress bars under scene buttons).
2. `HeroScrim` — contrast gradients only; keep regardless of footage.
3. `MascotStage` — R3F `<Canvas>`, bottom-right, 4:5 box, ¾ rear view watching the video. Idle: blink, ear flick, head turn, tail sway.
4. `HeroContent` — DOM text, never baked into video.
5. `HeroControls` — play/pause, scene select, scroll affordance.

Mascot journey: hero → perch above the Blind Spots diagram (scroll-linked jump) → `CompanionDock` (bottom-right, section-aware hints) → final perch on the Studio preview frame. Mobile < 760px: static cat, no dock.

## Experiment fixture (synthetic)
Total 900 veh/h. North 260 (sensor n1), central 340 (sensor c1), south 300.
- Baseline: rank 6 → 6/6 determined.
- Central off: rank 5 → 2/6, `c1 + s1 = 640`.
- Synthetic s1 = 300: rank 6 → 6/6, c inferred 340.
- Extra readings that break conservation show an inconsistent residual; negative implied flow shows infeasible.

## Routes
Open Studio → `/studio` (next phase; prototype shows a note). Watch Demo → scrolls to the experiment and runs the guided sequence until a demo video exists.

## Scroll choreography (v2)
State is split: **scroll-stage controller** (`updateScroll`, rAF-throttled) → **stage index** per story (`bs`, `step`) → **view models** (pure functions of state) → template.

- `ScrollStory` = 2-column grid. Left: one block per stage, `min-height: 62vh` (52vh mobile). Right: `position: sticky` panel. Sticky releases naturally when the grid ends; no pinning, no scroll hijacking, nothing extra after the last stage.
- Sticky offsets clear the fixed 64px nav: Blind Spots `top: max(104px, 50vh − 250px)`; Movement `top: max(84px, 50vh − 350px)`, height `min(720px, 100vh − 112px)`.
- Active stage = block whose centre is nearest the focus line (viewport centre; on mobile the midpoint between sticky panel bottom and viewport bottom).
- Stage text opacity is continuous: `0.3 + 0.7 × max(0, 1 − distance / (0.85 × blockHeight))`, written straight to the DOM so scrolling never re-renders. Fully reversible.
- Clicking a stage scrolls it to the focus line, so manual and scroll selection stay in sync.
- Mobile < 900px: single column, sticky visual first (`order: −1`), pinned under the nav.
- Production: `useScroll` + `useTransform` (Motion) per stage block; `useMotionValueEvent` for the active index.

## Movement, understood — spatial stage
Prototype is CSS 3D (preserve-3d), not WebGL. Scene = 800×420 graph on a graphite plate (grid hairlines, 20px extruded edges). Roads = asphalt bed + status line + moving vehicle dots (speed ∝ flow). Junctions = extruded blocks. Sensors = posts with heads. Labels are billboards (inverse camera rotation).
| Stage | Camera (rotX / rotZ / scale) | What changes |
|---|---|---|
| Model | 58 / −32 / 0.90 | roads draw in (stagger 120ms), junction blocks rise 2→26px |
| Solve | 54 / −22 / 0.94 | lines turn green, vehicle dots flow, values appear |
| Inspect | 50 / −16 / 1.20 + pan to road | selected road bright, other corridors dim, its junctions rise to 40px, contextual card on a leader line |
| Discover | 60 / −40 / 0.90 | c1 sensor offline (coral), central + south amber dashed, pulsing slot "Add a sensor here" |
Interaction: drag rotates (±55° Z, −20/+16° X; touch is horizontal only via `touch-action: pan-y` so vertical page scroll is never blocked), ↺ ↻ buttons, Reset view, road picker, tap a road. Camera eases 1.1s `cubic-bezier(.2,.7,.2,1)`, none while dragging.
Production (R3F): `<Canvas>` with orthographic-ish `PerspectiveCamera` fov 30; extruded `Shape` roads, `RoundedBox` junctions, `MeshStandardMaterial` graphite (#141418, roughness .9), one key + rim light, no bloom. Camera targets per stage via `@react-three/drei` `CameraControls`, limited azimuth/polar, wheel disabled. Vehicles = instanced spheres sampled along `CatmullRomCurve3`. DOM fallback = this CSS version (reduced motion / no WebGL).

## Blind City — interaction states
full → (tap central or north sensor) blind → suggestion → (Add a sensor) sensor placed, blinking "waiting" → (Send reading) restored.
- Visibility meter = determined roads / 6, never a guessed value. Unknown roads: amber dashed, "?", no vehicle dots; a caption states the real relationship ("central + south = 640 veh/h together · split unknown").
- Placing a sensor alone changes nothing; only a supplied (synthetic) reading does.
- Readings that break the 900 total → "These readings don't agree" + residual; negative implied flow → infeasible.
- Replay runs: reset → central off (1.8s) → sensor placed (4.2s) → reading 300 (6.0s).
- "How does this work?" disclosure holds equations, rank, road table and rationale; collapsed by default.

## The Lens (section 04, v3) — replaces X-Ray
Concept: the city surface (block plan, streets carved out, no data) fills a 2:1 stage. A circular lens follows the cursor (eased at 0.16 per frame) and reveals what FLUX sees underneath: flows with moving vehicles, values, junctions and sensors. The revealed layer has a small counter-parallax (3.5%) so it reads as sitting below the surface.
- **Lock-on:** each frame the lens centre is tested against 32 samples per road and the five junctions. The readout tag on the ring shows corridor, value and how it is known ("Measured by a sensor" / "Worked out, never measured"); junctions show "In = out" with throughput.
- **Sensors toggle:** "Central sensor offline" turns central and south amber with "?", the counter drops to 2 of 6, and the tag says the road "shares 640 veh/h" with its partner. Same numbers as the experiment.
- **Idle:** before any interaction the lens drifts on a Lissajous path so the section explains itself. Any pointer, key or button stops it. Reduced motion: no drift, no easing, no vehicle dots.
- **Controls:** Look at (North, Central, South road, Junction C), lens size S/M/L (110/150/200 units), a keyboard target that moves the lens with arrow keys. Touch: tap to place, drag sideways to move (`touch-action: pan-y` keeps vertical scrolling).
- **Implementation:** one SVG (viewBox 1200×600, `preserveAspectRatio: slice`), a `clipPath` circle updated by ref (no React re-render per frame), and a state update only when the locked entity changes. Production: same structure in React; optionally render the reveal layer in R3F with a stencil/portal for real depth.

## Known prototype limitations
- 3D stage uses CSS transforms; depth sorting of intersecting planes is approximate.
- Screenshot tools may not render `position: sticky` or SVG text faithfully; check in a real browser.
