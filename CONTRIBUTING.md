# Contributing to FLUX

Use a [bug report or feature request](https://github.com/ShubhJain09/FLUX/issues/new/choose) to discuss reproducible problems and larger changes. Report security issues through [the private channel](SECURITY.md). Check with the maintainer before starting substantial work or including third-party code or assets. The project currently grants no source-code licence. See [Third-party notices](THIRD_PARTY_NOTICES.md) and the [Terms & Conditions](https://flux-6983d.web.app/terms).

## Making a change

1. Follow [Getting started](docs/GETTING_STARTED.md) and work from a branch based on `main`.
2. Keep the change focused. Read the [engineering decisions](docs/handoff/DECISIONS.md) and the [mathematical specification](docs/MATHEMATICS.md) before changing solver or Studio behavior. Use the [design system](docs/handoff/DESIGN_SYSTEM.md) for UI work and preserve the approved design archives.
3. Keep the engine independent of React, the DOM, and Firebase. Preserve stable network IDs, distinguish zero from unknown, and keep algebraic determinacy separate from physical feasibility. Use synthetic or explicitly user-provided readings.
4. Run the relevant [checks](docs/TESTING.md). Use `demo-flux` for account and database tests. For interface changes, exercise keyboard focus and reduced motion and capture screenshots with synthetic data.
5. Open a pull request describing the change and the actual verification results. Keep local configuration, credentials, licensed footage, private references, and generated output out of the diff. Preserve existing credit and record any new attribution.

Dependabot proposes routine patch and minor updates for npm packages and GitHub Actions. Review upstream changes, inspect the lockfile or action pin, and run the relevant checks before merging. Open major upgrades as separate changes so compatibility can be reviewed on its own.
