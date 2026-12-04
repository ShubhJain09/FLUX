# Phase 10 — Legal, Help and Support (approved and released — see Phase 10B below)

## Pages
All four pages are public, lazy-loaded, share `InfoLayout` (FLUX header, site footer, per-page title and meta description, entrance animation, skip link), and have SPA rewrites in `firebase.json`, `vercel.json` and `public/_redirects`.

- **`/privacy` (Privacy Policy).** Written from the implementation:
  - Firebase Authentication data, and Google sign-in limited to profile and email.
  - The Firestore records from `firestore.rules`: profile, projects, roles, activity.
  - Browser storage: `flux.studio.document.v1`, `flux.studio.quality`, and the Firebase Auth session.
  - External services: Firebase, Google sign-in, Google-hosted avatars, OpenFreeMap tiles, GitHub. It links to https://firebase.google.com/support/privacy.
  - The verified Firestore region `asia-south1`.
  - Retention as implemented: no automated schedules and no self-service account deletion.
  - It makes no compliance or certification claims and states it has not been reviewed by a lawyer.
- **`/terms` (Terms & Conditions).**
  - FLUX is described as an independent, non-commercial educational project, not a company.
  - It covers every clause in the brief, including the model and safety limitations.
  - It states that the public repository has no open-source licence.
- **`/help` (Help Center).**
  - "How can we help?", with live search across 31 articles and 7 FAQs (counted status, empty state, Escape clears).
  - Six categories, expandable articles with related links, deep links (`/help#id`), and a contact section.
  - All articles were checked against the code.
- **`/contact` (Contact & Support).**
  - "Let's get in touch." Six topics, each a real `mailto:` link with a prefilled subject and body.
  - GitHub Issues is offered only for bugs and suggestions, with a warning against posting credentials, private data or vulnerabilities.
  - There is no form, no response-time promise, no phone number and no address.

## Configuration
- `src/config/site.ts` is the single source for the URLs, the policy effective date (4 December 2026) and the support email.
- The support email comes from `VITE_SUPPORT_EMAIL`. **It is not set yet**, so `/contact` says the address is being finalised and shows no `mailto:` links. No personal or commit email is used.

## Integration
- **Site footer:** a new Support column with Help Center, Contact & Support, Privacy Policy, Terms & Conditions and GitHub. Its section links are now root-relative (`/#studio`), so they work from any page.
- **Auth pages:** the footer has Privacy, Terms and Help links. No consent wording was added.
- **Account menu:** a "Help Center" item, used in Studio and on the account pages, plus a "Help" link in the account navigation.
- **Firebase SDK licence:** the Apache-2.0 notice is included in `dist/licenses/`.
- **Unchanged:** Studio is still protected, and Firestore rules are untouched.

## Verification
- typecheck and lint: clean.
- Unit tests: 133 / 133. Firestore rules: 14 / 14.
- Account flows: 5 / 5. The first run after a rebuild had one intermittent failure; the next two runs passed.
- Unconfigured build: 3 / 3.
- Browser suite: 191 passed, 0 failed, 33 pre-existing skips. This includes 12 new info-page tests on 4 viewports:
  - public direct access, titles and meta descriptions;
  - footer, auth-page and back navigation;
  - legal accuracy assertions;
  - the contact mechanism and its unconfigured state, with no form;
  - contents links and the keyboard skip link;
  - help search, empty state and Escape; FAQ and article expansion; deep links;
  - Studio still protected.
- Screenshots: `docs/handoff/phase-10-screenshots/`, covering all four pages on desktop and mobile, the help search, the footer and the sign-in legal links. No console errors.

## Decisions for the owner before publishing
1. The approved support email address, to be set as `VITE_SUPPORT_EMAIL`.
2. The operator wording: "independent, non-commercial educational project maintained by its developer (GitHub: ShubhJain09)".
3. Whether to add an open-source licence to the repository. The Terms currently say none is granted.
4. Whether to show a passive sign-up notice ("By creating an account you agree…"). It was not added.

## Limitations
- The policies have not been reviewed by a lawyer.
- Account deletion is a manual process.
- Pages that show the account menu load the Firebase SDK to check sign-in state; the Privacy Policy discloses this.


---

# Phase 10B — Final legal and support release

## Owner decisions applied
1. **Support email:** `workspaceshubhjain@gmail.com`.
   - Set once in `src/config/site.ts` and used on Privacy, Terms, Help and Contact.
   - It is a constant rather than an environment variable, so every build is consistent; the "address pending" code path was removed.
   - It is not the sign-in account email or the Git commit email.
2. **Operator wording kept:** "independent, non-commercial educational project maintained by its developer".
3. **No source-code licence added.** The Terms keep stating that none is granted, and all third-party licences and attribution are preserved, including the Firebase Apache-2.0 notice.
4. **Sign-up notice added** under the Create account button: "By creating an account, you agree to our Terms & Conditions and acknowledge our Privacy Policy." Both links are public. It is informational only; no new agreement step applies to existing users.

## Policy review against the implementation
- No compliance claims, retention guarantees, analytics, deletion features or data-residency claims were added. The policy text was unchanged apart from the contact address.
- **Corrected an older inaccurate claim.** The sign-up page and the "Creating an account" Help article said FLUX stores "only" name, email and saved networks. The code also stores the avatar URL, preferences and activity events (sign-up, sign-in, project create, save and delete).
  - The wording now lists all of these, matching the Privacy Policy.
  - The profile page note now links to the Privacy Policy instead of claiming "only".
- The Firestore region (`asia-south1`), the browser storage keys, the providers and manual account deletion still match the code.

## Verification
- **Local:**
  - typecheck and lint: clean;
  - unit 133 / 133; Firestore rules 14 / 14; account flows 5 / 5; unconfigured 3 / 3;
  - browser suite: 199 passed, 0 failed, 33 pre-existing skips. That includes 14 info-page tests on 4 viewports, with new checks that:
    - the six contact `mailto:` links go to the approved address with the right subjects and a body template;
    - Privacy, Terms, Help and Contact use the same address;
    - no personal email, UID, commit email or API key appears on any page;
    - the sign-up notice and its links work.
- **Production bundle audit:** no personal emails, UID, commit email, credentials or emulator endpoints. The Firebase licence notice is included.
- **Deployed** (Firebase Hosting only, `flux-6983d`). Checked on https://flux-6983d.web.app, with no console errors:
  - all four pages are public on desktop and mobile, each with a working support `mailto:` and no personal data;
  - the footer links resolve and navigate;
  - the sign-up notice is present and its Privacy link works; the sign-in footer has Privacy, Terms and Help;
  - Help search filters, shows the empty state and clears with Escape; FAQs expand;
  - Contact has 6 `mailto:` links to the approved address and no form;
  - Studio still redirects signed-out visitors to `/signin?next=/studio`.
- **Mail-client behaviour:** links open the visitor's mail client with the prepared message. Actual delivery to the mailbox depends on the visitor sending it and was not tested.

## Remaining limitations
- The policies have not been reviewed by a lawyer.
- Account deletion is manual.
- The contact mechanism needs a configured mail client on the visitor's device. The address is shown in plain text for copying.
- Hosting quota limits (Spark, 360 MB/day) still apply.
