# FLUX character fallback stills

Rendered on 2026-12-04 from a temporary copy of the approved, polished character master. The master itself was never
opened for writing and its SHA-256 was verified unchanged after rendering.

| Item | Value |
|---|---|
| Source master | `~/Projects/FLUX-assets/blender/flux-cat-phase-03b-1.blend` (SHA-256 `cc74390420408000f3addb08bb0de57fe207cbd8f91ef93aaeca4b2dc9dc7ade`) |
| Renderer | Blender 5.3.0, Cycles, AgX (master's view settings), film transparent, denoised |
| Script | `scripts/render-mascot-fallback.py` (run: `blender -b <copy>.blend --python scripts/render-mascot-fallback.py -- <outdir> hero|compact|icon <scale> <look>`) |
| Hero still | camera `08-hero-behind-right` (matches the app's mascot stage camera) with its frame extended ×1.23 right and down, 984 × 1230 → `flux-character-hero-2x.webp` / 492 × 615 `-1x`; the approved 4:5 stage is the top-left 1/1.23 |
| Compact still | same camera, frame extended ×4.8 downward and cropped to 17–90 % of the stage width, 365 × 3000 → `flux-character-compact-<look>.webp` (phones) |
| Hero lighting | asset team's night recipe rebalanced for a city ahead of the character (cool key + warm city fill, back light raised ×1.5 for the charcoal silhouette) plus one "City Rim" area light; render-only rooftop parapet with real contact shadows |
| Face still | camera `02-three-quarter-front`, master studio lighting, face crop → `flux-character-face-2x.webp` (104 × 104) |

## Scene looks (Phase 03F)
Each still exists in four looks rendered with the same camera and light positions, re-tinted to match the footage:
`night` (still environment), `tokyo` (warm-white crossing light, cyan neon fill, pink edge), `singapore` (warm sodium and lantern
key, pink fill), `expressway` (cool-white headlights, red tail-light fill) and `mumbai` (cool blue hour, warm city fill). Files: `flux-character-hero-<look>-{1x,2x}.webp` and
`flux-character-compact-<look>.webp`.
Script presets: `PRESETS` in `scripts/render-mascot-fallback.py` (`... -- <out> hero|compact <scale> <look>`). The same colours drive
the future rigged model's lights (`src/features/landing/mascot/characterScenes.ts`).

These are **static fallbacks**, not the animated character. The rigged GLB (Phase 03C) replaces the hero still on capable devices.

## Foreground parapet (Phase 03F.2)
The earlier ledge was a wide flat slab whose near end left the image at its left edge; the page hid that cut with a CSS mask,
which let the footage show through solid geometry. It is replaced by one rooftop parapet shared by both stills:
- a bevelled concrete coping (66 cm deep, 7 cm thick, slight overhang) on a wall that drops out of frame;
- a finished corner just screen-left of the character; the run recedes and leaves through the right edge;
- weathered dark concrete: low-frequency albedo and roughness variation and fine pitting (procedural, no textures).

Every place the geometry leaves the image is an edge the page pins to the screen (right and bottom), so no mask is used.
On phones the wall drops behind the copy to the bottom of the hero; the character and coping fill the top 20 % of the
still. The stills are opaque wherever there is geometry (checked from the alpha channel).

Not yet covered: when the rigged GLB replaces the still, the page hides the still, and the parapet with it. That phase
needs parapet-only plates (same script, character hidden) beneath the canvas.
