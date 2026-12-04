# FLUX Studio: production handoff

**Status:** the visual direction is approved for implementation. Reproduce what you see in `FLUX Studio.dc.html`; do not redesign it.
**Target stack:** React + TypeScript + Vite. The prototype's three.js city is replaced by **MapLibre GL + OpenStreetMap vector tiles + deck.gl**. The existing **FLUX mathematical engine** replaces `studio/solver.js`.
**Landing page:** unchanged. See `HANDOFF.md` (landing sections). Every "Open Studio" button links to Studio, and the Studio brand links back to the landing page.

---

## 1. Source map

| File | Role | Production fate |
|---|---|---|
| `FLUX Studio.dc.html` | Workspace shell: layout, panels, state, input, per-frame label placement | Port to React components (§4) |
| `studio/scene3d.js` | three.js city: terrain, streets, buildings, overlays, sensors, camera | **Replace** with MapLibre + deck.gl (§6). Keep it as the visual reference |
| `studio/harbourside.js` | Synthetic demo network (17 junctions, 22 roads, 4 sensors, 7 boundary flows) | Keep as a demo/tutorial fixture; real networks come from OSM (§7) |
| `studio/solver.js` | Prototype solver; its output shape is the UI contract | **Replace** with the engine behind the same contract (§5) |
| `assets/brand/*.svg` | Horizon symbol, wordmark, favicon | Use as-is |
| `support.js` | Prototype runtime only | Do not ship |
| `FLUX Studio v1.dc.html`, `studio/v1/`, `studio/renderer.js` | Superseded v1 prototype and three-corridor tutorial | Reference only |

Archive: the whole project downloads as one zip (`uploads/` holds the user's references).

---

## 2. Design tokens

### Colour
| Token | Value | Use |
|---|---|---|
| `bg` | `#0B0B0D` | Canvas, map background, fog target |
| `surface` | `rgba(14,14,17,0.95)` | Ledger and context panel |
| `surface-2` | `#111114` | Popovers, equation rows |
| `line` | `rgba(244,240,235,0.08 / 0.10 / 0.14 / 0.16)` | Dividers / panel border / control border / segmented border |
| `ink` | `#F4F0EB` | Primary text, selected tabs, white CTA |
| `ink-body` | `#D9D4CC` | Explanatory paragraphs in panels |
| `ink-2` | `#B8B2AA` | Secondary text |
| `ink-3` | `#8C877F` | Labels, kickers, "unsolved" road colour |
| `green` | `#86FF9A` | Measured / calculated / forced (determined) |
| `amber` | `#FFC857` | Unresolved |
| `coral` | `#FF7A64` | Conflict, infeasible, offline sensor, lost in blackout, focus ring, synthetic marker |

Status never relies on colour alone. Every status pairs a colour with a glyph and a line pattern:

| Status | Glyph | Line | Label |
|---|---|---|---|
| measured | ■ | solid | Measured |
| inferred | = | long dash (22 m period, 66 % on) | Calculated |
| forced | ≥0 | long dash | Forced to 0 |
| unresolved | ? | short dash, 11 m period, animated 7 m/s | Unresolved |
| conflict / infeasible | ! | solid / long dash, coral | Conflict / Infeasible |
| unsolved (Model) | · | thin, 55 % alpha | Not solved |

### Scene palette (match these when styling MapLibre)
- Land: `#131315` (low) to `#212124` (high).
- Contours: ink at 3.5 % alpha every 12 m; major contours at 7.5 % every 60 m.
- Shoreline: ink at 22 %.
- Water: `#0B0D0F`, with ripple highlights at 5 %.
- Asphalt: `#1C1C1F`. Curbs: +20 % ink. Lane lines: ink at 11 %, dashed 10 m. Centre line: ink at 14 %, solid.
- Buildings: walls `#141417`–`#202024` lit by one directional light (dir ≈ `[-0.45, 0.62, 0.64]`). Roofs one step darker than lit walls. Roof-edge rim: ink at 16 %. Floor bands every 3.6 m. Sparse lit windows: ink at 22 %, ~3 % of cells.
- Relief stipple: ink at 2–44 % alpha by slope lighting.
- Fog: distance 1,900 → 3,900 m, plus a radial fade at 1,250 → 1,850 m from the district centre, into `bg`.

### Typography
| Role | Font | Size / weight / tracking |
|---|---|---|
| Place title | Funnel Display | 46 / 400 / −0.035em, line-height 0.95 (compact: 34) |
| Panel title (road name) | Funnel Display | 28 / 500 / −0.025em |
| Mode-brief title | Funnel Display | 26 / 500 / −0.025em |
| Big value | Funnel Display | 44 / 500 / −0.035em, tabular-nums |
| Ledger number | Funnel Display | 52 / 500 (compact: 40); "/ 22" at 22 / ink-3 |
| Body | Funnel Sans | 14 / 400, line-height 1.55, `text-wrap: pretty` |
| UI labels, buttons | Funnel Sans | 13–14 / 500 |
| Kickers | IBM Plex Mono | 10–10.5 / 400, letter-spacing 0.14–0.16em, uppercase, ink-3 |
| Status header chip | IBM Plex Mono | 10 / 600 / 0.14em, dark text on status colour, height 20 |
| Road chips | IBM Plex Mono | 10.5, height 20 |
| District names | IBM Plex Mono | 10 / 0.32em, ink at 42 % (water names: ink-2 at 40 %) |

Google Fonts: Funnel Display 300–700, Funnel Sans 400–600, IBM Plex Mono 400–600. Self-host in production.

### Shape and motion
- Radius 3 px on buttons; 0 everywhere else. No glass, blur, gradients or glow beyond the soft line halo.
- Easing `cubic-bezier(.2,.7,.2,1)`: tab underline 350 ms; panel and hover transitions 200 ms.
- Camera follow is exponential: `1 − 0.0009^dt` per frame (about 0.8 s to settle).
- Grid patch fade: 12 % per frame.
- Sensor pulse: 1.67 s cycle, ring scales 1→4.2 and fades.

---

## 3. Layout (desktop ≥ 1200 × 760; compact below either)

```
┌ TopBar 56 ─ brand · STUDIO ───── 01 Model 02 Solve 03 Discover 04 Blackout ───── Layers ▾ [3D|Plan] ┐
│ PlaceTitle (L24 T74)                                                    ContextPanel (R16 T64)       │
│   PORT ARDEN — ■ SYNTHETIC NETWORK                                        352w (compact 316)          │
│   Harbourside                                                             max-h 100vh−128, scrolls    │
│   17 junctions · 22 roads · 4 of 4 sensors online                                                      │
│                                 [ full-bleed map / city ]                                               │
│ ObservabilityLedger (L16 B16)                 hint (B26, ≥1100 only)        CameraControls (R16 B16)  │
│   300w (compact 264)                                                        compass + − ↺ ↻ ◎ (34px) │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```
- **Scrims.** Top: `bg` at 92 % → 0 over the first 22 %. Bottom: 70 % → 0 over 16 %. Plus a radial vignette at 55 %.
- **Subject offset.** The map centre shifts left by 176 px (compact: 158) so the subject clears the context panel. In MapLibre, use `padding: { right: 352 }` on `flyTo` / `easeTo`. A 10 px upward bias is also applied.
- **Narrow layouts (< 900 px)** were out of scope this iteration. The offset is dropped; no mobile layout exists yet.

---

## 4. Components

| Component | Contents | Notes |
|---|---|---|
| `StudioBar` | Brand lockup (symbol 26 px + wordmark 14 px, bottom-aligned, gap 7), STUDIO kicker, `ModeTabs` (centred absolutely; 1 px underline animates `scaleX`), `LayersPopover` (5 switches), `ViewToggle` 3D/Plan | Mode tabs use `role="tablist"`; keys 1–4 |
| `PlaceTitle` | Kicker row with a coral synthetic marker, title, meta line | `pointer-events: none` |
| `ObservabilityLedger` | Kicker + tag (SOLVED / NOT SOLVED / WAS n/22); big count; one 16 px-tall cell per road, sorted by status; 3 filter rows (line sample, label, note, count); footer facts: rank, system, x ≥ 0 | Cell styles: solid = measured; striped green = calculated; outlined amber = unresolved (coral outline when lost). Hovered or selected cell grows 10→16 px. Rows toggle `focus` |
| `ContextPanel` → `RoadInspector` | Status chip + `ROAD id` + close; name; from → to · one-way · lanes; big value or "?"; **range bar** (unresolved only: track 0…max rounded to 250, hatched amber span, ticks at ¼ ½ ¾); explanation; **What is known** box (relation, amber); proof chips (sensors green, junctions neutral); **To resolve it** + "Show in Discover"; **Connected roads** grouped by junction (in/out, id, name, value or glyph, plus boundary flows); "Equations behind this road" disclosure | All row buttons hover-link to the map |
| `ContextPanel` → `ModeBrief` | Kicker, title, paragraph; rows per mode (§8); Blackout adds sensor switches with "Holds n roads: …" | Shown when nothing is selected |
| `CameraControls` | Compass (needle rotates with bearing), zoom ±, rotate ±0.3 rad, reset | |
| `WorldLabels` (DOM over the map) | `RoadChip`, `SensorFlag`, `CandidateTag`, `BoundaryTag`, `DistrictLabel`, `RoadFlag`, `CompanionAnchor`, `Connector` (SVG) | Positioned each frame (§6.4) |
| `Loading` | Symbol + mono status, fades out over 0.9 s | Shown until the map's first idle |

---

## 5. Engine contract (replace `solver.js`, keep this shape)

```ts
type Status = 'measured'|'inferred'|'forced'|'unresolved'|'conflict'|'infeasible'|'unsolved';
interface SolveResult {
  names: string[];                          // road ids, column order
  status: Status[]; value: (number|null)[]; // value only when determined
  range: ([number, number]|null)[];         // x ≥ 0 feasible interval for unresolved roads
  relation: (string|null)[];                // RREF row for unresolved roads, e.g. "SR3 − QS2 = -600"
  sourceLabels: (string[]|null)[];          // provenance: "Junction C2", "Sensor FA2 (synthetic)"
  rank: number; nullity: number; free: string[];
  consistent: boolean; conflicts: { residual: number; labels: string[] }[];
  feasible: boolean|null;
  equations: { kind:'junction'|'measure'; id:string; eq:string; coef:number[]; rhs:number }[];
  recommendations: { id:string; gain:number; gainIds:string[] }[]; // structural only, value-independent
  influence: Record<string, string[]>;      // road ids that lose determinacy if this measured road's sensor fails
  counts: { determined:number; measured:number; inferred:number; forced:number; unresolved:number; ... };
}
```
- **Input:** `{ nodes:[{id, inflow, outflow}], edges:[{id, from, to}], measurements:{ [roadId]: {value, active, synthetic} } }`.
- **Relation wording.** The UI rewrites relations with `humanRelation()` (in the shell): positive terms on one side, negative terms on the other, constant made positive. Example: `QS2 = SR3 + 600`.
- **Discover plan.** Group recommendations by identical `gainIds`, take one per group, and show its "reveals +n roads" tag. The brief's "N readings would resolve all" comes from a greedy loop: add the top recommendation as a placeholder measurement and re-solve. **Placeholders are never shown as values.**
- **Blackout.** `lost = determined with all sensors && !determined now`.
- **Honesty rules, non-negotiable:**
  - Never display ground truth.
  - Never display a value for an unresolved road; show its relation and range only.
  - Label synthetic readings.
  - Traffic dots are illustrative and appear only on determined roads.

---

## 6. Rendering in MapLibre + deck.gl

### 6.1 Base map (MapLibre style)
- **Source:** OSM vector tiles (OpenMapTiles schema via MapTiler/Protomaps, or self-hosted). Paint the style from §2's scene palette; hide every POI, label and icon except the ones listed below.
- **Terrain:** `raster-dem` (e.g. Terrarium or MapTiler terrain) with `map.setTerrain({ exaggeration: 1.2 })`.
  - Hillshade layer: shadow `#0B0B0D`, highlight `rgba(244,240,235,0.10)`, accent none, light from the north-west.
  - Contours: `maplibre-contour` at 12 m / 60 m in the ink alphas above.
- **Water:** fill `#0B0D0F`; outline line ink at 22 %, 0.8 px.
- **Roads:** `transportation` layer.
  - Casing `#1C1C1F`. Widths interpolate by zoom to match the prototype: arterial 4 lanes ≈ 17 m, 3 lanes ≈ 13.5 m, 2 lanes ≈ 10 m, local 8 m, old town 6.5 m.
  - Curb hairline: ink at 20 %.
  - Lane and centre markings only from z16 up, faded by zoom.
- **Buildings:** `fill-extrusion` from `render_height`. Colour `#18181C`, with vertical-gradient lighting and a light anchored to the map. Missing heights default to 9 m. Floor bands and lit windows are optional polish (custom layer); skip them first.
- **Stipple relief** (optional polish): deck.gl `PointCloudLayer` sampled from the DEM where slope lighting is high, ink at the §2 alphas. Hide it in Plan view if performance needs it.
- **Fog:** `map.setSky({ 'fog-color': '#0B0B0D', 'horizon-blend': 0.4, 'sky-color': '#0B0B0D' })`, plus the radial vignette (DOM).
- **Place names:** use the custom `DistrictLabel` DOM only; suppress OSM labels.

### 6.2 Analytic layers (deck.gl via `MapboxOverlay`, `interleaved: true`, so roads draw beneath extrusions where occluded)
| Prototype element | deck.gl |
|---|---|
| Road status line (core 2.6 m + halo) | `PathLayer` × 2: halo (width +5 m, alpha 0.22) and core. Dash via `PathStyleExtension({ dash: true })`: inferred `[14, 8]`, unresolved `[6, 6]` animated through `getDashArray` + an `extensions` uniform tick. Width in metres, `billboard: false` |
| Direction chevrons every 58 m | `IconLayer` (chevron SDF), `getAngle` from segment bearing, size 9 m |
| Selected road surface grid | `PolygonLayer` road footprint (fill = status at 14 %) + `PathLayer` grid lines (every 7 m across, lane lines along; status at 42 %) + bright edge lines |
| Localized analytic grid | `PathLayer` grid (12 m pitch) clipped to a road-aligned rectangle (length + 150 m × 190 m), alpha 24 %, edge fade; plus corner brackets (`PathLayer`, 26 m legs, 90 %) |
| Focus region grid (ledger filter, Discover) | Same as above over the bbox of the focus set + 60 m margin, amber; dim non-focus roads to 22 % and buildings to 62 % (`fill-extrusion-opacity` / colour mix) |
| Sensors | `ColumnLayer` post (radius 0.45 m, elevation 18 m) + `ColumnLayer` head (box 6 × 3.4 m, `diskResolution: 4`, elevation offset 18 m) + `ScatterplotLayer` ground ring (stroked, radius 8 m) + pulse (animated radius). Offline: coral outline, dark head. Candidate: ink outline, dark head |
| Traffic dots (illustrative) | `TripsLayer` or animated `ScatterplotLayer`: count = clamp(round(value / 55), 2, 26), speed = 10 + value / 45 m/s, up to 2 lanes offset 3.5 m. Determined roads only; off under reduced motion |
| Boundary in/out stubs | `PathLayer` ink at 55 % on the first 2 vertices of each boundary road |

Sensors sit 5 m off the kerb on the right-hand normal, at `t` along the road (`harbourside.js`).

### 6.3 Camera mapping
| Prototype (`cam`) | MapLibre |
|---|---|
| target `tx, tz` (metres) | `center` (lng/lat) |
| `dist` 320–3,200 m | `zoom` ≈ 18.6 → 15.3 at 1080 px viewport height (derive: `zoom = log2(C·cos(lat) / (2·dist·tan(fov/2)) · H / 512)`, fov 30° ↔ MapLibre default 36.87°, so tune) |
| `pitch` 0.56 rad (Plan 1.5) | `pitch` 58° (Plan 0°); orbit clamp 18–86° → MapLibre max 85 |
| `yaw` 0.34 rad | `bearing` −19.5° |
| `setViewOffset(176, −10)` | `padding: { right: 352, top: 0 }` |

- **Default view:** the district centre, pitch 58°, bearing −19.5°, zoom framing ~1.5 km wide.
- **On select:** `easeTo` the road midpoint; zoom to fit `max(720, min(1100, len × 2.4))` m; duration 800 ms; easing as in §2.
- **Input:** left-drag pans, right/shift-drag rotates and pitches, wheel zooms. This matches MapLibre defaults with `dragRotate` on the right button. Arrow keys pan 60 m; +/− zoom.

### 6.4 World-anchored DOM labels (port `placeLabels()` verbatim)
- **Per frame** (`map.on('render')`): `map.project([lng, lat])`, plus elevation via `map.queryTerrainElevation`. Write `transform: translate()` directly to refs. No React state per frame.
- **Collision:** greedy against reserved rects, in this order:
  1. Top bar (0–58 px), title, ledger, context panel, camera cluster.
  2. Road flag.
  3. Sensor flags.
  4. Candidate tags.
  5. Road chips (hovered first, then unresolved, then the rest).
  6. Boundary tags.
  7. District names.

  Hidden items move to `translate(-9999px)`.
- **Road flag placement.** Try these in order and take the first that fits inside `[8, 62, W−8, H−8]` without hitting anything:
  1. Above, leader length `clamp(pinY − 64 − boxH − 8, 28, 118)`.
  2. The same, mirrored left.
  3. Below, leader 40 px.
  4. Below, mirrored left.
  5. Above with a full 118 px leader, then mirrored left.

  If none fits, show only the 8 px pin.
- **Connector:** an orthogonal path from the flag's right edge, at 10 px down, to the panel's left edge at 20 px down, with a 3 px dot. Draw it only when the panel is to the right and the start point is below 62 px.
- **Companion anchor:** dashed brackets plus "COMPANION · 3D", at 12 % along the selected road, 48 m up. It is the future 3D rig slot (`ScenegraphLayer` or a three.js custom layer).

---

## 7. From synthetic to real networks
- Modelled roads are **directed segments between junctions**. Build them from OSM ways split at intersections. One-way ways give one edge; two-way ways give two opposing edges offset ±lane/2 so both overlays are visible.
- Junctions are OSM nodes with degree ≥ 3, plus boundary cut points where the study area is clipped.
- Boundary flows are the edges crossing the study polygon. Chips show `IN` / `OUT` values only where supplied.
- Sensors map to road ids. Readings carry a `synthetic` flag, and anything not from a real counter must be labelled.
- Keep `harbourside.js` as the offline demo and test fixture; its expected engine output is in §9.

---

## 8. State and interaction

```ts
state = { mode:'model'|'solve'|'discover'|'blackout' /* default 'solve' */, sel:string|null /* default 'QS2' */,
  hover:string|null, focus:'measured'|'inferred'|'unresolved'|null, active:Set<sensorId>, view:'3d'|'plan',
  layers:{buildings, relief, values, dots, districts}, layersOpen:boolean, eqOpen:boolean }
```
- **Derived:** `result = engine(network(active))`, memoised by the active-sensor key. `look[road] = {status, value, lost}`.
  - Model mode: measured if an active sensor sits on the road, else unsolved.
- **Focus set:** the ledger filter, or all unresolved roads in Discover.
- **Mode briefs (no selection):**
  - Model: structure plus the boundary flow list.
  - Solve: observability title plus unresolved roads with their relations.
  - Discover: N readings resolve all, plus candidate rows.
  - Blackout: lost count, sensor switches, "Holds n roads".
- **Clicking:**
  - A road, chip, ledger cell or connected-road row selects the road and frames it.
  - Empty ground deselects.
  - A sensor selects its road; in Blackout it also toggles the sensor.
  - A Discover tag selects the candidate road.
- **Keys:** 1–4 modes, P Plan/3D, Esc closes Layers, then clears selection and focus.
- **Hover** links map, chips, ledger cells and panel rows both ways.

---

## 9. Acceptance fixture (Harbourside, all 4 sensors on)
- 15 / 22 determined (4 measured, 11 calculated), 7 unresolved: SR3, KS3, MA2, MS1, MS2, QS2, HB. Rank 20, nullity 2, consistent, feasible.
- QS2: relation `QS2 = SR3 + 600`, range 600–1,000. HB range 600–1,250.
- Influence:
  - FA2 → RB2, FA1, FA2, KS2, QS1
  - FA3 → 9 roads
  - SR2 → 4 roads
  - KS1 → 7 roads
- Discover groups: {MA2, MS2, HB}, {SR3, MS1, QS2}, {KS3}. Greedy: two readings resolve all 22.

---

## 10. Accessibility and motion
- Canvas focusable with a descriptive `aria-label`; arrow keys and +/− operate the camera.
- Every map action has a non-map path: ledger cells, panel rows and mode-brief rows.
- Focus ring: 2 px coral, 2 px offset. Status is never conveyed by colour alone (glyph + pattern).
- `prefers-reduced-motion`: camera jumps without easing, no pulses, no dash animation, no traffic dots.

## 11. Known prototype limitations
- City geometry is procedural. Real OSM data will differ in density, so retune the label culling.
- Narrow and mobile layouts, network editing, the Evidence drawer, scenario library and character rig are not designed yet.
- The prototype loads three.js r184 from a CDN; production does not need it.
