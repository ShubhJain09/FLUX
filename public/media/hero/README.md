# Hero footage

`scenes.json` lists licensed footage for the hero. It is empty until footage is approved, and the
production hero then shows its polished still with no playback controls (DECISIONS D7).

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

Entries without a complete `credit` are rejected. Raw video and posters in this folder are git-ignored on
purpose: stock licences forbid redistributing unaltered files, so host them with the deployment instead of
committing them to a public repository. Specification: `docs/handoff/HERO_MEDIA_SOURCING.md`.
