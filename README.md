# FLUX — See the unseen flow.

**Urban traffic observability, powered by mathematics.**

![See the unseen flow. A graphite architectural study of a street junction with restrained directional overlays and the FLUX Horizon lockup.](docs/assets/brand/readme-hero.webp)

[Live application](https://flux-6983d.web.app/) · [Open Studio](https://flux-6983d.web.app/studio) · [Documentation](#documentation) · [Help Center](https://flux-6983d.web.app/help)

## Understand what the network can tell you

Traffic sensors see individual roads. Even a few readings can reveal flows elsewhere when the network and its boundary flows are known. FLUX writes a conservation equation at every junction, solves the resulting system, and shows which road values follow from the evidence. When several distributions fit, it exposes the uncertainty and helps identify where another measurement could resolve it.

FLUX grew out of **PS-08 City Traffic Flow Solver**, which called for equation generation, classification of solutions, and verification by substitution. Studio puts that method in an editable city workspace.

## Inside FLUX Studio

![FLUX Studio on the Bengaluru CBD map. The Solve panel identifies one solution and the observability ledger shows six determined roads.](docs/assets/screenshots/studio-solve.webp)

*Bengaluru CBD in Solve. Street geometry is real. The demonstration readings are synthetic. Studio requires a FLUX account.*

[View substitution evidence](docs/assets/screenshots/studio-verification.webp) · [See the public landing page](docs/assets/screenshots/public-landing.webp)

### Four modes, one network

| Mode | What you can do |
| --- | --- |
| **Model** | Build and edit a directed network. Set junction boundaries, road capacities, and sensor readings. |
| **Solve** | Calculate determined flows, inspect equations and derivations, and verify results against the original junctions. |
| **Discover** | Compare additional measurement locations by the roads they could resolve. Supply a reading in Model to recalculate. |
| **Blackout** | Disable active readings and see which roads lose their determined values. Restore the original readings to compare. |

![Discover points to an unresolved corridor where an additional reading could restore determinacy. Blackout shows how removing a reading changes the same network from six determined roads to two.](docs/assets/diagrams/discover-blackout.svg)

## The mathematics behind a result

At a junction, the total entering must match the total leaving. In the synthetic three-corridor example, the boundary flow is 900 vehicles/hour. Two readings fix the north and central corridors at 260 and 340.

```text
900 = 260 + 340 + s
s   = 300 vehicles/hour
```

| Outcome | What it means |
| --- | --- |
| **Unique** | The equations fix every unknown road. Here the south corridor carries 300 vehicles/hour. |
| **Multiple** | Several distributions fit. With the central reading removed, the north corridor is still fixed, and only the combined central and south flow of 640 vehicles/hour is known. |
| **Inconsistent** | No assignment satisfies all the inputs. Studio shows evidence such as a boundary imbalance or a contradictory eliminated row. |

![Three-corridor observability example. The north corridor stays determined at 260 vehicles per hour. The central and south corridors remain individually unknown and sum to 640.](docs/assets/diagrams/observability.svg)

**Individual-road observability** asks whether a specific road has the same value in every solution. **Physical feasibility** asks whether those values obey non-negativity and any configured capacities. For example, an algebraically unique result can force a negative flow and fail the physical check.

**Verification by substitution** independently puts the solution back into the original junction balances, then compares each residual with the displayed tolerance. For multiple solutions, the verification view labels the representative it checks and keeps unresolved roads unassigned in the network.

[Mathematical method and worked example](docs/MATHEMATICS.md) · [Computation pipeline](docs/assets/diagrams/computation.svg)

## What FLUX brings together

- **Sparse readings, explicit uncertainty.** Reconstruct only the values the inputs determine, show relationships among unresolved roads, and inspect the evidence behind each result.
- **Sensor planning and resilience.** Use rank and coverage to compare measurement locations and explore the effect of losing an active reading.
- **Geographic and schematic editing.** Work with the same network on a real map or in the 2D schematic, with a shared selection and inspector.
- **Authenticated workspaces.** Save projects to Cloud Firestore with revision checks. FLUX Control provides scoped administrative access and application-level suspension.

## Architecture

![System architecture. The React Studio derives results from an independent TypeScript engine, renders them on a map or schematic, and stores workspace documents separately through Firebase.](docs/assets/diagrams/architecture.svg)

React and TypeScript power the interface, with Vite, CSS Modules, and Motion. The independent TypeScript engine builds and solves the traffic equations in the browser. MapLibre GL JS and deck.gl render the geographic view using OpenStreetMap data and OpenFreeMap tiles. Studio also provides a schematic for the same network.

Firebase Authentication gates Studio. Cloud Firestore persists workspace documents and account metadata. Firebase Hosting serves the application. The solver and verification work on the network document independently of cloud persistence.

[Architecture and data flow](docs/ARCHITECTURE.md)

## Quickstart

Use **Node 24 LTS** and the bundled npm. See the setup guide for the full supported Node range.

[Getting started](docs/GETTING_STARTED.md)

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The homepage, Help, Contact, Privacy, and Terms work without Firebase configuration. A clean checkout displays the bundled hero still.

[Install optional licensed footage](public/media/hero/README.md)

For Studio, put **JDK 21** on your path and start the emulators. Run the second command in another terminal.

```sh
npm run emulators
VITE_FIREBASE_EMULATORS=true \
  npm run dev
```

The Auth and Firestore emulators use the isolated `demo-flux` project. Create a local test account to open Studio.

[Configure a separate Firebase project](docs/handoff/FIREBASE_SETUP.md)

## Engineering quality

**352 default automated passes, plus 3 optional passes.** These are the verified Phase 11B local results. GitHub Actions reports hosted checks separately.

| Check | Local result |
| --- | ---: |
| Unit tests | 133 passed |
| Firestore security rules | 14 passed |
| Account flows | 5 passed |
| Default browser regression | 196 passed, 36 skipped |
| Unconfigured deployment | 4 passed |
| Optional licensed footage | 3 passed separately |

Type checking, ESLint, and the production build also passed. The browser suite covers desktop, mobile, and reduced-motion configurations.

[Test commands and coverage](docs/TESTING.md) · [CI workflow](.github/workflows/ci.yml)

## Documentation

| Build and understand | Maintain and contribute |
| --- | --- |
| [Getting started](docs/GETTING_STARTED.md) | [Roadmap](docs/ROADMAP.md) |
| [Architecture](docs/ARCHITECTURE.md) | [Changelog](CHANGELOG.md) |
| [Mathematics](docs/MATHEMATICS.md) | [Security](SECURITY.md) |
| [Testing](docs/TESTING.md) | [Support](SUPPORT.md) |
| [Firebase setup](docs/handoff/FIREBASE_SETUP.md) | [Contributing](CONTRIBUTING.md) |
| [Product requirements and history](docs/PRD.md) | [Third-party notices](THIRD_PARTY_NOTICES.md) |

## Data and limitations

- **Geography and traffic.** Bengaluru roads and junction geometry come from OpenStreetMap. Building footprints follow the map data, with estimated heights where source tags are missing. Demonstration readings are synthetic, custom readings are user-entered, and map particles illustrate direction and flow. Harbourside is a fictional teaching network.
- **Mathematical scope.** The model assumes steady-state flow and known boundary inputs. It does not estimate queues or travel times, handle noisy observations statistically, or compute general capacity-constrained feasibility and feasible ranges.
- **Rendering and access.** The geographic view depends on hardware WebGL and tile availability. Studio falls back to the schematic and stacks its panels on narrow screens. Keyboard and reduced-motion checks cover selected flows. A comprehensive assistive-technology audit is still pending.
- **Hosting and accounts.** The hosted site uses Firebase Hosting’s Spark plan, where media-heavy visits count against transfer quotas. Real-inbox delivery of verification and password-reset emails remains unverified. Account deletion is handled manually.

## Support and licensing

[Help Center](https://flux-6983d.web.app/help) · [Contact](https://flux-6983d.web.app/contact) · [Privacy](https://flux-6983d.web.app/privacy) · [Terms](https://flux-6983d.web.app/terms)

Use the support mailbox for account help or private requests. For security disclosures, follow the reporting policy.

[workspaceshubhjain@gmail.com](mailto:workspaceshubhjain@gmail.com) · [Private security reporting](SECURITY.md)

FLUX is an independent educational project. Its source is publicly viewable and no project source-code licence is granted. The third-party notices record the applicable library, font, map data, and footage terms.

[Third-party notices](THIRD_PARTY_NOTICES.md) · [Graphics and screenshot provenance](docs/assets/README.md)
