# Phase 08 — Release and public deployment

**Public URL:** https://flux-6983d.web.app (Firebase Hosting, project `flux-6983d`, Spark plan; no billing enabled).
Only Hosting was deployed. The Firestore rules, indexes, Auth accounts and the administrator role were not touched. Nothing was pushed to GitHub.

## Scope note
The Phase 08 checklist mentioned the animated GLB. Following the owner's later restoration decision, the release ships the **approved static character** (Phase 03F.2). The animated model is archived at `FLUX-assets/optimized/` and is not deployed.

## Release audit
- **Production build (`dist/`, 61 MB):** 44 hashed assets, the four hero scenes (1080p WebM/MP4, 720p MP4, posters, `scenes.json`), favicon and licence notices.
  - No source maps, logs, private references or design uploads.
- **Emulator code stripped from production.** `useEmulators` and the emulator branch are now constant-folded, so no `127.0.0.1` endpoints ship. Before this fix the code was unreachable but present.
- **Credential scan:** the only matches are the Firebase SDK's OAuth parameter names (`refresh_token`), not credentials. The Firebase web config values are public identifiers.
- **Hosting site:** the default site `flux-6983d` previously served only Firebase's "Site Not Found" placeholder, so no content was overwritten.
- **Authorized domains:** `localhost`, `flux-6983d.firebaseapp.com`, `flux-6983d.web.app`, `127.0.0.1`. Email/password and Google are enabled.
- **`firebase.json` (Hosting):** serves `dist/` with SPA rewrites for every app route.
  - `Cache-Control`: `/assets/**` immutable (1 year); `/media/**` 7 days; HTML routes `no-cache`, so redeploys never strand old asset hashes.

## Public verification (real HTTPS, GPU browser)
| Check | Result |
|---|---|
| All routes direct-load and refresh (`/`, `/studio`, `/signin`, `/signup`, `/forgot-password`, `/profile`, `/workspace`, `/admin`, `/design-tokens`) | 200 |
| All four 1080p videos, the 720p versions, posters and `scenes.json` served with cache headers | 200 |
| Hero video plays (tokyo-1080.webm advancing 2.2 s → 4.2 s) | PASS |
| Static character fallback shown | PASS |
| Open Studio from the homepage; 3D map canvas renders | PASS |
| Scenarios: Exactly one / Multiple possible / No solution / Physically infeasible | PASS (all four) |
| Verification by substitution PASS; no-solution shows contradiction evidence | PASS |
| Guest Studio without an account; direct load and refresh | PASS |
| Signed-out `/admin` and `/workspace` redirect to sign-in; Google button present | PASS |
| Mobile (390 px): homepage with no horizontal overflow; Studio renders | PASS |
| Browser console errors | none |
| Google sign-in, workspace and FLUX Control on the live domain | PASS (owner, Phase 09) |

## Local regression (release code)
- typecheck and lint: clean.
- Unit tests: 133 / 133.
- Firestore rules (emulator): 14 / 14.
- Account flows (emulators): 5 / 5.
- Browser suite (guest build, 4 viewports): 135 passed, 0 failed, 33 pre-existing skips.

## Repository readiness
- **README** rewritten for submission: problem, solution, features, method, architecture, setup, footage reproduction, deployment, screenshots, provenance, limitations.
- **Ignored:** `.env.local`, licensed hero footage, `dist*`, `tmp`, `node_modules`, debug logs, private `docs/references/*`, design uploads, `.claude/settings.local.json`, test output, and the phase recordings (`docs/handoff/**/*.webm`, which contain footage frames).
- **First commit size:** about 100 MB, mostly PNG verification screenshots in `docs/handoff`. No single file exceeds GitHub's 100 MB limit.
- **Not done:** the repository has no commits yet. Nothing was committed or pushed, and there are no AI co-author trailers.

## Remaining limitations
- **Spark Hosting quota (owner's choice: keep 1080p):**
  - 360 MB/day transfer against about 23.5 MB per desktop visit and 14.6 MB per mobile visit (measured), so the daily limit arrives at roughly 15 desktop visits.
  - When it is exceeded, Spark stops serving until the quota resets.
  - Repeat visits benefit from caching.
- **Unverified:** delivery of verification and password-reset emails to a real inbox.
- **Map features** need hardware WebGL and reachable OpenFreeMap tiles; otherwise Studio uses the schematic, with identical mathematics.
- **Not computed:** feasible ranges for unresolved roads (no LP solver).
- **Not shipped:** the animated character (archived).
- **No mobile-specific Studio layout.**


---

# Phase 08B — Mandatory Studio authentication (deployed)

## Behaviour
- **The `StudioGate` wraps `/studio`** and renders before the Studio bundle is requested. It waits for Firebase to report the auth state, so no Studio content flashes and no needless redirect happens. Then:
  - **signed in:** Studio opens directly, including on refresh and on `/studio?project=…`;
  - **signed out:** `location.replace('/signin?next=<path+query>')`;
  - **not configured:** "Sign-in is unavailable" (never a guest fallback);
  - **SDK failed to load, or no auth state within 15 s:** "We couldn't reach sign-in" with **Retry**.
- **Sign-in and sign-up preserve `next`.**
  - An already signed-in visitor with a safe `next` is forwarded without seeing the form.
  - Sign-up confirms the verification email, then continues automatically to the destination. The verification link also returns there.
- **Safe destinations only:**
  - same origin (`new URL` origin check), path starting with `/`, no `//` or `/\`;
  - never `/signin`, `/signup` or `/forgot-password`, which prevents loops;
  - other schemes (`javascript:` and similar) are rejected.
- **Sign-out from Studio and account pages lands on `/signin`.** The homepage menu still returns to `/`.
- **Guest-Studio wording removed** from the auth pages, the account shell and admin notes. The landing page, Watch Demo and all interactive demonstrations remain public.
- **Firestore rules unchanged.** No security issue was found; the gate is a navigation requirement, while data access is still enforced by the rules.

## Verification
- **Local:**
  - typecheck and lint: clean;
  - unit 133 / 133; Firestore rules 14 / 14;
  - account flows (emulators) 5 / 5, now including `/studio` as a protected route;
  - unconfigured build 3 / 3 (Studio refused, no guest wording, the homepage loads no Firebase);
  - main browser suite on an emulator-backed build: all pass with 33 pre-existing skips. It includes new gate tests: signed-out Open Studio → sign-up → auto-return; direct `/studio?project=…` gated with destination preserved; signed-in refresh and `/signin` forwarding; unsafe `next` values ignored; initialisation failure → error → Retry; sign-out → `/signin`. All existing Studio tests now run as signed-in users.
- **Public HTTPS (https://flux-6983d.web.app),** all passing with no console errors:
  - the homepage and demonstrations are public, with the static character;
  - signed-out Open Studio → `/signin?next=/studio` with no Studio content rendered;
  - direct `/studio?project=…` is gated and its destination preserved;
  - sign-up → automatic return to Studio; authenticated refresh stays in Studio; `/signin` forwards a signed-in user;
  - an open-redirect attempt is ignored;
  - a non-admin is refused FLUX Control; the workspace is accessible;
  - sign-out → `/signin`, and Studio is gated again.
- **The throwaway account was deleted** (Auth, profile, activity). The live data again holds only the owner's account (Google, verified) and admin role.

## Not verified by me on the public site
- **Google sign-in through the gate:** needs the owner's Google account.
- **Real-inbox delivery** of verification and reset emails.


---

# Phase 09 — Owner production verification (recorded)
The owner ran five manual checks on https://flux-6983d.web.app with their own Google account. All passed:
1. Open Studio redirects to Sign In.
2. Google authentication automatically opens Studio.
3. Saving a network to My Workspace works.
4. FLUX Control administrator access works.
5. Signing out protects Studio again.

These close the earlier open item "Google sign-in through the gate". Real-inbox delivery of verification and password-reset emails remains unverified.
