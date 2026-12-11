# Releasing qfl

Every release of `@shubhamcodess/qfl` is a [GitHub release](https://github.com/shubhamcodess/qfl/releases) built by CI. Pushing a version tag runs [.github/workflows/release.yml](../.github/workflows/release.yml), which builds and tests the package from that tag and publishes the release with these files attached:

| File | What it is |
|---|---|
| `qfl-X.Y.Z.tgz` | The package, exactly as `npm pack` builds it, renamed so the file name doesn't depend on the npm name. `npm install` accepts it as a file or URL. |
| `SHA256SUMS` | The SHA-256 checksum of the tarball. |
| `qfl-X.Y.Z.tgz.sigstore.json` | A signed [build provenance attestation](https://docs.github.com/actions/security-for-github-actions/using-artifact-attestations) (Sigstore bundle) that ties the tarball to the tag, commit and workflow run that built it. |

GitHub adds the source code archives. The release notes are the version's section of [CHANGELOG.md](../CHANGELOG.md), after install and verify instructions.

Publishing to npm is a separate step, started by hand after the GitHub release (see [Publishing to npm](#publishing-to-npm)), so pushing a tag only creates the GitHub release.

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
gh attestation verify qfl-1.0.2.tgz --repo shubhamcodess/qfl
```

`gh attestation verify` checks that the file was built by this repository's release workflow. A tarball that fails either check did not come from a release of this repository.

## Publishing to npm

[.github/workflows/npm-publish.yml](../.github/workflows/npm-publish.yml) publishes to npm with an npm [provenance](https://docs.npmjs.com/generating-provenance-statements) statement. It never runs on a push or a pull request: start it from **Actions > Publish to npm > Run workflow** and pick the version tag as the ref. It refuses to run from a branch.

### One-time setup (maintainer)

1. **The package name.** The package is `@shubhamcodess/qfl`, under the maintainer's own npm account. npm refused the unscoped `qfl` as too similar to existing packages, and the `@qfl` scope belongs to someone else, so never publish or document either. Scoped packages are private by default; the workflow publishes with `--access public`.
2. **Make a publish token.** Create a granular access token on npmjs.com with read and write access to packages, with two-factor authentication required for the account. The first publish creates `@shubhamcodess/qfl`, so that token has to cover all packages; afterwards, replace it with one limited to `@shubhamcodess/qfl`.
3. **Store it in GitHub.** Add the token as the secret `NPM_TOKEN`, in the repository's secrets or in the `npm-publish` environment. The publish job runs in that environment, so adding yourself there as a required reviewer makes every publish wait for your approval.

After the first npm release you can switch to npm trusted publishing (OIDC) for `@shubhamcodess/qfl` and delete the token. The workflow already requests `id-token: write`.

### Each npm release

1. Cut the GitHub release first, as above.
2. Run **Publish to npm** from the release's tag (and approve the `npm-publish` deployment if it has reviewers). The job checks that the tag matches the package version, runs the tests and the real-world eval, shows the package contents, and publishes.
3. Check it: `npm view @shubhamcodess/qfl@X.Y.Z` should list the version, and the package page should show "Provenance" with a link to the workflow run. Users can check an installed copy with `npm audit signatures`.

## The website

[.github/workflows/pages.yml](../.github/workflows/pages.yml) builds the site in `site/` and deploys it to GitHub Pages on every push to `main` that touches the site, the library source or the docs. The docs page renders `README.md`, `SPEC.md`, `CHANGELOG.md` and `docs/*.md` from the same commit, so a docs change redeploys the site. Pull requests run the site's tests and build without deploying.

**One-time setup (maintainer):** in the repository settings, open **Pages** and set **Source** to **GitHub Actions**. Then run **Actions > Site > Run workflow** once, or push to `main`.

The site's install box shows `npm install @shubhamcodess/qfl` by default and reads the current version from the npm registry when it loads. Its GitHub option links to `releases/latest`, never to a fixed tag, so a new release needs no site change.
