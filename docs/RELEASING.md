# Releasing qfl

Every release of `@qfl/core` is a [GitHub release](https://github.com/shubhamcodess/qfl/releases) built by CI. Pushing a version tag runs [.github/workflows/release.yml](../.github/workflows/release.yml), which builds and tests the package from that tag and publishes the release with these files attached:

| File | What it is |
|---|---|
| `qfl-core-X.Y.Z.tgz` | The package, exactly as `npm pack` builds it. `npm install` accepts it as a file or URL. |
| `SHA256SUMS` | The SHA-256 checksum of the tarball. |
| `qfl-core-X.Y.Z.tgz.sigstore.json` | A signed [build provenance attestation](https://docs.github.com/actions/security-for-github-actions/using-artifact-attestations) (Sigstore bundle) that ties the tarball to the tag, commit and workflow run that built it. |

GitHub adds the source code archives. The release notes are the version's section of [CHANGELOG.md](../CHANGELOG.md), after install and verify instructions.

Publishing to npm is a separate step, started by hand (see [Publishing to npm](#publishing-to-npm)). `@qfl/core` is not on npm yet, so pushing a tag only creates the GitHub release.

## Each release

1. Move the `Unreleased` entries in `CHANGELOG.md` under a `## [X.Y.Z] — YYYY-MM-DD` heading, and add its link at the bottom. The release fails if the changelog has no section for the version.
2. Set `version` in `ts/package.json` and in `CITATION.cff` (with `date-released`), the supported versions table in `SECURITY.md` if the minor or major version changes, and the version in the install commands of `README.md`, `docs/GETTING_STARTED.md` and `docs/GUIDE.md`.
3. Merge to `main` and wait for CI to pass. Then tag the merge commit with an annotated tag and push it:

   ```bash
   git switch main && git pull
   git tag -a v1.1.0 -m "QFL v1.1.0"
   git push origin v1.1.0
   ```

4. Watch the **Release** run in the Actions tab. The `build` job checks that the tag matches `ts/package.json`, installs, runs the tests, the real-world eval and the HuggingFace eval, packs the tarball and writes the checksum and notes. It has read-only access. The `release` job then signs the attestation and creates the release; it is the only job with write access.
5. Open the release and check the notes and the three files. A tag whose name contains `-` (such as `v1.1.0-rc.1`) is marked as a pre-release.

If a run fails before the release exists, fix the cause on `main`, delete the tag (`git push origin :refs/tags/v1.1.0` and `git tag -d v1.1.0`) and tag again. Don't move a tag after its release is published; release a new patch version instead.

## Verifying a release

Download the tarball and `SHA256SUMS` from the release page, then:

```bash
sha256sum -c SHA256SUMS
gh attestation verify qfl-core-1.0.0.tgz --repo shubhamcodess/qfl
```

`gh attestation verify` checks that the file was built by this repository's release workflow. A tarball that fails either check did not come from a release of this repository.

## Publishing to npm

[.github/workflows/npm-publish.yml](../.github/workflows/npm-publish.yml) publishes to npm with an npm [provenance](https://docs.npmjs.com/generating-provenance-statements) statement. It never runs on a push or a pull request: start it from **Actions > Publish to npm > Run workflow** and pick the version tag as the ref. It refuses to run from a branch.

### One-time setup (maintainer)

1. **Own the npm scope.** Sign in to npmjs.com and create the organization `qfl`, so that nobody else can publish under `@qfl`. If the name is already taken, pick another scope or an unscoped name, and change `name` in `ts/package.json` and every `@qfl/core` in the docs before the first npm release.
2. **Make a publish token.** Create a granular access token on npmjs.com with read and write access to `@qfl/core` only (on the first release, to the `@qfl` scope), with two-factor authentication required for the account.
3. **Store it in GitHub.** In the repository settings, create the environment `npm-publish`, add yourself as a required reviewer, and add the token there as the secret `NPM_TOKEN`. The publish job uses that environment, so every publish waits for your approval.

After the first npm release you can switch to npm trusted publishing (OIDC) for `@qfl/core` and delete the token. The workflow already requests `id-token: write`.

### Each npm release

1. Cut the GitHub release first, as above.
2. Run **Publish to npm** from the release's tag and approve the `npm-publish` deployment. The job checks that the tag matches the package version, runs the tests and the real-world eval, shows the package contents, and publishes.
3. Check it: `npm view @qfl/core@X.Y.Z` should list the version, and the package page should show "Provenance" with a link to the workflow run. Users can check an installed copy with `npm audit signatures`.
