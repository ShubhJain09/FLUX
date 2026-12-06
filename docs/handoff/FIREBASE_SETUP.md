# FLUX accounts — Firebase setup, data model and administration

Accounts are optional. If no Firebase configuration is present, FLUX runs as before: the homepage and the guest Studio are unchanged, and account pages explain that accounts are not configured. Nothing is simulated.

## 1. Create the Firebase project (Console)
1. https://console.firebase.google.com → **Add project** (e.g. `flux-traffic`). Google Analytics is not needed.
2. **Build → Authentication → Get started → Sign-in method**:
   - **Email/Password**: enable it. Leave "Email link" off.
   - **Google**: enable it, choose a project support email, and save. FLUX requests only Firebase's default `profile` and `email` scopes; no Gmail or other API scopes.
   - **Settings → User account linking**: keep **"Link accounts that use the same email"** (the default). A Google sign-in for an existing email/password address is then refused with a clear message instead of creating a duplicate account.
   - **Settings → User actions**: keep **Email enumeration protection** on (the default).
3. **Authentication → Settings → Authorized domains**: add your deployed domain(s), e.g. `flux.example.com` and the Netlify/Vercel preview domain. `localhost` is present by default.
4. **Authentication → Templates**: optionally adjust the sender name and wording of the verification and password-reset emails. The action URL can stay default; FLUX passes a continue URL (`/profile` after verification, `/signin` after reset).
5. **Build → Firestore Database → Create database** → production mode → choose a region close to users.
6. Deploy the rules and indexes from this repository (trusted machine, logged in with `npx firebase login`):
   ```sh
   npx firebase use --add          # select the project, alias "default"
   npx firebase deploy --only firestore:rules,firestore:indexes
   ```
   Alternatively paste `firestore.rules` into **Firestore → Rules → Publish**. Composite indexes are created from `firestore.indexes.json`. If a query asks for one, the Console error links to it.
7. **Project settings → General → Your apps → Web (</>)**: register the app (Firebase Hosting is not required) and copy the config into `.env.local`:
   ```sh
   VITE_FIREBASE_API_KEY=…
   VITE_FIREBASE_AUTH_DOMAIN=<project>.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=<project>
   VITE_FIREBASE_APP_ID=…
   ```
   These are public identifiers, not secrets, so they are embedded in the build at `npm run build` time. Never place a service-account key or OAuth client secret in any `VITE_` variable or in the repository.
8. Optional hardening: **App Check** (reCAPTCHA Enterprise) for Firestore and Auth. Do this after the hackathon, because enforcement blocks unregistered clients.

## 2. First administrator (bootstrap)
Administrator rights are a document `roles/{uid} = { admin: true }`. Security rules make `roles` unwritable from every client, including existing admins, so nobody can promote themselves from the browser.

**Option A — Console (no tooling):**
1. Sign up in FLUX with the administrator's account.
2. Console → Authentication → Users → copy that user's **User UID**.
3. Console → Firestore → **Start collection** `roles` → Document ID = the UID → field `admin` (boolean) = `true` → Save.
4. The user reloads FLUX. The account menu then shows **Administration** and `/admin` (FLUX Control) loads.

**Option B — trusted script (Admin SDK):**
```sh
# Service-account key from Console → Project settings → Service accounts → Generate new private key.
# Keep it outside the repository (it is git-ignored by pattern, but do not copy it into the project).
export GOOGLE_APPLICATION_CREDENTIALS=/secure/path/flux-admin.json
node scripts/grant-admin.mjs --email admin@example.com          # grant
node scripts/grant-admin.mjs --email admin@example.com --revoke # revoke
```
Remove the key file when finished. Revoke admin access the same way, or by deleting the `roles/{uid}` document in the Console.

## 3. Data model (Cloud Firestore)
| Path | Contents | Who |
|---|---|---|
| `users/{uid}` | `displayName`, `email`, `photoURL`, `preferences {mapQuality, defaultView}`, `status` (`active`/`suspended`), `createdAt`, `updatedAt` | Owner reads, creates (always `active`, own Auth email, server timestamps) and edits only name, avatar URL, email mirror and preferences. Admins read and change only `status`. No client deletes. |
| `users/{uid}/projects/{id}` | `name`, `document` (Studio JSON text, ≤ 800 kB), `summary {junctions, roads, sensors, status}` (engine classification at save), `geographic`, `revision`, `createdAt`, `updatedAt` | Active owner only (create, read, update, delete); admins read. Every update must advance `revision` by exactly one, except a rename, so a stale editor cannot overwrite a newer save. |
| `roles/{uid}` | `admin: true` | Owner reads own; admins read all; **no client writes**. |
| `activity/{id}` | `uid`, `type` (`sign-up`, `sign-in`, `project-create`, `project-save`, `project-delete`), `at` | Signed-in users append their own events with a server timestamp; only admins read; no updates or deletes. |

Personal data is limited to the display name, email, avatar URL and preferences. No passwords are stored; Firebase Auth handles credentials.

## 4. What FLUX Control can and cannot do
- **Can:**
  - Count registered **profiles** (Firestore `users` documents, created on first sign-in), saved projects (collection-group count), suspended profiles and administrators.
  - Search the latest 200 profiles client-side (Firestore has no substring search).
  - Show recorded application events.
  - Suspend or restore **application-level** access. Rules then block a suspended profile from reading or writing its projects.
- **Cannot (needs the Admin SDK or Console):**
  - Count Firebase **Auth accounts**: an account that never completed the first profile write is not a profile.
  - Disable, delete, or set custom claims on Auth users.
  - Grant roles.
  - Use these in the Console under Authentication → Users, or extend `scripts/grant-admin.mjs`.
- **Never shown:** "online users" or any statistic not backed by a database query.

## 5. Local development and tests with emulators
Use JDK 21, the version used by CI. See [Getting started](../GETTING_STARTED.md) and [Testing](../TESTING.md) for the verified local setup.
```sh
npm run emulators                                    # Auth :9099, Firestore :8080 (demo project, no credentials)
VITE_FIREBASE_EMULATORS=true npm run dev              # app against the emulators
npm run test:rules                                    # security-rules suite (starts its own emulator)
npm run test:accounts                                 # browser account flows against the emulators
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
  GCLOUD_PROJECT=demo-flux node scripts/grant-admin.mjs --email you@example.com
```
The Auth emulator accepts any email and simulates Google with a fake account chooser. Real Google sign-in must be tested against a configured project.

## 6. Deployment additions
- Build with the four `VITE_FIREBASE_*` variables set in the host's build environment, or build locally with `.env.local` and upload `dist/`.
- SPA rewrites for `/signin`, `/signup`, `/forgot-password`, `/profile`, `/workspace` and `/admin` are already in `public/_redirects` (Netlify), `vercel.json` and `firebase.json` (Firebase Hosting).
- Add the deployed domain to Authentication → Authorized domains, or Google sign-in will fail with `auth/unauthorized-domain`.
