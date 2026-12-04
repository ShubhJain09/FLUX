# FLUX mascot — 3D asset specification

The integration is built and tested; the character itself is not. Until an approved model exists:
- **Production** shows static renders of the approved, polished character (`~/Projects/FLUX-assets/blender/flux-cat-phase-03b-1.blend`), rendered from a temporary copy with the stage camera: seated rear ¾ at the corner of a rooftop parapet, for the hero and (in a tall frame whose wall runs to the bottom of the hero) for phones, and a face crop for the Companion dock (`src/assets/mascot/`, provenance in `PROVENANCE.md`, script `scripts/render-mascot-fallback.py`). The old flat cat illustration is no longer used. Since Phase 03F the stills come in per-scene looks that crossfade with the footage, and the matching light colours, plus the gaze focus from the footage manifest, are ready for the rigged model (`mascot/characterScenes.ts`).
- **Development only:** a procedural reference rig (`/?mascot=reference`, ignored by production builds) verifies behaviour, framing and performance. It is **not** a design proposal.

The cat is a storytelling mascot. **Horizon is the logo.** Whether the mascot borrows Horizon's head and eye proportions is an open design decision.

## 1. File
| Item | Requirement |
|---|---|
| Format | glTF 2.0 binary (`.glb`), one file |
| Compression | **meshopt** (`gltfpack -cc`) or none. **Not Draco**: its decoder would load from a third-party CDN at runtime |
| Size | ≤ 1.5 MB (target 0.6–1.0 MB) |
| Geometry | 8k–15k triangles (hard limit 20k), one skinned mesh preferred, ≤ 4 bone influences per vertex |
| Materials | 2, glTF metallic-roughness: `Body`, `Eye` |
| Textures | None preferred (vertex colour or flat material). At most one 1024² texture (WebP/KTX2), optional ≤ 1K normal map |
| Licence | Original work owned by the project. No downloaded or generic cat models |

## 2. Orientation, scale and pose
- **+Y up, facing +Z, 1 unit = 1 m** (glTF convention). Apply all transforms. The root has scale 1 and no rotation.
- **Origin** on the floor, centred between the front paws.
- **Seated height 0.30–0.35 m.** Declare the exact value as `sittingHeight` in `src/features/landing/mascot/mascotAsset.ts`; the stage scales to 0.32 m.
- **Rest pose:** seated, looking straight ahead (+Z), tail resting on the floor curving to the character's right, ears upright.
- **Camera context:** ¾ rear view from behind-right (camera at (0.66, 0.60, −1.08) m, looking at (0, 0.235, 0)) with fov 30°. Most of what visitors see is the **back, head silhouette, ears and tail**; the face appears only on head turns. Prioritise a readable rear silhouette.
- **No root motion** in any clip. Scroll owns the jump path (code lifts the body about 0.3 m, then carries it forward and down out of frame).

## 3. Rig (exact names are required where marked)
| Node | Required name | Notes |
|---|---|---|
| Head bone | **`head`** | Aimed procedurally every frame: rotation about its **local +Y** turns the face toward the character's left, and about **local +X** tilts it. Orient the bone so its rest local axes match the model (Y up, Z forward). In Blender, point the head bone straight up and set the roll so local Z faces forward |
| Neck | `neck` | Recommended; not driven yet |
| Ears | `ear_L`, `ear_R` | One bone each (two allowed) |
| Tail | `tail_01` … `tail_06` | 6–8 bones in a chain |
| Spine | `hips`, `spine_01`, `spine_02`, `chest` | Used by the idle breathing and stand clips |
| Legs | free naming | Not referenced by code |
| Blink | shape key **`blink`** | 1.0 = both eyes fully closed. Preferred over a clip |

## 4. Animation clips (exact names, 30 fps, same rest pose, no scale keys)
Clips must animate **disjoint bone sets** so they can play together without additive maths.

| Clip | Type | Bones | Length | Driven by |
|---|---|---|---|---|
| `idle` | loop | spine and chest only (breathing, weight shift). Must not animate the head, ears or tail | 4–6 s | always on; weight = 1 − stand |
| `tailSway` | loop | tail chain only | 2.4–3 s | always on; weight follows `tailAmplitude` |
| `earFlick_L`, `earFlick_R` | one-shot, starts and ends at rest | one ear | 0.30–0.40 s | scrubbed by `earLeftProgress` / `earRightProgress`, every 6–12 s |
| `blink` | one-shot (fallback only) | eyelids | 0.16 s | used only if the `blink` shape key is missing |
| `stand` | scrubbed 0 → 1 | body and legs, not head, ears or tail | ~1 s | scroll 12–40 % of the hero |
| `jump` | scrubbed 0 → 1 | full body except the head aim | 1.0–1.2 s (crouch → leap → airborne) | scroll 55–95 % of the hero |
| `land`, `perch` | optional, reserved | — | — | later sections (Blind Spots perch, Studio frame) |

Behaviour that is code-driven, so no clip is needed:
- Head turns toward each scene's subject (`focus` in the footage manifest).
- Small idle wander every 4–9 s.
- A quick glance and ear perk on scene change.
- Blinks every 2.5–6 s, with occasional double blinks.

Source: `mascotBehavior.ts`, covered by unit tests.

## 5. Materials and look
- `Body`: base colour `#141418`–`#1A1A1F` (matte black, never pure #000), roughness 0.75–0.85, metallic 0, no emissive.
- `Eye`: separate material (colour still to be decided; the reference rig uses `#F4F0EB`), roughness about 0.35.
- Lighting in the stage: soft hemisphere light, a key light from the camera side, and a cool rim light from the footage side. There is no bloom or post-processing. The silhouette must read against dark video through the rim light alone.

## 6. Fallback stills (also required)
Transparent WebP/PNG at 2× resolution, rendered from the final model with matching lighting:
1. Hero seated, rear ¾ view (replaces the current cat still).
2. Perch pose.
3. Companion dock icon (52 px box, so 104 px at 2×).
4. Parapet-only plates (character hidden, same per-scene lighting) to sit beneath the canvas: the page hides the character still when the model is ready, and the parapet must stay.

These are used for reduced motion, phones under 700 px, Data Saver, devices with 2 GB of memory or less, missing WebGL and load failures.

## 7. Delivery and verification
1. Put the candidate at `public/mascot/candidate.glb` and open `/?mascotModel=/mascot/candidate.glb`. This works in development and in production preview, accepts same-origin paths only, and needs no rebuild.
2. The developer console lists any missing bone, clip or shape key, and warns if the measured height differs from `sittingHeight` by more than 25 %.
3. Once approved, set `MASCOT_ASSET` in `mascotAsset.ts`. Mode resolution then serves the model to capable devices and the stills to everyone else.
