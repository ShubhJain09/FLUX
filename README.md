<p align="center">
  <img src="public/flux-favicon.svg" width="64" alt="FLUX Horizon symbol" />
</p>

<h1 align="center">FLUX — See the unseen flow</h1>

<p align="center">
  An urban traffic observability platform that reconstructs unknown road flows through linear algebra,<br />
  interactive 3D maps and mathematical verification.
</p>

<p align="center"><a href="https://flux-6983d.web.app"><strong>flux-6983d.web.app</strong></a></p>

![FLUX Studio on the Bengaluru CBD, exactly one solution](docs/handoff/phase-04c-screenshots/1-unique-solve.png)

## PS-08 — City Traffic Flow Solver

The problem statement asks for a program that:
1. turns the traffic conservation rule at every junction into equations;
2. solves for the unknown road flows;
3. clearly distinguishes **exactly one**, **no** and **multiple** solutions;
4. verifies results by substituting them back into the original equations.

FLUX does all four inside **Studio**, a spatial workspace built on a real city map. You load or build a directed road network, enter the few flows you know, and FLUX:
- writes the conservation equations;
- solves them exactly;
- shows which roads are **measured**, which are **calculated**, and which stay **unresolved**.

It never guesses an unresolved value. Instead it shows the relation that does hold, for example `c1 + s1 = 640`.

## What is real and what is synthetic
| Real | Synthetic or user-entered |
|---|---|
| Street geometry, one-way directions and junction topology from **OpenStreetMap** (Bengaluru, MG Road CBD) | **Every traffic reading.** OpenStreetMap has no traffic counts. Demonstration readings are labelled synthetic; users enter their own |
| Building footprints, with heights from OSM tags where present (otherwise estimated; massing is illustrative) | The **Harbourside** teaching network (fictional; schematic only) |
| The mathematics: every number on screen comes from the solver | Traffic animation (illustrative, never tracked vehicles) |

## Product overview
- **Studio modes**
  - **Model:** edit junctions, directed roads, boundary inflows and outflows, and readings, on the 3D map or the schematic.
  - **Solve:** classification, the generated equations, and per-road derivations (`s1 = 900 − n1 − c1 = 300`).
  - **Discover:** where to place the next sensor, and how many readings would resolve every road. Recommendations are locations, never values.
  - **Blackout:** switch sensors off and see which roads lose their value.
- **Verification by substitution.**
  - Every original junction equation is shown with the computed values substituted, along with in and out totals, the residual, and a pass/fail against `tol = 1e-9 × max(1, |boundary|, |readings|, |b|)`.
  - Progressive disclosure shows the coefficient matrix, the row-reduced echelon form, the rank and the free variables.
- **3D geography.** MapLibre GL and deck.gl over OpenFreeMap tiles provide:
  - extruded OSM buildings and analytical road ribbons styled by status;
  - selection grids, sensor posts and direction particles;
  - adaptive quality tiers.

  Without hardware WebGL, or when tiles are unreachable, Studio falls back to the schematic with identical mathematics.
- **Accounts** (required for Studio):
  - Google or email sign-in through Firebase Authentication. The destination is preserved through sign-in and sign-up.
  - A personal workspace in Cloud Firestore, where saves are revision-checked so nothing is silently overwritten.
  - **FLUX Control**, an administrator console that reads real Firestore counts and manages application-level suspension.
- **Public homepage:** a cinematic hero across four cities and interactive explanations of the method.
- **Help and legal pages** (public):
  - [Help Center](https://flux-6983d.web.app/help): searchable articles and FAQs.
  - [Contact & Support](https://flux-6983d.web.app/contact): topic-specific email links and GitHub Issues for non-sensitive reports.
  - [Privacy Policy](https://flux-6983d.web.app/privacy) and [Terms & Conditions](https://flux-6983d.web.app/terms).

| | |
|---|---|
| ![Multiple solutions](docs/handoff/phase-04c-screenshots/3-multiple-selected.png) | ![Physically infeasible](docs/handoff/phase-04c-screenshots/5-infeasible-selected.png) |
| ![Verification by substitution](docs/handoff/phase-04c-screenshots/2-unique-verify.png) | ![No solution: contradiction evidence](docs/handoff/phase-04c-screenshots/4-no-solution-verify.png) |

## Mathematical method
- **Unknowns:** one per directed road, positive along its direction.
- **Equations:** at every junction *j*,

  Σ out-flows − Σ in-flows = external inflow − external outflow.

  Each active reading fixes its road.
- **Solving:** the unknown-road subsystem `A x = b` is reduced by partial-pivot RREF. The engine (`src/core`) is framework-free TypeScript.
- **Classification:**
  - **No solution:** rank(A) < rank([A | b]). FLUX shows contradiction evidence, such as total inflow ≠ total outflow or an eliminated row `0 = k`, and never shows values.
  - **Exactly one:** rank(A) = rank([A | b]) = n.
  - **Multiple solutions:** rank(A) = rank([A | b]) < n. Only roads whose null-space component is zero get values; the rest keep `null`. Verification uses a clearly labelled representative member, with the free roads set to 0.
- **Physical feasibility (x ≥ 0, capacities)** is reported separately from the algebra. A unique answer that forces `s1 = −60` is shown as *Physically infeasible*: determined, but not traffic.
- **Two ranks are displayed and labelled:**
  - the reduced system over unknown roads, rank(A) of n;
  - the full system of junction equations stacked with readings, over all roads.
- **Sensor analysis** is structural:
  - candidate readings are ranked by the roads they would determine;
  - blackout reports the roads determined with every sensor on but not now.

More detail is in `docs/MATHEMATICS.md` and `docs/handoff/DECISIONS.md` (§D3).

## Architecture
| Layer | Technology |
|---|---|
| UI | React 19, TypeScript (strict), Vite 8, CSS modules, Motion |
| Engine | `src/core`: pure TypeScript with no React, DOM or Firebase imports |
| Map | MapLibre GL JS 6.20, deck.gl / luma.gl 9.4 (interleaved overlay), OpenFreeMap vector tiles |
| Accounts | Firebase Authentication and Cloud Firestore (Spark plan), lazy-loaded; deny-by-default `firestore.rules` |
| Hosting | Firebase Hosting (`firebase.json`: SPA rewrites, cache headers) |
| Tests | Vitest, Firestore rules tests on the emulator, Playwright (4 viewports) |

Where things live:
- `src/core`: solver, observability and feasibility.
- `src/features/studio`: Studio, split into `model/` (document, editor, scenarios, verification, derivation) and `state/`, `map/`, `schematic/`, `panel/`, `shell/`, `verify/`.
- `src/features/account`: sign-in, workspace and FLUX Control.
- `src/features/landing`: the homepage.
- `fixtures/geo/bengaluru-cbd.json`: the curated OSM network, built by `scripts/build-bengaluru-network.py`.

## Install and run
Requires Node 22.13+, 24 or 26+.

```sh
npm ci
npm run dev        # homepage at http://localhost:5173
```

**Studio requires sign-in.** Choose one of:
- **Your own Firebase project:**
  - Copy `.env.example` to `.env.local` and fill in the four `VITE_FIREBASE_*` web-config values.
  - Enable Email/Password and Google in Firebase Authentication.
  - Deploy `firestore.rules`.
  - Step-by-step instructions are in `docs/handoff/FIREBASE_SETUP.md`.
- **Local emulators (no credentials):**
  - Run `npm run emulators` (needs Java 11+), then start Vite with `VITE_FIREBASE_EMULATORS=true npm run dev`.
  - Emulator mode always uses the `demo-flux` project and never contacts a real one.

Without either, the homepage works and Studio states that sign-in is unavailable.

**Hero footage.**
- The licensed clips are not in the repository.
- Place these files in `public/media/hero/`:
  - `{tokyo,singapore,expressway,mumbai}-1080.{webm,mp4}`
  - `*-720.mp4`
  - `*-poster.webp`
- Sources and credits are in `public/media/hero/scenes.json`; processing is in `scripts/process-hero-footage.sh`.
- Without the clips, the hero shows still posters.

## Tests
```sh
npm run typecheck && npm run lint
npm test                 # engine, Studio model and Harbourside acceptance
npm run test:rules       # Firestore security rules on the emulator
npm run test:accounts    # sign-up, reset, protected routes, workspace persistence, admin role (emulators)
npm run test:browser     # full UI suite (emulators) and an unconfigured-deployment suite
npm run build
```

Results of the final release run:

| Suite | Result |
|---|---|
| Unit tests | 133 / 133 |
| Firestore rules | 14 / 14 |
| Account flows | 5 / 5 |
| Unconfigured deployment | 3 / 3 |
| Browser suite | 199 passed, 0 failed (33 skips by design on some viewports), including the Help, Contact, Privacy and Terms pages |
| Typecheck, lint, production build | clean |

**Manual production checks on the live site** (owner's Google account), all passed:
- Open Studio redirects to sign-in.
- Google sign-in returns to Studio.
- Saving a network to My Workspace works.
- FLUX Control is available to the administrator.
- Signing out locks Studio again.

## Deployment
```sh
npm run build
npx firebase deploy --only hosting --project <your-project>
```

`firebase.json` serves `dist/` with rewrites for every app route. Netlify and Vercel equivalents are provided in `public/_redirects` and `vercel.json`.

## Support
- Email: [workspaceshubhjain@gmail.com](mailto:workspaceshubhjain@gmail.com) for questions, privacy and account-data requests, and private security reports.
- [GitHub Issues](https://github.com/ShubhJain09/FLUX/issues) for non-sensitive bugs and suggestions. Never post credentials, private account data or vulnerabilities there.
- FLUX is an independent, non-commercial educational project maintained by its developer. No source-code licence is granted at this time; third-party licences are listed in `public/licenses/`.

## Data provenance and third-party attribution
- **Map data:** © OpenStreetMap contributors (ODbL). Tiles come from OpenFreeMap / OpenMapTiles and are attributed on the map.
- **Hero footage:** Pexels License, credited per clip in `public/media/hero/scenes.json`. The clips are not redistributed in this repository.
- **Libraries:** React (MIT), MapLibre GL JS (BSD-3-Clause), deck.gl and luma.gl (MIT), Firebase JS SDK (Apache-2.0), all with licence texts in `public/licenses/`.
- **Fonts:** Funnel Display, Funnel Sans and IBM Plex Mono (SIL OFL 1.1).
- Licence texts are in `public/licenses/`.
- **Brand:** the Horizon symbol and FLUX wordmark are the project's own brand assets.

## Known limitations
- **No feasible ranges:** ranges for unresolved roads under x ≥ 0 are not computed (no LP solver). Studio shows exact relations only.
- **Hardware WebGL:** the 3D map needs it; other environments use the schematic.
- **Hosting quota:** Firebase Spark allows 360 MB of transfer per day. A desktop homepage visit streams about 23 MB of 1080p video, so heavy traffic can exhaust the daily quota.
- **Email delivery:** delivery of verification and password-reset emails to a real inbox has not been confirmed.
- **Legal review:** the Privacy Policy and Terms have not been reviewed by a lawyer. Account deletion is handled manually on request.
- **Admin scope:** FLUX Control manages application-level access. Firebase Auth accounts are disabled or deleted in the Firebase Console.
- **No mobile Studio layout:** below 900 px the Studio panels stack.

## Documentation
- `docs/handoff/DECISIONS.md`: engineering decisions.
- `docs/MATHEMATICS.md`, `docs/ARCHITECTURE.md`, `docs/PRD.md`.
- Release and phase reports in `docs/handoff/`, including `PHASE_08_RELEASE_REPORT.md`, `PHASE_06_ACCOUNTS_REPORT.md` and `FIREBASE_SETUP.md`.
- Reports reference additional screenshot evidence that is kept locally rather than in the repository.
