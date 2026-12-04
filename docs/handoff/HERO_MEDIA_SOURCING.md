# Hero footage — requirements and sourcing options

**State:** no licensed footage exists in the repository. The only local videos are private motion references, which can never be used. `public/media/hero/scenes.json` is therefore empty, and the hero shows an **original procedural night-city still** (`src/assets/hero/`, provenance in `PROVENANCE.md`, script `scripts/render-hero-city-still.py`) with no playback controls (DECISIONS D7). Footage replaces it per scene through the manifest; the still remains the poster fallback. Footage is atmospheric only: it is never presented as live data or as traffic measurements.

## 0. Phase 03F footage record (2026-12-04)
Originals: `~/Projects/FLUX-assets/footage/raw/` (SHA-256 verified unchanged after processing). Processed set, 4K candidates and the
JSON processing record: `~/Projects/FLUX-assets/footage/processed/` via `scripts/process-hero-footage.sh [--with-4k]`. Review boards:
`~/Projects/FLUX-assets/footage/review/`. Web encodes are copied to `public/media/hero/` (git-ignored; only `scenes.json` is tracked).

**Identity verification.** File names were not trusted. Each clip was matched by opening its Pexels page in a real browser and
comparing the page's preview image with our extracted frame, plus resolution and duration.

**Active scenes (Phase 03F.1, owner's order):**

| # | Scene | File | Verified identity | Trim · fps · treatment |
|---|---|---|---|---|
| 01 | Tokyo | `15034370_3840_2160_60fps.mp4` | "Dynamic Time-Lapse of Shibuya Crossing" · Timo Volz · [Pexels 35488258](https://www.pexels.com/video/dynamic-time-lapse-of-shibuya-crossing-35488258/) | 13.0 s + 9.0 s · 30 fps · highlight roll-off; video screens on the right building (Rakuten/Cebu Pacific screen, DMM poster with an actor's face) and the 17LIVE banner softened |
| 02 | Singapore | `13090962_3840_2160_60fps.mp4` | "Night Traffic Timelapse in Singapore City" · Timo Volz · [Pexels 30570500](https://www.pexels.com/video/night-traffic-timelapse-in-singapore-city-30570500/) | 4.0 s + 9.0 s · 30 fps · highlight roll-off; BYD car advert, health-product lightboxes and the red promotional panel softened (People's Park Centre building name kept) |
| 03 | Expressway | `16450085_1920_1080_25fps.mp4` | "Dynamic Nighttime City Expressway Timelapse" · Jakub Zerdzicki · [Pexels 38721149](https://www.pexels.com/video/dynamic-nighttime-city-expressway-timelapse-38721149/) — **location not stated, so labelled generically** | 9.0 s + 9.0 s · native 25 fps · shadow lift; signage is already blurred at source |
| 04 | Mumbai | `17631719_3840_2160_60fps.mp4` | "Dramatic Aerial View of Mumbai Skyline at Night" · Rajkumarrr comics · [Pexels 41169415](https://www.pexels.com/video/dramatic-aerial-view-of-mumbai-skyline-at-night-41169415/) | 3.5 s + 8.5 s · 30 fps · gentle mid lift |

All four use the **Pexels License**. "Softened" means a feathered local blur with ≈10 % darkening (`soft:` boxes in
`scripts/process-hero-footage.sh`), so panels still glow as light but brands and faces are no longer legible.

**Not used:**
- `11724587-uhd_3840_2160_30fps.mp4` ("Night Traffic in Manhattan", Jan Pischke): **rejected by the owner for poor sharpness**.
- `5025258-hd_1920_1080_30fps.mp4` (Marine Drive, vinay chuphal): daytime.
- `de0dd72e55.mp4`: **source and location unknown**; review copy only, never in a production manifest.

The owner-supplied file mapping was swapped twice: `17631719` is Mumbai (not Singapore), `13090962` is Singapore (not Mumbai),
`15034370` is Tokyo (not the expressway) and `16450085` is the expressway (not Tokyo).

**Encodes (no audio, Lanczos downscale, no upscaling):** 1080p VP9 3.8–5.5 MB, 1080p H.264 5.2–6.1 MB, 720p H.264 2.2–3.1 MB,
posters 137–139 KB; 4K H.264 candidates for the three 4K sources (not served).

**Rights note:** stock licences do not clear trademarks or likeness; prominent advertising was softened as above. Shop and building
names (TSUTAYA, L'OCCITANE, People's Park Centre) remain as part of the place. Crowds in Tokyo are too small to identify. All footage is
atmospheric and does not represent live traffic or measurements.

## 1. Delivery requirements (per city: Tokyo, Singapore, Mumbai, New York)
| Item | Requirement |
|---|---|
| Content | Elevated or aerial traffic flow, dusk or night preferred. No identifiable faces. No prominent logos, billboards or adverts. Subject weighted to the **right half**: the left ~40 % sits under a dark scrim and the headline |
| Length | 7–10 s per city (`durationMs`). Shorter clips loop until the scene's time is up, so seamless loops look best |
| Encodes | 1920×1080 **WebM VP9** (two-pass or CRF ~32, ≈3–4 Mbit/s); 1920×1080 **MP4 H.264** High (CRF ~23, `+faststart`); 1280×720 MP4 as `compactSources` (≈1.5–2.5 Mbit/s). 24–30 fps, **no audio track** |
| Poster | WebP or AVIF, ≤ 150 KB, **the first frame of the clip**, so the poster-to-video change is invisible |
| Grade | Dark and low-contrast enough for off-white text over the scrim. Keep the scrim; adjust the grade instead |
| Manifest | One entry per city in `public/media/hero/scenes.json` with a complete `credit` (title, author, licence, URL). Entries without credit are rejected. Optional `focus` sets where the mascot looks |
| Hosting | Raw files in `public/media/hero/` are **git-ignored**: stock licences forbid redistributing unaltered files. Deploy them with the site or from a CDN; never commit them to a public repository |

Example encode, after trimming to a loop and grading:
```sh
ffmpeg -i tokyo-src.mp4 -t 8 -vf "scale=1920:-2,fps=30" -an -c:v libvpx-vp9 -b:v 0 -crf 32 -row-mt 1 tokyo-1080.webm
ffmpeg -i tokyo-src.mp4 -t 8 -vf "scale=1920:-2,fps=30" -an -c:v libx264 -profile:v high -crf 23 -pix_fmt yuv420p -movflags +faststart tokyo-1080.mp4
ffmpeg -i tokyo-src.mp4 -t 8 -vf "scale=1280:-2,fps=30" -an -c:v libx264 -crf 25 -pix_fmt yuv420p -movflags +faststart tokyo-720.mp4
ffmpeg -i tokyo-1080.mp4 -frames:v 1 -q:v 75 tokyo-poster.webp
```

## 2. Sourcing options (researched 2026-12-03; not downloaded, not purchased)
Every URL below was opened and its title, creator, resolution, duration and licence read from the page. **Not yet verified, so watch each clip before choosing:**
- framing (where the subject sits relative to the left scrim);
- billboards and logos;
- faces in street-level shots;
- camera motion and loop points;
- time of day where marked "?".

| City | Clip (page) | Creator | Source facts | Notes | Fit |
|---|---|---|---|---|---|
| Tokyo | [Dynamic Time-Lapse of Shibuya Crossing](https://www.pexels.com/video/dynamic-time-lapse-of-shibuya-crossing-35488258/) | Timo Volz | 3840×2160, 0:31, 60 fps | Aerial, night. Check the large screens and adverts | **Primary** |
| Tokyo | [Busy Tokyo Intersection Timelapse](https://www.pexels.com/video/busy-tokyo-intersection-timelapse-35488300/) | Timo Volz | 3840×2160, 0:23, 59.94 fps | Aerial; time of day ? | Backup |
| Singapore | [Night Traffic Timelapse in Singapore City](https://www.pexels.com/video/night-traffic-timelapse-in-singapore-city-30570500/) | Timo Volz | 3840×2160, 0:19, 60 fps | Night street traffic (Chinatown tags); check shop signs | **Primary** |
| Singapore | [Aerial View of Busy Singapore Overpass](https://www.pexels.com/video/aerial-view-of-busy-singapore-overpass-35200144/) | Florian Delée | 3840×2160, 0:17, 59.94 fps | Drone shot of an overpass near Marina Bay; time of day ? | Backup |
| Mumbai | [Dramatic Aerial View of Mumbai Skyline at Dusk](https://www.pexels.com/video/dramatic-aerial-view-of-mumbai-skyline-at-dusk-41169416/) | Rajkumarrr comics | 3840×2160, 0:16, 59.94 fps | Dusk drone shot, Marine Drive / Sea Link; skyline-led | **Primary** |
| Mumbai | [Vehicles Traveling on Highway](https://www.pexels.com/video/vehicles-traveling-on-highway-5025258/) | vinay chuphal | 1920×1080, 0:31, 29.97 fps | Marine Drive traffic time-lapse; time of day ? | Backup |
| Mumbai | [Mumbai road traffic](https://pixabay.com/videos/mumbai-india-road-traffic-cars-24544/) | nilsalunkhe1903 | 1920×1080, duration not shown | Evening time-lapse; Pixabay licence | Fallback |
| New York | [Night Traffic in Manhattan](https://www.pexels.com/video/night-traffic-in-manhattan-11724587/) | Jan Pischke | 3840×2160, 0:25, 30 fps | Night time-lapse; check billboards | **Primary** |
| New York | [Aerial View of Columbus Circle](https://www.pexels.com/video/aerial-view-of-columbus-circle-in-new-york-city-32290195/) | Kelly Leonard | 3840×2160, 1:01, 29.97 fps | High-angle drone shot; probably daytime | Backup |

Mumbai is the gap: no verified 4K, elevated, evening clip near CSMT was found. Rejected clips:
- portrait-only Shibuya aerials;
- a Times Square time-lapse (billboard trademarks);
- a Mixkit clip under its **Restricted** licence, which is non-commercial and 720p only.

## 3. Licence summary
- **[Pexels License](https://www.pexels.com/license/):**
  - Free; no attribution required; modification allowed; website background use is fine.
  - Not allowed: selling unaltered copies, redistributing on stock or wallpaper platforms, implying endorsement by people or brands shown, or showing identifiable people negatively.
- **[Pixabay Content License](https://pixabay.com/service/license-summary/):**
  - Free; no attribution required.
  - No standalone redistribution of unaltered files.
  - Recognisable trademarks or brands may not be used commercially in relation to goods or services.
- **Neither licence clears trademarks or personality rights.** Choose aerial shots, and blur or darken adverts.
- **FLUX credits each clip anyway** through the manifest's `credit` field. A visible credits listing is a remaining task.
