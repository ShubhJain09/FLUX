# Getting started

## Requirements

- Use Node.js 24 LTS with its bundled npm. CI uses Node `24.20.0`. The engine range in [`package.json`](../package.json) also admits Node 22.13 through 22.x and Node 26 or newer. Use `npm ci` to install the committed lockfile.
- Use JDK 21 on `PATH` for the Firebase emulators. `java -version` should report the installed JDK. The Firebase CLI is a project dependency and runs through the npm scripts.
- Use macOS, Linux, or a POSIX shell in WSL for the example commands. Chromium is needed for [browser tests](TESTING.md). Hardware WebGL and tile access enable the 3D map. Studio can use its schematic without them.

## Run the public site

From the repository root, install dependencies and start Vite.

```sh
npm ci
npm run dev
```

Open the local URL Vite prints, normally `http://localhost:5173`. The homepage, Help Center, Contact, Privacy, and Terms work without Firebase configuration. Studio requires sign-in. The hero uses the bundled night-city still and static cat in a media-free checkout.

To check the production bundle locally, run:

```sh
npm run build
npm run preview
```

The output is written to `dist/`. Preview serves that output locally.

## Run Studio with emulators

Keep the two commands running in separate terminals.

```sh
npm run emulators
```

```sh
VITE_FIREBASE_EMULATORS=true npm run dev
```

Auth listens on `127.0.0.1:9099` and Firestore on `127.0.0.1:8080`. Both use `demo-flux`, even if a Firebase web configuration exists in `.env.local`. Create a test account in the local app. The Auth emulator prints action links to its local terminal and can simulate Google sign-in. Stop the emulator session when finished. Run the automated suites separately because they open the same ports.

To use a Firebase project you control for development, follow [Firebase setup](handoff/FIREBASE_SETUP.md) and copy [`.env.example`](../.env.example) to `.env.local`. Supply the four required web app identifiers, enable the intended Auth providers, and configure Firestore rules in that project. Vite exposes `VITE_` values in the browser bundle. Keep private keys, service-account credentials, and other secrets out of those variables. Use `demo-flux` for automated account and database tests.

## Optional hero footage

Follow the [media setup guide](../public/media/hero/README.md) to source the licensed clips independently and generate the local video and poster variants. The files are ignored by Git. Restart Vite after installing them, or rebuild before starting preview. To use a separately hosted manifest, set `VITE_HERO_MANIFEST_URL` explicitly. The [test guide](TESTING.md) covers the local playback check and the synthetic alternative.
