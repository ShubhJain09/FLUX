# First GitHub release proposal

**Proposed version and tag:** `v0.1.0`. The package already reports `0.1.0`. A pre-1.0 release fits a working educational product with a public deployment, a tested solver, and documented limits on constrained analysis, mobile Studio, and account lifecycle. This proposal is for owner review.

## Repository metadata

| Setting | Proposal |
| --- | --- |
| Description | Urban traffic observability. Reconstruct road flows from sparse readings, verify the mathematics, and explore where to measure next. |
| Website | [FLUX](https://flux-6983d.web.app/) |
| Topics | `traffic-flow`, `transportation`, `linear-algebra`, `observability`, `network-analysis`, `data-visualization`, `maplibre`, `typescript`, `firebase` |
| Social preview | [FLUX social preview, 1280 × 640](assets/brand/github-social-preview.jpg) |

## Proposed release notes

### FLUX 0.1.0

FLUX reconstructs traffic flows that follow from a directed road network, its boundary inputs, and available sensor readings. It identifies determined roads, explains where uncertainty remains, and verifies the result against the original junction equations.

- **Studio.** Construct a network, solve and inspect its equations, compare sensor placements, and test a sensor blackout.
- **Geographic view.** Explore the Bengaluru CBD example in 3D or plan view, with a schematic for the same network. Example traffic readings are synthetic.
- **Accounts.** Sign in to Studio, save networks to a revision-checked workspace, and access Help and Support. FLUX Control provides scoped application administration.
- **Developer setup.** Build from a clean clone with a media-free homepage and isolated Firebase emulators. The repository includes an engineering test workflow, documentation, and attribution.

The solver assumes steady-state flows and known boundaries. General constrained feasibility and feasible ranges are future work. [Known limits and setup](../README.md) · [Changelog](../CHANGELOG.md)

## Recommended repository settings

- Keep `main` as the default branch. After the first hosted run succeeds, consider a ruleset requiring pull requests and the `Verify FLUX` check. Preserve a recovery path for the owner while configuring protection.
- Keep workflow permissions read-only by default. Review action updates and retain human approval for merges and releases. Dependabot and GitHub Actions may appear as automation accounts in GitHub activity.
- Use the issue forms and existing private security mailbox. Keep the public project description and licensing wording consistent with the Terms and the notices.
- Upload the proposed social preview only after visual approval. [GitHub social preview guidance](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview) · [GitHub ruleset guidance](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)

## Release checklist

- [ ] Obtain owner approval for the local diff, release target, tag, notes, and repository graphics.
- [ ] Confirm type checking, lint, tests, and build on the approved commit. Record the first successful GitHub-hosted CI run before adding any status badge.
- [ ] Recheck the public site and its help links through a read-only smoke test. Record the tested hosted revision separately from the repository release target.
- [ ] Review media provenance, third-party notices, privacy, Git identity, and the release contents. Keep credentials, local workspaces, licensed downloads, private references, agent configuration, and test outputs out of release assets.
- [ ] Confirm the package version and tag agree. Create the tag and GitHub release only after publication approval.
