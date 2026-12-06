# Third-party notices

FLUX has no project source-code licence. The terms below apply to their respective third-party components and assets.

## Code and fonts

| Component | Licence and notice |
| --- | --- |
| React and React DOM | [MIT](public/licenses/react-MIT.txt) |
| MapLibre GL JS | [BSD-3-Clause](public/licenses/maplibre-gl-BSD-3-Clause.txt) |
| deck.gl and luma.gl | MIT ([deck.gl](public/licenses/deck.gl-MIT.txt), [luma.gl](public/licenses/luma.gl-MIT.txt)) |
| Firebase JavaScript SDK | [Apache-2.0](public/licenses/firebase-Apache-2.0.txt) |
| Motion, Three.js, React Three Fiber, and Drei | MIT. See each package’s accompanying licence in the installed dependency tree. |
| Funnel Display, Funnel Sans, IBM Plex Mono | SIL Open Font License 1.1 ([Funnel Display](public/licenses/funnel-display-OFL.txt), [Funnel Sans](public/licenses/funnel-sans-OFL.txt), [IBM Plex Mono](public/licenses/ibm-plex-mono-OFL.txt)) |

The [lockfile](package-lock.json) records the dependency versions. Dependency packages carry their own licence and notice files. Existing notices served by the application are in [`public/licenses/`](public/licenses/).

## Mapping and datasets

- Bengaluru street geometry and topology use data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under the ODbL. The [Bengaluru fixture](fixtures/geo/bengaluru-cbd.json) records its source.
- Map tiles are served by [OpenFreeMap](https://openfreemap.org/) and use [OpenMapTiles](https://openmaptiles.org/) with on-map attribution. The Studio preview captures retain this attribution. Demo traffic readings are synthetic. [Preview provenance](src/assets/studio/PROVENANCE.md)

## Hero footage

The hosted city clips use the [Pexels License](https://www.pexels.com/license/). The [manifest](public/media/hero/scenes.json) records the source, title, and creator for each scene. The repository excludes the stock video files and their posters. [Footage setup](public/media/hero/README.md)

| Scene | Credit |
| --- | --- |
| Tokyo | [Dynamic Time-Lapse of Shibuya Crossing — Timo Volz](https://www.pexels.com/video/dynamic-time-lapse-of-shibuya-crossing-35488258/) |
| Singapore | [Night Traffic Timelapse in Singapore City — Timo Volz](https://www.pexels.com/video/night-traffic-timelapse-in-singapore-city-30570500/) |
| Expressway | [Dynamic Nighttime City Expressway Timelapse — Jakub Zerdzicki](https://www.pexels.com/video/dynamic-nighttime-city-expressway-timelapse-38721149/) |
| Mumbai | [Dramatic Aerial View of Mumbai Skyline at Night — Rajkumarrr comics](https://www.pexels.com/video/dramatic-aerial-view-of-mumbai-skyline-at-night-41169415/) |

The bundled night-city still is an [original procedural render](src/assets/hero/PROVENANCE.md). The [automated video fixtures](tests/fixtures/media/hero/README.md) are synthetic gradients. The Horizon symbol and FLUX wordmark are project brand assets.
