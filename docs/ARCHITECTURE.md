# Architecture

FLUX runs the traffic model and verification in the browser. Studio derives its results from a single network document. The map and schematic present those results, while account and workspace services handle identity and persistence.

![FLUX system architecture showing browser presentation, the independent solver, geographic rendering, and Firebase services.](assets/diagrams/architecture.svg)

## Runtime

| Layer | Implementation |
| --- | --- |
| Public site and Studio | React, strict TypeScript, Vite, CSS Modules, and Motion. Studio, account pages, and public information pages load on demand. |
| Mathematical engine | Framework-independent TypeScript in [`src/core`](../src/core). It validates inputs, builds equations, reduces matrices, classifies results, and evaluates determinacy and physical bound evidence. |
| Studio state and evidence | A React context and reducer manage a versioned document. Pure view models derive one current result for the map, schematic, inspector, Discover, and Blackout. The verification model independently checks original junction balances. |
| Geographic view | MapLibre GL JS and deck.gl use a curated OpenStreetMap network and tiles served by OpenFreeMap. The 2D schematic uses the same document and results. |
| Identity and workspaces | Firebase Authentication and Cloud Firestore. Studio waits for sign-in before loading. Firestore rules enforce access. |
| Hosting | Firebase Hosting serves the Vite build with explicit SPA rewrites and cache headers. |

## From edit to result

1. Studio edits a [versioned document](../src/features/studio/model/document.ts) with a canonical directed network, layout, and optional geographic road geometry. IDs tie roads, measurements, labels, and map geometry together. Display names can change independently.
2. The [Studio reducer](../src/features/studio/state/StudioStore.tsx) applies the edit. The [derived view](../src/features/studio/state/studioView.ts) rebuilds the current solve, verification, and mode-specific outputs from the document.
3. The canvas, inspector, and evidence panel read those outputs. Zero is a known value, `null` is unknown, and calculated values stay separate from source measurements. Map tiles supply context and have no effect on the equations.
4. A local network can be restored from browser storage or exported as JSON. Cloud saves persist the document and a summary. A revision check in the Firestore transaction rejects stale saves and the rules enforce revision progression.

## Rendering and geography

Bengaluru's curated OSM fixture supplies road geometry, directed connections, and junction positions. OpenFreeMap supplies the background tiles. Building geometry is illustrative where heights are estimated, and particles communicate direction and volume without representing tracked vehicles.

Studio supports geographic 3D, plan view, and the schematic. Network editing uses the same document in the map and schematic. Studio switches to the schematic when hardware WebGL or tiles are unavailable. Narrow layouts stack the workspace panels. [Geographic fixture](../fixtures/geo/bengaluru-cbd.json) · [Studio closeout](handoff/PHASE_04C_CLOSEOUT_REPORT.md)

## Identity and access

Studio's route gate provides the sign-in experience. [Firestore rules](../firestore.rules) separately enforce ownership, application suspension, and administrator access. Administrator roles are managed through trusted Firebase tooling. FLUX Control can report stored profile and workspace counts and suspend application access. Firebase Authentication account disablement and deletion are managed outside FLUX Control.

Public routes work without cloud configuration. Local Studio and account checks use the Auth and Firestore emulators under `demo-flux`. See [Getting started](GETTING_STARTED.md) and [Firebase setup](handoff/FIREBASE_SETUP.md).

## Source map

| Path | Responsibility |
| --- | --- |
| [`src/app`](../src/app) | Browser entry and route selection |
| [`src/core`](../src/core) | Network types, algebra, equations, constraints, and observability |
| [`src/view-models`](../src/view-models) | Shared computed presentation data |
| [`src/features/studio`](../src/features/studio) | Editor, modes, visualization, verification, and persistence controls |
| [`src/features/account`](../src/features/account) | Authentication, workspace services, and FLUX Control |
| [`src/features/landing`](../src/features/landing) | Public landing and interactive demonstrations |
| [`src/features/info`](../src/features/info) | Help, contact, privacy, and terms |
| [`fixtures`](../fixtures) and [`tests`](../tests) | Reference networks and regression suites |

See [Mathematics](MATHEMATICS.md) for the solver contract, [Product requirements](PRD.md) for the original scope, and [Roadmap](ROADMAP.md) for proposals.
