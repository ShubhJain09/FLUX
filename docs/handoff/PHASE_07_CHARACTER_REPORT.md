# Phase 07 — Animated character integration (timeboxed, 20 min)

**Outcome:** the approved seated cat is optimised, shipped and wired into the existing rig runtime. **Production keeps the approved still** because, in-app, the 3D body renders as an unlit black silhouette. Per the phase rule, the reliable fallback was retained. Nothing was pushed or deployed.

## Asset (FLUX-assets/optimized/flux-cat-seated.glb → public/mascot/flux-cat-seated.glb)
| | Original | Optimised |
|---|---|---|
| Size | 3.96 MB | **0.56 MB** (under the 1.5 MB target) |
| Triangles / vertices | 65,885 / 39,476 | 65,885 / 39,476 (no simplification) |
| Rig | 1 skin, 30 joints, ≤ 4 influences | unchanged |
| Textures | PNG: body 2048², normal 1024², eye 1024×512 ×2 | WebP, same resolutions |
| Clips | idle, tailSway, earFlick_L, earFlick_R, headLook, gazeShift, blink | all 7 present; redundant linear keys resampled |

- **Method:** `gltf-transform optimize --compress meshopt --texture-compress webp --simplify false`.
- **Comparison:** renders of the original and optimised GLB in the live hero are visually indistinguishable (`phase-07-media/original-glb-closeup.png` vs `after-optimized-glb-closeup.png`).

## Runtime changes
- **Stand and jump are gated.** `GltfMascot` no longer applies the stand rise or the scroll jump path when the rig lacks `stand` / `jump` clips, so a seated cat is never carried through the air (MASCOT_INTEGRATION.md requirement).
- **3D rooftop parapet in model mode.** A box with a lighter coping and a contact shadow sits in the same scene, so camera, perspective, lighting and contact always match. The parapet is no longer tied to the still image.
- **Camera-side lighting.** A soft key plus a scene-tinted rim light from the camera side were added. The previous lights were all on the city side, while the camera sees the cat's back.
- **`MASCOT_ASSET` stays `null`.** Preview the candidate with `/?mascotModel=/mascot/flux-cat-seated.glb`. The comment in `mascotAsset.ts` gives the one-line switch to enable it.

## Verified
- **Animation:** the candidate plays from the real rig in the hero. Idle breathing, tail sway, ear flicks, head aim and blink are driven by the existing behaviour model. See the 14 s recording `phase-07-media/candidate-glb-playback-14s.webm`, made with the earlier lighting.
- **Fallbacks:** the WebGL, reduced-motion, narrow (<700 px), save-data and low-memory fallbacks to the still are unchanged. The mobile capture shows the still.
- **Regression checks:**
  - typecheck and lint are clean;
  - unit tests 133 / 133;
  - build OK;
  - browser suite 135 passed, 0 failed (33 pre-existing skips).

## Blockers and limitations (honest)
1. **Black body in-app.** Lights clearly light the new parapet, but the cat's body stays flat black. The fault is therefore in the model's material or shading as loaded by three.js, not in the scene lighting. Likely candidates to check next:
   - normals or `doubleSided` handling;
   - the KHR_materials_specular / ior response with no environment map;
   - the base-colour value of the charcoal texture.

   The original, unoptimised GLB shows the same result, so this is not caused by compression.
2. **Rooftop clipped.** The 3D parapet is cut off by the WebGL canvas bounds, which are smaller than the still's frame. The canvas, or the parapet extent, needs to match the still composition.
3. **Not delivered this phase:**
   - per-scene lighting review for all four scenes;
   - Studio companion integration;
   - head-turn and gaze clip blending (headLook and gazeShift are present but the runtime aims the head procedurally).

   Standing, walking and jumping are not rigged and were not faked.

---

# Phase 07B — Rendering correction (outcome: animated cat enabled by default)

## Root cause of the black body (diagnosed, not guessed)
An isolated three.js diagnostic rendered the skinned GLB four ways (as authored, normals only, unlit texture only, grey PBR without the texture) and measured the textures. Findings:
- Material values: colour factor white, sRGB colour space, metallic 0, roughness 0.8, no vertex colours, no runtime overrides. The eye map averages sRGB (8, 57, 71), the expected cyan.
- **The exported `Body` base-colour texture averages sRGB (5, 5, 5), about 0.15 % reflectance.** No lighting can make it read as charcoal: the Blender look came from shading that glTF does not carry. The original and optimised GLBs are identical in this respect.

**Fix:** `GltfMascot` replaces only the Body/Eyelid albedo map with the approved charcoal `#3c3c43` (sampled from the approved stills). It keeps the normal map for surface detail and adds a faint sheen (0.35, warm grey) for the soft matte finish. Geometry, rig, eyes and clips are unchanged. A camera-side key light and a scene-tinted rim light give each city its own grade.

## Rooftop composition
- **Canvas:** the WebGL canvas now fills the whole stage. A camera view offset (`StageFraming`) keeps the character at exactly its approved position and scale.
- **Parapet:** a solid box with a lighter coping and a contact shadow, in the same scene. It ends 0.17 m to the cat's left with a visible end face inside the stage, as in the approved still, and runs off the viewport's right edge.
- **Clean surface:** the parapet body sits 2 cm below the coping, so the two top faces never z-fight. No clipping, seams, transparency or floating.

## Verified (hardware GPU, production build)
- **Default enabled.** `MASCOT_ASSET` points to `/mascot/flux-cat-seated.glb` (0.56 MB, 65,885 triangles, 30 joints, 7 clips).
- **All four scenes:** Tokyo, Singapore, Expressway and Mumbai, with screenshots of the animated cat next to the approved still in `docs/handoff/phase-07b-media/`.
- **Recording:** `animated-hero-4-scenes-37s.webm`, about 37 s across all four scene changes. It shows the rig's idle breathing, tail sway, ear flicks, blinks and the procedural head and gaze aim.
- **Mode by environment:** desktop with a GPU loads the model; mobile at 390 px and reduced motion load the still. No page errors.
- **Software WebGL now counts as a constrained device** (still image), matching Studio's map policy. Two hero tests are annotated accordingly.
- **Regression:** typecheck and lint are clean; unit tests 133 / 133; build OK; browser suite 135 passed, 0 failed (33 pre-existing skips).

## Remaining limitations
- The authored `headLook` / `gazeShift` clips are not blended in; the head is aimed procedurally (no conflicting tracks).
- There are no stand, walk or jump clips, so these remain gated and are not faked.
- The parapet is a clean box. The still's subtler concrete texture is not reproduced.
- The Studio companion is not integrated.

---

# Hero restoration (owner decision: Phases 07 and 07B rejected)

The animated character was rejected after review. Problems: a visible size and appearance change after loading, movement that was barely perceptible, and a rooftop less refined than the approved still. The homepage is restored to the Phase 03F.2 composition. Only character-related changes were reverted:
- **`mascotAsset.ts`:** `MASCOT_ASSET` is `null` again. The approved still renders and their scene-specific grades (`src/assets/mascot/*`, untouched since before Phase 07) are shown.
- **`GltfMascot.tsx`:** the charcoal material override and the stand/jump gate are removed.
- **`MascotCanvas.tsx`:** the stage-framing view offset, the 3D parapet and contact shadow, and the added camera-side lights are removed. The original lighting is back.
- **`MascotStage.module.css`:** the original canvas area is back.
- **`webgl.ts`:** the original probe is back. The software-renderer exclusion is removed.
- **`hero.spec.ts`:** the Phase 07B annotation is removed.
- **The optimised GLB is no longer shipped.** It is kept for future work at `FLUX-assets/optimized/flux-cat-seated.meshopt-webp.glb`, next to the untouched original `flux-cat-seated.glb`.

**Verified on a hardware GPU** (production build):
- The stage is in still mode, with no canvas and no GLB or 3D chunk requested.
- The stage box is identical at 1.2 s and 6 s, so there is no size change or swap.
- All four scene looks apply in turn: tokyo, singapore, expressway, mumbai.
- Mobile uses the still. No page errors.
- Screenshots are in `docs/handoff/hero-restored/`.
