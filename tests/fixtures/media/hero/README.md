# Hero media test fixtures

Synthetic abstract gradients generated with `ffmpeg` (`gradients` source, VP9, 1280×720, 8 s, ~20 KB each).
They exist only so automated tests can exercise real video playback, progress, crossfades and errors.
They are **not footage**, carry no traffic information and must never be shipped. Licensed footage goes in
`public/media/hero/` with its own `scenes.json` (see `docs/handoff/HERO_MEDIA_SOURCING.md`).

Manual preview: `VITE_HERO_MANIFEST_URL=/tests/fixtures/media/hero/scenes.json npm run dev`.
