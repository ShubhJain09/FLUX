# Hero footage

[`scenes.json`](scenes.json) records the four approved scenes and their Pexels credits. Their video
and poster files are intentionally absent from a clean checkout. With no local encodes, Vite selects
[`still.json`](still.json) and the hero shows its bundled night-city still without playback controls.

## Install the approved footage locally

1. Obtain the clips independently from the source URLs in `scenes.json` under the applicable stock
   terms. The [sourcing record](../../../docs/handoff/HERO_MEDIA_SOURCING.md) lists the input filenames,
   trims, and grades used to produce the approved variants.
2. Use the encoding instructions in the sourcing record or run the tracked processing script with
   `RAW` pointing to your input directory and `OUT` pointing to a separate output directory. The script
   needs `ffmpeg`, `ffprobe`, `python3`, and `cwebp`. It also expects a local-only review input. Use the
   individual encoding instructions if you have only the four approved clips.
3. Copy each scene's `*-1080.webm`, `*-1080.mp4`, `*-720.mp4`, and `*-poster.webp` into this directory.
   Restart Vite or rebuild the preview. The filenames in the manifest must match the installed files.
4. See [Testing](../../../docs/TESTING.md) for the optional playback check.

`VITE_HERO_MANIFEST_URL` overrides automatic selection for a separately hosted manifest or a development
fixture. Set it before starting Vite or building. Keep local and hosted media consistent with the manifest.

## Manifest format

To add a city, place its encodes and poster here and add an entry (paths are relative to this file):

```json
{ "id": "tokyo",
  "sources": [{ "src": "tokyo-1080.webm", "type": "video/webm" }, { "src": "tokyo-1080.mp4", "type": "video/mp4" }],
  "compactSources": [{ "src": "tokyo-720.mp4", "type": "video/mp4" }],
  "poster": "tokyo-poster.webp",
  "durationMs": 8000,
  "focus": { "x": 0.66, "y": 0.42 },
  "credit": { "title": "…", "author": "…", "licence": "Pexels License", "url": "https://www.pexels.com/video/…" } }
```

Entries without a complete `credit` are rejected. Keep stock video and posters out of Git and follow the
source licence for any separately hosted media. Credits remain in the tracked manifest.
