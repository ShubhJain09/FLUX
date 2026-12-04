# Phase 06B — Live Firebase integration (flux-6983d)

Date: 2026-12-04. Firebase project `flux-6983d` (Spark plan; no paid services). Not pushed. The website was not deployed; only the Firestore rules and indexes were deployed, as authorised.

## Configuration
- **`.env.local`** (git-ignored) holds the six public web identifiers for `flux-6983d`.
  - It contains no secrets or service-account material, and no `measurementId`; Analytics is not used.
- **Production builds never connect to emulators.**
  - `VITE_FIREBASE_EMULATORS` is unset, and the live smoke test saw no emulator traffic.
  - Emulator mode now always uses the `demo-flux` project ID, never the live ID. This bug surfaced once `.env.local` existed: the emulator build had adopted the live project ID.
- **`.firebaserc`** pins the CLI to `flux-6983d`. The CLI is logged in as the project owner.
- **The main browser suite runs on its own guest build** (`dist-guest`, port 4176) with the Firebase variables blanked, so regression tests never touch the live project.
- **Providers, checked against the live API without side effects:**
  - Email/Password enabled (a probe login returned `INVALID_LOGIN_CREDENTIALS`, not `PASSWORD_LOGIN_DISABLED`).
  - Google enabled (an auth URI was issued).
- **Authorized domains:** use `http://localhost:4173` for the preview. `localhost` is authorized by default; `127.0.0.1` is not.

## Deployed
- `npx firebase deploy --only firestore:rules,firestore:indexes --project flux-6983d`. The rules compiled and were released, and the indexes were deployed.
- These are the same deny-by-default rules covered by the 14 emulator tests. Before deployment, an unauthenticated read was refused (production-mode default).

## Live verification (real project, real deployed rules)
| Check | Result | How |
|---|---|---|
| Email/password registration | PASS | UI, throwaway `@example.com` account |
| Live endpoints only (identitytoolkit / firestore.googleapis.com) | PASS | request hosts captured |
| Profile created on first sign-in and shown | PASS | /profile |
| "Not verified" shown before verification | PASS | /profile |
| Save a Studio network to the workspace | PASS | Studio "Save" |
| Session persists across reload; project reopens with the engine classification | PASS | reload `/studio?project=…` |
| Workspace lists the project with its solver status | PASS | /workspace |
| Email/password sign-in → `next` redirect; sign-out; protected route redirects | PASS | UI |
| Password-reset request (neutral message) | PASS | UI (no enumeration) |
| Non-admin refused at FLUX Control | PASS | /admin |
| Cross-user isolation: B cannot read or modify A's project; anonymous refused | PASS (403) | REST with real ID tokens |
| No self-granted admin; no self-edit of `status`; non-admins cannot list profiles or read activity | PASS (403) | REST |
| Your account: signed in, administrator, FLUX Control shows live records | PASS | confirmed by you |
| Google sign-in | PASS | your account `the owner's Google account`; the Auth export shows provider `google.com` |
| Suspension, set by you in FLUX Control: suspended user's project read, list, modify and create all denied; self-restore denied | PASS (403) | REST as the suspended user |
| Restoration, set by you in FLUX Control: read and list return (200); schema-valid write succeeds (200) | PASS | REST |

## Your account
- `the owner's Google account`, uid `[owner uid]`:
  - Email verified **true**; linked providers: **Google only**.
  - Profile `active`, with `roles/{uid}.admin = true` preserved.
- No email/password provider is linked to it. Either it was created through Google, or Firebase dropped an unverified password credential when Google signed in, which is standard account-linking behaviour.

## Unverified (recorded as such)
- **Delivery of the verification email** to a real inbox and completion through its link. Your account's verification comes from Google, and the test accounts used undeliverable `example.com` addresses.
- **Delivery of the password-reset email** to a real inbox and completion of the reset.
- To close both: sign up at `/signup` with a second address you own, click the link, then request a reset for it.

## Cleanup (done)
- Test users A and B removed: Firebase Auth accounts deleted (each with its own ID token), projects deleted, and profiles deleted via the CLI.
- The 4 activity records written by the test users were deleted by exact document path. Your own record was kept.
- Final live state:
  - Auth: 1 account (yours).
  - `users`: 1 profile (yours, active).
  - `roles`: 1 (yours, admin).
  - `projects`: 0.
  - `activity`: 1 (your sign-up).
- Local temporary scripts and the test-credential state file were deleted.

## Final regression
- `npm run typecheck`, `npm run lint`: clean.
- `npm test`: 133 / 133.
- Firestore rules (emulator): 14 / 14.
- Account flows (emulators, `demo-flux`): 5 / 5.
- Main browser suite (guest build): 135 passed, 0 failed, 33 pre-existing skips.
- `npm run build` (live configuration): OK. The live smoke test of `/`, `/studio`, `/signin` and `/workspace` showed no console errors; the signed-out `/workspace` redirected to `/signin`.

## Preview URLs
- **Live Firebase, production build:** http://localhost:4173 (`npm run build && npx vite preview --host localhost --port 4173`).
- **Emulator build, for local testing:** http://127.0.0.1:4175. It needs `npm run emulators`.

## Remaining before public launch
1. Confirm real email delivery (above).
2. When a hosting domain exists, add it under Authentication → Settings → Authorized domains, then deploy by publishing the locally built `dist/`.
3. Optional hardening: App Check, and customised email templates and sender name (Authentication → Templates).
