# Releasing qfl

`@qfl/core` is published to npm by [.github/workflows/release.yml](../.github/workflows/release.yml) when a version tag is pushed. Each release carries an npm [provenance](https://docs.npmjs.com/generating-provenance-statements) statement that links the package to the commit and workflow run that built it.

## One-time setup (maintainer)

1. **Own the npm scope.** Sign in to npmjs.com and create the organization `qfl`, so that nobody else can publish under `@qfl`. If the name is already taken, pick another scope or an unscoped name, and change `name` in `ts/package.json` and every `@qfl/core` in the docs before the first release.
2. **Make a publish token.** Create a granular access token on npmjs.com with read and write access to `@qfl/core` only (on the first release, to the `@qfl` scope), with two-factor authentication required for the account.
3. **Store it in GitHub.** In the repository settings, create the environment `npm-publish`, add yourself as a required reviewer, and add the token there as the secret `NPM_TOKEN`. The release job uses that environment, so every publish waits for your approval.

After the first release you can switch to npm trusted publishing (OIDC) for `@qfl/core` and delete the token. The workflow already requests `id-token: write`.

## Each release

1. Move the `Unreleased` entries in `CHANGELOG.md` under the new version and date.
2. Set `version` in `ts/package.json`, and the supported versions table in `SECURITY.md` if the minor version changes.
3. Merge to `main`, then tag that commit and push the tag:

   ```bash
   git tag v0.2.0
   git push origin v0.2.0
   ```

4. Approve the `npm-publish` deployment in the Actions run. The job checks that the tag matches the package version, runs the tests and the real-world eval, shows the package contents, and publishes.
5. Check the release: `npm view @qfl/core@0.2.0` should list the version, and the package page should show "Provenance" with a link to the workflow run.

## Verifying a release (users)

```bash
npm install @qfl/core
npm audit signatures
```

`npm audit signatures` checks the registry signatures and provenance attestations of installed packages. A `@qfl/core` release without provenance did not come from this repository's workflow.
