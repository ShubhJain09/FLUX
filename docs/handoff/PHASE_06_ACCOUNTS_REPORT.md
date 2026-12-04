# Phase 06 — Identity, personal workspace and administration

Date: 2026-12-04. Not pushed or deployed. The homepage, engine, Studio and map behaviour are unchanged. Guest Studio needs no account.

## Delivered
- **Authentication** (Firebase Auth, `firebase@12.19.0`, loaded lazily):
  - Email/password sign-up (any address, including Gmail) with a verification email; sign-in; Continue with Google (popup, falling back to redirect when popups are blocked, with the redirect completed on return); password reset; persistent sessions (IndexedDB, falling back to local storage); sign-out.
  - Loading, error and success states; a password visibility toggle; and messages for provider conflicts and existing accounts.
  - Sign-in and reset never reveal whether an address is registered. `next=` redirects accept same-site paths only.
  - The Google provider requests only Firebase's default profile and email scopes. Passwords are never stored by FLUX.
- **Auth pages:**
  - `/signin`, `/signup` and `/forgot-password` follow the reference composition (rounded art panel on the left, minimal form on the right) in FLUX's identity.
  - The animated ribbed "flow" artwork is our own, warm off-white → coral → graphite, and static under reduced motion. Headline: "Movement, understood." The logo is Horizon and FLUX; nothing from the reference's branding is used.
  - Below 900 px the panel becomes a banner.
- **Account control:**
  - "Sign in" in the homepage nav and the Studio bar.
  - When signed in, an avatar menu: Profile, My Workspace, Studio, Administration (admins only) and Sign out. It is fully keyboard operable.
  - It never imports Firebase statically.
- **`/profile`:**
  - Avatar (Google photo or initials), editable display name, email and verification status (resend, refresh), connected providers, created and last sign-in times, and a password reset email (password accounts only).
  - Preferences (map quality, default Studio view) are saved in Firestore and applied by Studio.
- **`/workspace`:**
  - New project from the blank network, a demo scenario, or the current guest network.
  - List with name, engine classification at save, size, and last modified.
  - Open (`/studio?project=…`), rename, duplicate, and delete with confirmation.
- **Studio sync:**
  - "Save" saves a new project; the chip shows Saved / Save (unsaved changes) / Saving… / Conflict; Ctrl/⌘+S saves.
  - Saves carry the loaded revision. If the cloud copy changed elsewhere, nothing is overwritten and the user chooses "Load cloud version" or "Save as copy".
  - Opening a cloud project never overwrites the guest's local autosave. Loading a scenario or importing JSON detaches the project.
- **`/admin` (FLUX Control):**
  - Counts read from Firestore: registered profiles (labelled as Firestore profiles, distinct from Firebase Auth account totals), saved projects, suspended profiles and administrators.
  - A searchable profile table with project counts, access status and an ADMIN badge, plus application-level Suspend / Restore.
  - Recorded activity (sign-ups, sign-ins, project changes) and access-management notes.
  - No fabricated or "online" statistics.
- **Security:**
  - `firestore.rules` denies by default; the data model and rules are documented in `docs/handoff/FIREBASE_SETUP.md` §3.
  - Admin role in `roles/{uid}`, never writable from any client.
  - Owners cannot touch `status` or `createdAt`; admins can change only `status`.
  - Projects are private to their active owner (admins read), are schema-validated, and allow only revision-checked updates.
  - Suspension blocks access to projects.
  - The activity log is append-only and readable by admins only.
- **Admin bootstrap:** a Console procedure, or `scripts/grant-admin.mjs` (Admin SDK, trusted machine, never shipped to the browser). See `FIREBASE_SETUP.md` §2.
- **Unconfigured mode:**
  - Without `VITE_FIREBASE_*`, account pages state "Accounts are not configured on this deployment" and point to guest Studio.
  - The menu shows "Sign in".
  - No Firebase code is downloaded (e2e-verified).

## Verification (actual results)
| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint` | clean |
| `npm test` (unit) | 133 / 133 |
| Firestore rules, emulator (`vitest.rules.config.ts`) | **14 / 14**: cross-user isolation, anonymous denial, no self-granted admin, protected fields, revision guard, schema validation, suspension, admin-only reads, append-only activity |
| Account flows, Auth + Firestore emulators (`playwright.accounts.config.ts`) | **5 / 5**: <br>• sign-up with a recorded verification email, sign-out, wrong password rejected, sign-in redirect<br>• reset with no account enumeration (reset email recorded)<br>• protected-route redirects<br>• Studio save, reload persistence, two-tab conflict refused, then save as copy<br>• admin access only after the trusted script grants the role |
| `npx playwright test` (production build, accounts unconfigured) | **135 passed, 0 failed**, 33 pre-existing skips. Includes the 2 new unconfigured-mode tests; the homepage keyboard-order test was updated for the new "Sign in" link |
| `npm run build` | OK |
| Bundles | Homepage entry 120.7 kB gzip (+0.9 kB); Studio 29.6 kB gzip; account pages 12.9 kB; Firebase/Firestore chunk 165.8 kB gzip, loaded only on account routes or for a session |

The UI agents also checked in a real browser: profile edits, preference saves, workspace create, duplicate, rename and delete, and admin suspend/restore and search. Screenshots are in `docs/handoff/phase-06-screenshots/`.

**Bug found and fixed during integration:** with an account present, the Studio bar overflowed and "Save to workspace" covered the Blackout tab. The control is now a compact chip with a popover. Also fixed: the session reported "signed in" before the profile and role were known, and on sign-up the chosen name could be lost if the profile was created first.

## Not verified (needs a configured Firebase project)
- **Real Google sign-in:** the popup, the redirect, and the provider-conflict path with a real Google account. The emulator only simulates Google.
- **Real email delivery:** verification and reset emails. The emulator records them but does not send them.
- **Authorized-domain behaviour, deployed rules and indexes in a real project, and App Check.**
- **Suspended-user UI:** seen by the suspended user only through the rules test, not visually.

## Limitations
- **Profile search** is client-side over the latest 200 profiles (Firestore has no substring search).
- **Auth-level actions:** disable, delete and custom claims, plus Auth account totals, need the Console or Admin SDK and are omitted from the UI.
- **Projects** are stored as Studio JSON text, which is validated on load and capped at about 800 kB per document.
- **Activity** is best-effort and written by the client: a user can append only their own events of the allowed types.

## How to run
- **Production preview (unconfigured, guest mode):** http://127.0.0.1:4173. Build with `npm run build`, then `npm run preview`.
- **Emulator build:** run `npm run emulators`, then `VITE_FIREBASE_EMULATORS=true npx vite build --outDir dist-emulator && npx vite preview --outDir dist-emulator --port 4175 --bypass-lock`, and open http://127.0.0.1:4175.
- **Tests:**
  - Rules: `npm run test:rules`.
  - Account flows: `npm run test:accounts`.
  - Both need Java 11+ for the Firestore emulator.

## Deployment requirements
1. Create the Firebase project and enable Email/Password and Google (`FIREBASE_SETUP.md` §1).
2. Deploy the rules and indexes.
3. Set the four `VITE_FIREBASE_*` variables at build time.
4. Add the production domain to Authorized domains.
5. Bootstrap the first admin (§2).
6. Publish the locally built `dist/`. SPA rewrites for all account routes are already in `public/_redirects`, `vercel.json` and `firebase.json`.
