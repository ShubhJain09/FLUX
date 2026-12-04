# FLUX landing — media integration

**Scope of this document:** integration points only. The cinematic video and the final 3D character are separate, later phases. **Do not build or generate them now.** The mascot's final design is undecided. The current cat stays a temporary storytelling placeholder. Horizon is the brand identity.

## 1. Hero layer architecture (keep it exactly like this)
| z | Layer | Responsibility | Replaceable without touching others |
|---|---|---|---|
| 0 | `HeroMedia` | Scene video or poster, crossfades | yes: swap the scene data only |
| 1 | `HeroScrim` | Contrast gradients (DESIGN_SYSTEM §5.3). Stays whatever the footage | — |
| 2 | `MascotStage` | Character render (placeholder now, R3F later) | yes |
| 3 | `HeroContent` | Eyebrow, H1, lede, CTAs. Real DOM text, **never baked into video** | — |
| 4 | `HeroControls` | Play/pause, scene selector with progress, scroll affordance | — |

- `HeroMedia` and `MascotStage` are `aria-hidden` and `pointer-events: none`.
- Only `HeroControls` and the CTAs are interactive.

## 2. Cinematic video
### 2.1 Scene data contract (single source; UI reads it, never hard-codes cities)
```ts
// src/features/landing/hero/heroScenes.ts
export interface HeroScene {
  id: 'tokyo' | 'singapore' | 'mumbai' | 'new-york';
  index: string;            // '01'…'04' as displayed
  city: string;             // 'Tokyo'
  sources: { src: string; type: 'video/mp4' | 'video/webm' }[] | null; // null until licensed footage exists
  sourcesCompact?: HeroScene['sources'];   // ≤ 1280px variant
  poster: string | null;    // AVIF/WebP still; null → current graphite placeholder
  durationMs: number;       // 7000 unless the clip defines otherwise
  credit: { author: string; licence: string; url?: string } | null;
}
```
- The prototype's placeholder metadata must not ship as on-screen text. This covers the suggested shots (Shibuya crossing at dusk; Marina Bay expressway at night; a junction near CSMT in the evening; a Midtown avenue at blue hour) and the coordinates.
- Keep that metadata as briefing notes for whoever sources the footage.

### 2.2 Playback behaviour
- **Element**: `<video muted playsInline loop={false} preload="metadata" disablePictureInPicture>`.
  - No audio track is needed. Strip it during encoding.
  - Mount only the **current** and **next** scene videos. Unmount the others.
- **Clock**:
  - When a video exists, the scene progress comes from `currentTime / duration`, written per frame through refs exactly as in the prototype.
  - Advance on `ended`, or at `durationMs` if the clip is longer.
  - Without video, keep the prototype's 7-second rAF clock.
- **Crossfade**: incoming layer `opacity 0 → 1`, outgoing `1 → 0`, both 1.2s ease.
  - Start the incoming video at `currentTime = 0` before the fade.
  - Pause the outgoing video after the fade.
- **Controls**:
  - Play/pause uses `aria-label` "Pause background video" / "Play background video".
  - Scene buttons use `aria-pressed` and the label "Scene 01, Tokyo". Selecting one resets progress.
  - Pausing stops both the video and the clock.
- **Autoplay** is allowed only when **all** of these hold:
  - the `autoplay` setting is not false;
  - reduced motion is off;
  - `navigator.connection?.saveData` is not true;
  - the hero is intersecting.

  Otherwise start paused on the poster.
- **Visibility**: pause on `document.hidden` or when the hero leaves the viewport (IntersectionObserver). Resume only if the user had not paused manually.
- **Errors**: if a source fails, keep the poster and the controls. Never show a broken player or a spinner over the headline.

### 2.3 Encoding and optimisation targets (targets, not measured)
- Loop length 7–10s per city, matched to `durationMs`.
- 1920×1080 H.264 MP4 (High profile, CRF ~23, ~3–5 Mbit/s) plus WebM (VP9 or AV1). Provide a 1280×720 compact variant, selected in JS by viewport width (avoid `<source media>`, which browser support makes unreliable).
- Graded to sit under the scrim. Subject matter weighted to the right half, where the scrim is lightest: the left 38% is darkened to 55–88%.
- Poster per scene: AVIF and WebP, ≤ 150 KB, the same frame as the video's first frame, so the crossfade from poster to video is invisible.
- The first scene's poster is the hero LCP candidate. Preload it; lazy-load every video.
- **Licensing**: original footage or a licence permitting web use, with attribution captured in `credit`. Do not use the reference images or `12-motion-reference.mp4` as production media.

### 2.4 Placeholder and fallback policy (DECISIONS D7)
- **Development builds** (`import.meta.env.DEV`) may render the prototype's labelled placeholders ("Video layer · 01 Tokyo", the dashed mascot frame with animation notes) so that integrators can see the layer boxes.
- **Production builds** never present a placeholder as a finished feature, and never render controls that do nothing:
  - **No licensed footage** (`heroMedia.available === false`): each scene is a polished tinted graphite still (the tint and hatch from DESIGN_SYSTEM §2.1) with no developer text. The play/pause button and scene selector are **not rendered**. The scroll affordance stays.
  - **Footage for some cities only**: list only the scenes that have media.
  - **No 3D mascot**: the existing cat still (WebP), without the dashed frame, corner brackets or captions. The same still is used in the Companion dock.
  - **Studio preview**: a real capture of the built Studio (Studio is built before the landing page; DECISIONS D8).
- Any production fallback that changes what is visible is reviewed against the baselines before release.

## 3. Scene transitions and the scrim
- The scrim is independent of footage and must never be removed.
- If footage is unusually bright, adjust the poster and the grade, not the scrim tokens.
- In the prototype, each placeholder scene has an `oklch` tint (DESIGN_SYSTEM §2.1). When `poster` is null, production keeps that placeholder appearance: diagonal hatch plus tint, without the text.

## 4. Future 3D character integration
### 4.1 Character journey
| # | Location | Behaviour |
|---|---|---|
| 1 | Hero `MascotStage` (bottom-right) | ¾ rear view watching the footage |
| 2 | Perch above the Blind Spots diagram (prototype annotation: 150×62 box, right-aligned, 74px above the sticky panel) | Arrives through a scroll-linked jump |
| 3 | `CompanionDock` (bottom-right, ≥ 760px) | Section-aware hints |
| 4 | Final perch on the Studio preview frame (130×110 box, right 24, 110px above the frame) | Sits on the frame |

- Hero `MascotStage` box: `right: clamp(16px,6vw,112px)`, `bottom: 104px`, `width: clamp(240px,26vw,400px)`, aspect ratio 4:5.
- Mobile (< 700px): 130px wide. Its current top-right position collides with the nav (AUDIT D-R5); the position needs design sign-off.

### 4.2 Animation states and transitions
```
            ┌──────── idle (breath loop) ◄────────┐
            │   ├─ blink        (random 2.5–6 s)  │
  hero ──►  │   ├─ earFlick     (random 6–12 s)   │
            │   ├─ headTurn     (follows the active scene's focal point; scene change triggers a glance)
            │   └─ tailSway     (continuous, low amplitude)
            ▼
     noticeScroll (hero progress > 0.15) ─► crouch ─► jump (scroll-linked) ─► land ─► perch
                                                                               │
     perch ──(section leaves the viewport)──► dock (2D, static or sprite pose) ─► finalPerch (Studio)
```
- **Idle layers are additive**: blink, ear flick, head turn and tail sway are separate clips (or shape keys) mixed over the breath loop, so each can be disabled on its own.
- **Watching the footage**: the head and eye target is a point inside `HeroMedia`, defined per scene (add `focus: {x, y}` in normalised coordinates to `HeroScene` when footage exists). A scene change triggers a short glance toward the new target.
- **Scroll-linked jump**:
  - Motion `useScroll({ target: heroRef, offset: ['start start', 'end start'] })` gives progress `p`.
  - Map `p` from 0.55 to 0.95 onto a quadratic Bézier between the measured screen centres of the `MascotStage` anchor and the Blind Spots perch anchor.
  - Scrub the jump clip time by `p` (do not trigger it).
  - The jump is reversible: scrolling up plays it backwards.
  - Anchors are DOM elements with refs, re-measured on resize. The character never hard-codes pixel positions.
- **Landing**: once `p` reaches 1, play `land` (≤ 400 ms), then `perch`.
- **Dock**: a still render or a tiny sprite pose (no WebGL), so the dock costs nothing.
  - Hint changes may trigger one ear flick in the 3D perch states only.
  - The dock must not cover controls (AUDIT D-R2).
- **Final perch**: a sit loop on the Studio preview frame when `#studio` is centred.

### 4.3 Asset requirements (for the later character phase)
- Format: glTF 2.0 binary (`.glb`) with meshopt or Draco compression.
- Budget: ≤ 1.5 MB, ≤ 20k triangles, ≤ 2 materials (matte black per the design brief), at most one 1K texture or vertex colours.
- Named clips: `idle`, `blink`, `earFlick`, `headTurn` (or a look-at bone), `tailSway`, `crouch`, `jump`, `land`, `perch`, `sit`.
- Root motion is off. The jump arc is driven by the scroll path.
- Rig: the head bone must be named for look-at. Eyes use shape keys or bones for blinking.
- Relationship to Horizon: `flux-brand.js` notes the mascot "can inherit the head and eye proportions". Whether it does is **an open design decision**.

### 4.4 Rendering architecture
- **One WebGL context for the mascot.** Use a single persistent R3F `<Canvas>` in a fixed, full-viewport, `pointer-events: none` overlay. The character is positioned in it from the DOM anchors. This avoids a separate canvas per perch and lets the jump cross section boundaries.
- Mount the canvas lazily after first paint and idle time (`requestIdleCallback`), with the code split behind `React.lazy`.
- Use `frameloop="demand"` and invalidate only while animating. Pause while the document is hidden or no anchor is near the viewport.
- Use `dpr={[1, 1.75]}` and drei `<PerformanceMonitor>` to step down DPR and shadows.
- Lighting: one key and one rim light, no post-processing (consistent with the existing "no bloom" direction). Use a contact shadow or the prototype's blurred ellipse.
- Do not create additional WebGL canvases for UI (docs/ARCHITECTURE.md).
- If the Movement stage is ever moved to R3F (MOTION_SPEC §4.4), share this renderer budget and decide explicitly on a second context.

### 4.5 Fallbacks (required)
| Condition | Behaviour |
|---|---|
| No WebGL, or context lost | Static transparent PNG or WebP pose in the same box, the same position at every anchor. The jump becomes a crossfade between perch stills |
| `prefers-reduced-motion` | Static pose. No idle loops, no jump (it appears at each perch). Hints still update |
| < 700px | Static still in the hero only. No dock (dock already hidden < 760px) |
| `saveData` or low memory (`navigator.deviceMemory ≤ 2`) | Static stills |
| Asset still loading | Keep the placeholder still. Never show a spinner |

## 5. Studio preview
- `StudioPreview` (16:8 frame) is a placeholder until Studio exists.
- Replace it later with a real, current screenshot or a live, non-interactive render of `/studio` that uses the same engine.
- It is never a mockup of features that do not exist.

## 6. What changes, and what must not, when media lands
| Changes | Must not change |
|---|---|
| `heroScenes.ts` data and media files; `MascotStage` internals; the Companion icon render | Layer order, scrim, typography, controls, layout boxes, copy, tokens |
