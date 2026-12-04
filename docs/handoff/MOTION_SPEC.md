# FLUX landing — motion specification

Source: the `<style>` keyframes and the `Component` logic in `FLUX Landing.dc.html`. All timings below are copied from the code.

**Rule: reproduce exactly this motion and nothing more.**
- The approved design has *no* entrance fades, no parallax on headings, no animated disclosure, no menu slide and no hover lifts. Do not add any of these.
- Motion exists to show state (scroll stage, solver status, flow), never as decoration.

## 1. Primitives
| Token | Value | Used by |
|---|---|---|
| `--ease-out` | `cubic-bezier(.2,.7,.2,1)` | camera, build-in, stage indicator, pillars |
| `--ease-scroll` | `cubic-bezier(.6,0,.2,1)` | scroll affordance line |
| Colour/stroke change | 0.4–0.6s `ease` | road strokes, labels, bars, legends |
| UI hover | 0.2s | buttons, links |
| Nav state | 0.35s ease | background, border, height |

| Keyframe | Definition | Duration / timing |
|---|---|---|
| `fxdots` | `stroke-dashoffset: 0 → −36.02` on a `0.01 18` dash (vehicle dots) | linear, infinite, `flowDur(v) = 1.8 × 300 / max(60, v)` seconds. For example 260 → 2.08s, 300 → 1.80s, 340 → 1.59s |
| `fxpulse` | `scale(.6), opacity .9 → scale(2.4), opacity 0` | 1.8s ease-out infinite (suggested or recording sensor) |
| `fxblink` | `opacity 1 → .25 → 1` | 1.2s ease-in-out infinite (placed sensor waiting for a reading) |
| `fxscroll` | 1px line: `scaleY 0→1` (origin top) for 0–45%, hold, then `1→0` (origin bottom) for 55–100% | 2.4s `--ease-scroll` infinite |
| `fxflow` | defined in the prototype but **unused** | Do not port it |

Dot speed encodes **relative volume**, not vehicle speed (docs/DESIGN.md). Production must derive `v` from the computed flow of each road. Unresolved roads never get dots.

## 2. Hero
- **Scene cycle**: 7,000 ms per scene. When `playing`, elapsed time accumulates in rAF and the scene advances `(i+1) % 4` at the end.
  - Selecting a scene resets elapsed time to 0.
  - Pause freezes elapsed time.
  - With real video, drive this clock from the video element. See MEDIA_INTEGRATION §2.
- **Crossfade**: the outgoing and incoming layers both animate `opacity` over 1.2s `ease`.
- **Progress bars**: written to `style.transform = scaleX(p)` every frame through refs, with no React render.
  - Current scene: `p = elapsed / 7000`.
  - Earlier scenes: 1.
  - Later scenes: 0.
- **Scene label colour**: ink-3 → ink-1 over 0.3s.
- **Typography**: no animation. "unseen" is a static scan-line fill (DESIGN_SYSTEM §1.3).
- **Scroll affordance**: `fxscroll` loop. Wide screens only.
- **Nav**: once `scrollY > 40`, the nav becomes solid and shrinks from 80 to 64px over 0.35s.

## 3. Scroll choreography (ScrollStory)
The scroll controller is a single passive `scroll` listener plus a `resize` listener. Both are coalesced into one rAF callback.

1. **Section tracking**: the current section is the last of `blind-spots, technology, discover, xray, foundations, studio, about` whose `top < 0.5·vh`. Above all of them it is `top`. This drives the nav dot and the Companion hints.
2. **Focus line**: on wide screens (≥ 900) it is `0.5·vh`. On narrow screens it is `(stickyPanel.bottom + vh) / 2`, the middle of the space left under the pinned visual.
3. **Active stage**: the block whose centre is nearest the focus line. React state changes only when the index changes.
4. **Stage text opacity** is continuous, reversible and written straight to the DOM:
   ```
   d = |blockCentre − focusLine|
   opacity = 0.3 + 0.7 × max(0, 1 − d / (0.85 × blockHeight))
   ```
   The block has `transition: opacity .25s linear`.
5. **Click a stage**: smooth-scroll so that the block centre lands on the focus line (`behavior: 'auto'` under reduced motion). Manual and scroll selection therefore always agree.
6. **In-page anchors**: intercept `a[href^="#"]` and smooth-scroll to `el.top − 8px` (`#top` → 0).
7. **Sticky boundaries**:
   - Blind Spots panel: `top: max(104px, 50vh − 250px)`.
   - Movement panel: `top: max(84px, 50vh − 350px)`, height `min(720px, 100vh − 112px)`.
   - Narrow screens: `top: 64px`.
   - There is no pinning library and no scroll hijacking. Sticky releases when the grid ends.
   - **Fix required**: the Movement panel must still be fully pinned while stage 4 is the active stage (AUDIT D-R3). On narrow screens the panel must actually pin (AUDIT D-R1).

**Production mapping.** Keep this algorithm as one hook: `useScrollStage(blockRefs, stickyRef, {isWide})` returning `{ activeIndex }`. Implement it with Motion's `useScroll()` page `scrollY` plus `useMotionValueEvent(scrollY, 'change', …)`, coalesced to one rAF. Write per-block opacity to `MotionValue`s bound to `<motion.div style={{ opacity }}>`, or to refs. Both avoid React renders while scrolling. Per-block `useScroll({ target })` is acceptable, but the nearest-centre choice still needs every block, so one hook is simpler.

### 3.1 Blind Spots stage states
All edge, node and sensor properties transition over 0.6s. Legend opacity transitions over 0.5s.

| Stage | Measured edges (`m`) | Other edges | Nodes | Sensors | Legend |
|---|---|---|---|---|---|
| 01 Measured | green w4 | dashed `2 7`, op .16 | r4, op .25 | op 1 | junction .3, derivable/unknown .3 |
| 02 Connected | green w3 | ink w2, op .6 | **r8**, op 1 | op 1 | junction 1, derivable/unknown .3 |
| 03 Unresolved | green w3 | `i`: green w2 op .45 · `u`: amber w2.5 dashed `5 6` | r4, op .6 | op .7 | all 1 |

The rail captions are "4 of 17 roads measured", "12 junctions · in = out" and "derivable vs undetermined". Progress segments animate their background over 0.4s.

## 4. Movement, understood: spatial stage (CSS 3D)
### 4.1 Build-in, the first time the section is reached
- `built` becomes true when the section's `top < 0.7·vh` and `bottom > 0`. It resets only after the section is scrolled back **below** the viewport (`top > vh`).
- Road beds use `pathLength=1` and `dasharray 1 1.01`. Their `dashoffset` goes 1 → 0 over **1.3s** `--ease-out`, staggered **120 ms** per road.
- Entry and exit stubs fade in over 1s.
- Junction pillars grow **2 → 26** units over 0.9s `--ease-out`.
- Labels fade in over 0.5s, only after the build.

### 4.2 Camera per stage
The transform is `scale(s·fit) rotateX(rx) rotateZ(rz) translate3d(tx,ty,0)`, with `transition: transform 1.1s --ease-out`. The transition is `none` while dragging and under reduced motion.

| Stage | rotX | rotZ | scale | Scene state |
|---|---|---|---|---|
| 01 Model | 58 | −32 | 0.90 | Roads neutral, labelled with their IDs, no sensors. Lines: equations A/N/C/S, "5 junctions · 6 unknown roads" |
| 02 Solve | 54 | −22 | 0.94 | n1, c1 measured; the rest inferred. Dots flow. Labels read "id · value". Sensors n, c online |
| 03 Inspect | 50 | −16 | 1.20 | Auto-selects c2 unless the user chose a road. Pans so the road midpoint is centred (`tx = 400 − mx`, `ty = 210 − my`). Other corridors dim, related junctions rise to 40 units, inspect card on a 64-unit leader |
| 04 Discover | 60 | −40 | 0.90 | c1 sensor offline (coral post, hollow head). Central and south corridors unresolved (amber dashed, "?"). South sensor is a dashed "recording" head with a pulse ring. Billboard "Add a sensor here" at z 56 |

- `fit = clamp((stageWidth − 24) / 760, 0.42, 1.15)`, measured with a ResizeObserver (changes greater than 4px only).
- **Billboards** (labels, inspect card) apply the inverse rotation `rotateZ(−rz) rotateX(−rx)` with the same 1.1s transition, so they always face the viewer.
- Leaving Inspect clears the automatic selection, but keeps a selection the user made (`userSel`).
- Colour, opacity and width changes transition over 0.6s. Sensors transition over 0.4–0.5s.

### 4.3 Interaction
- **Drag**:
  - The pointer goes down on the viewport and moves after a 5px threshold. Updates are rAF-throttled.
  - `rz = rz0 + dx·0.3`, clamped to ±55.
  - `rx = rx0 − dy·0.18`, clamped to −20…+16. This applies to the mouse only; touch rotates horizontally only, with `touch-action: pan-y`.
  - A click that ends a drag does not count as a pick.
- **Buttons**: ↺ and ↻ change rz by ±15 (clamped). "Reset view" zeroes the offsets and clears the selection.
- **Road pick**: tap a road (30-unit invisible hit stroke on top) or use the road buttons. Picking toggles the selection.

### 4.4 Production note
Phase 1 recreates this CSS-3D stage in React DOM. It is approved, verified working, and doubles as the required no-WebGL fallback. `HANDOFF.md` also describes an optional R3F version (fov 30, extruded roads, RoundedBox junctions, `CameraControls`). Treat that as a **later enhancement** that must reproduce the same five camera states and the same timings. See IMPLEMENTATION_PLAN §6.

## 5. Blind City Experiment transitions
**State machine**, shown as user-visible phase → event → next phase:

| From | Event | To |
|---|---|---|
| 01 Full picture | tap the north or central sensor | 02 Go blind |
| 02 Go blind | "Add a sensor on the south road" (or tap the suggested slot) | 03 Add a sensor (form opens, input focused and selected after 80 ms) |
| 03 Add a sensor | "Send reading" with a valid value | 04 See again |

Further rules:
- "Remove sensor" returns to the blind phase.
- Reset restores the initial state.
- Tapping a sensor again toggles it back on.
- Enter submits the reading; Escape closes the form while editing.
- Production must derive the phase from the solver result as well as the inputs (AUDIT D-C3).

**Guided replay** ("Replay experiment", also triggered by "Watch Demo"):

| t | Action |
|---|---|
| 0 | Reset |
| 1.8s | Central sensor off |
| 4.2s | South sensor placed (blinking "waiting") |
| 6.0s | Reading 300 applied |
| 7.0s | Label returns from "Playing…" to "Replay experiment" |

- Any manual action cancels the remaining timers.
- "Watch Demo" smooth-scrolls to `#discover`, then starts the replay after 700 ms (0 ms under reduced motion).

**Solve feedback**:
- Each recomputation shows braille spinner frames `⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏`, one every 80 ms, for 560 ms, in the status row.
- **Results render immediately.** The spinner is brief feedback and never delays a value.
- It is off under reduced motion.

**Visual transitions**:
- Road stroke and opacity: 0.5s.
- Labels: fill 0.4s.
- Visibility count colour: 0.4s.
- Bars: 0.5s.
- Step bar and opacity: 0.4s.
- Sensor fill and border: 0.3s.
- The suggested slot pulses (`fxpulse`); the waiting sensor blinks (`fxblink`).

## 6. FLUX Lens
These rules are per frame, in rAF, with no React render:
- **Easing**: `pos += (target − pos) × 0.16` per frame. In production make this frame-rate independent: `k = 1 − (1 − 0.16)^(dt / 16.67)`. Under reduced motion `k = 1`.
- **Idle drift**: active only while the user has not interacted, the current section is `xray`, and reduced motion is off. It follows a Lissajous path:
  `target = (600 + 330·sin(0.42t), 300 + 130·sin(0.71t + 0.6))`, with `t` in seconds.
  Any pointer, key or button stops it permanently.
- **Writes**:
  - clipPath circle `cx`/`cy`.
  - Ring group `transform`.
  - Reveal-layer counter-parallax `translate((600 − x)·0.035, (300 − y)·0.035)`.
- **Lock-on**, tested each frame:
  - A junction locks when within `min(46, 0.35r)`.
  - Otherwise the nearest of 32 samples per road (cubic Béziers in stage coordinates) locks when within `max(56, 0.55r)`.
  - React state updates only when the locked entity, `tagLeft` (x > 820) or `tagBelow` (y < 240) changes.
- **Pointer input**:
  - A mouse move sets the target.
  - On touch, movement follows only while the pointer is down, and a tap places the lens.
  - `touch-action: pan-y` keeps vertical page scrolling.
- **Keyboard**: the dedicated button accepts arrow keys, moving the target ±30 units (clamped to 1200×600).
- **"Look at"** buttons set the target to the road midpoint or the junction, and mark the lens as touched.
- **Other transitions**:
  - The hint chip fades out over 0.6s after the first interaction.
  - Road strokes transition over 0.5s and widths over 0.3s (5 → 7 when locked).
- **Sensors toggle**: central and south change to amber dashed with "?". The counter changes 6 → 2, rendered in amber.
- **Performance fix**: run the Lens loop only while the Lens is intersecting the viewport and the document is visible (AUDIT D-P1).

## 7. Foundations
- Matrix hover or focus highlights a row or column: background and colour transition over 0.2s, and the caption updates immediately.
- No other motion.

## 8. Companion dock
- Appears once the section is not `top` and the viewport is ≥ 760px. There is no entrance animation in the approved design.
- The hint text changes with the section and with the experiment phase or lens mode (copy in IMPLEMENTATION_PLAN §5.4).
- Dismiss persists for the session.
- Later mascot motion is covered in MEDIA_INTEGRATION §4.

## 9. Reduced motion (`prefers-reduced-motion: reduce`; prototype prop `reducedMotion`)
All of the following are **verified** in the prototype and are required in production:
- Global CSS: `*{animation:none!important; transition:none!important; scroll-behavior:auto!important}`.
- Hero autoplay is off; the play state starts paused. With video, show the poster only (MEDIA_INTEGRATION).
- No vehicle dots anywhere. No pulse or blink. No scroll-line loop.
- The 3D stage shows its built state immediately. The camera jumps between stages without transition, and dragging still works.
- The Lens has no idle drift and no easing (`k = 1`), and still follows pointer and keyboard input.
- No solve spinner. Smooth scrolling becomes instant. The guided replay starts without the 700 ms delay, and its own steps still occur at 1.8s, 4.2s and 6.0s.
- Stage selection, opacity mapping and all information stay identical. Reduced motion removes movement, never content.

Production should read the media query through one `useReducedMotion()` source (Motion provides one) and pass it to the CSS layer through a `data-reduced-motion` attribute, so the JS and CSS paths agree.
