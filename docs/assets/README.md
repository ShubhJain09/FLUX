# Repository graphics

These assets document the product and its engineering. Brand artwork, explanatory diagrams, and application captures have separate sources.

## Brand

| Asset | Format | Use |
| --- | --- | --- |
| [README banner](brand/readme-hero.webp) | 1640 × 656 WebP | Repository opening |
| [GitHub social preview](brand/github-social-preview.jpg) | 1280 × 640 JPEG | Proposed repository sharing image |

Both layouts use the approved [Horizon symbol and wordmark](../design/landing-v1-approved/assets/brand) and the bundled Funnel Display and Funnel Sans fonts. The background is an original generated architectural study composed for FLUX. The depicted junction is fictional and the arrows are illustrative. No stock footage or third-party reference images are used. The approved source marks retain their original files and metadata.

## Diagrams

| Asset | What it depicts |
| --- | --- |
| [System architecture](diagrams/architecture.svg) | Browser state, independent solver, rendering, geography, and Firebase services |
| [Computation pipeline](diagrams/computation.svg) | Input validation, equation generation, row reduction, determinacy, physical bounds, and substitution |
| [Individual-road observability](diagrams/observability.svg) | One known corridor and two unresolved corridors in the synthetic example |
| [Discover and Blackout](diagrams/discover-blackout.svg) | The effect of adding or removing one independent reading in that example |

The static SVGs contain their titles, descriptions, and system-font text without remote dependencies. The [scenario definitions](../../src/features/studio/model/scenarios.ts) and [tests](../../tests/unit/studio-model.test.ts) supply the numbers used in the explanatory diagrams. The diagram sources and the [mathematics guide](../MATHEMATICS.md) provide text alternatives.

## Product captures

| Capture | State |
| --- | --- |
| [Public landing](screenshots/public-landing.webp) | Media-free clean-checkout fallback with the static rooftop cat |
| [Studio Solve](screenshots/studio-solve.webp) | Bengaluru CBD in the geographic 3D view, using the unique-solution scenario |
| [Studio verification](screenshots/studio-verification.webp) | Unique solution substituted into the original equations on the schematic |
| [Studio Discover](screenshots/studio-discover.webp) | Multiple-solution scenario showing candidate readings |
| [Studio Blackout](screenshots/studio-blackout.webp) | Central sensor unavailable, with two of six roads still determined |

Screenshots were captured at 1600 × 920 from a local production preview of the Phase 11B baseline in Chrome with reduced motion, using the `demo-flux` emulators and the built-in synthetic scenarios. The account menu is closed. The initials visible on the Studio toolbar belong to a test account. Captures were encoded as WebP without compositing or replacing interface content. The geographic capture preserves the OpenFreeMap, OpenMapTiles, and OpenStreetMap attribution displayed in Studio. [Third-party notices](../../THIRD_PARTY_NOTICES.md)
