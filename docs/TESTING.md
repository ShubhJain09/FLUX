# Testing FLUX

Install dependencies with `npm ci` and use Node 24 LTS. Use JDK 21 for the emulator suites and confirm `java -version` reports it. Make loopback ports `8080`, `9099`, and `4175`–`4177` available before running browser suites. Stop any separately started emulator session first and run the emulator-dependent commands sequentially.

## Local checks

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

Type checking includes the application and the restricted core configuration. Unit tests cover the engine, reference fixtures, view models, and presentation logic. The production build currently reports large lazy chunks for maps, the optional mascot preview, and Firestore. The warning is visible in build output.

## Chromium and Firebase

Install the Chromium build pinned by the project. On Linux CI, use the second install command to include system dependencies.

```sh
npx --no-install playwright install chromium
```

```sh
npx --no-install playwright install --with-deps chromium
```

Run these suites in order from the repository root.

```sh
npm run test:rules
npm run test:accounts
npm run test:browser
```

| Command | Coverage |
| --- | --- |
| `npm run test:rules` | Firestore document access, cross-account isolation, role restrictions, and suspension behavior against `demo-flux`. |
| `npm run test:accounts` | Email sign-up and sign-in, reset behavior, protected routes, revision conflicts, and administrator access with emulator-backed Chromium tests. |
| `npm run test:browser` | Chromium at desktop and mobile viewports and with reduced motion, followed by a separate build with Firebase disabled. The main suite starts `demo-flux` and uses a local production preview. |

The rules suite and account suite manage their own emulator lifetimes. The main Playwright configuration also starts the emulators if needed. The first launch may download the Firestore emulator. No suite needs live Firebase configuration or stock footage. Use test accounts and synthetic workspace data for all account and database checks.

## Hero coverage

- The separate Firebase-disabled build serves the bundled still and checks the real manifest response, static cat, and absence of playback controls. The default clean checkout selects this fallback automatically.
- The main browser suite uses [tracked synthetic clips](../tests/fixtures/media/hero/README.md) to exercise playback progress, crossfades, scene switching, keyboard controls, autoplay refusal, missing files, and reduced motion.
- After [installing all licensed encodes and posters](../public/media/hero/README.md), run the optional installed-footage check locally. It checks every manifest asset and verifies playback, scene numbering, credits, and the matching static character look. The opt-in check fails if files are missing. Keep captures of licensed footage local.

```sh
FLUX_TEST_LICENSED_MEDIA=1 npx --no-install playwright test --grep 'installed licensed footage'
```

## CI and diagnostics

The [CI workflow](../.github/workflows/ci.yml) runs on pull requests, pushes to `main`, and manual runs. It installs the lockfile and Chromium, then runs the same checks with Node 24 and JDK 21. The main browser suite uses two workers in CI and runs each applicable viewport case. Viewport-specific cases and the optional footage check show a skip reason.

GitHub keeps test output and Playwright failure annotations in the workflow run. On a local failure, inspect the reported error context and any screenshots in `test-results/`. Share only sanitized snippets or captures. Raw emulator logs, account traces, private assets, and working directories are excluded from CI artifact uploads.
