# Contributing to qfl

Thanks for helping make tool-calling agents easier to trust. qfl is intentionally small and format-driven: a focused change, a clear test, and an accurate documentation update are more valuable than broad refactors.

## Before you begin

- Open a [GitHub issue](https://github.com/shubhamcodess/qfl/issues/new) for design questions and ideas; start the title with "Question:" or use the feature template.
- Use the issue templates for reproducible bugs and feature requests.
- Do **not** report security issues publicly; follow [SECURITY.md](SECURITY.md).
- Read [SPEC.md](SPEC.md) before changing digest behavior. The output format is a compatibility contract.

## Local setup

The supported development and CI baseline is Node.js 20 or newer.

```bash
git clone https://github.com/shubhamcodess/qfl
cd qfl/ts
npm install
npm run build
npm test
```

## Verify your change

Run the relevant checks from `ts/` before opening a pull request:

```bash
npm test          # build + golden fixtures + paper corpus
npm run eval:real # replay real-world snapshots with seeded faults
npm run eval:hf   # replay Hugging Face-backed fixtures with seeded faults
npm run bench     # detection by fault type, overhead per call, digest size
```

The GitHub Actions matrix runs build, tests, and both evaluation commands on Node.js 20, 22, and 24. Evaluation outputs are uploaded as CI artifacts.

## Change the right contract

### Digest rendering or detection behavior

If a change can alter the digest:

1. Update [SPEC.md](SPEC.md) in the same pull request.
2. Add or update an exact golden case in `spec/fixtures.json`.
3. Make sure the fixture fails before the implementation change and passes after it.
4. Explain the intentional output change in the pull request description.

### Evaluation data or seeded faults

- Keep the source data and the seeded fault distinct in code and prose.
- Assert that a seeded fault actually changes the input it targets.
- Do not describe seeded-fault results as production performance.
- Update [docs/EVALS.md](docs/EVALS.md) if scope, inputs, or claims change, and [docs/BENCHMARKS.md](docs/BENCHMARKS.md) if a result changes.

### Public APIs and documentation

- Keep examples aligned with the exports in `ts/src/index.ts` and `ts/src/mcp.ts`.
- Document compatibility-impacting changes in [CHANGELOG.md](CHANGELOG.md).
- Prefer links and runnable, minimal examples over vague prose.

## Code expectations

- Keep TypeScript strict and dependency-light.
- Preserve the guard's non-invasive behavior: qfl observes results but does not alter a handler's return value.
- Treat all tool-supplied text as untrusted. Do not introduce a rendering path that echoes it into the digest.
- Keep pull requests focused; separate refactors from behavior changes where possible.

## Pull request checklist

Before requesting review, confirm:

- [ ] `npm test` passes.
- [ ] Relevant evaluation commands pass.
- [ ] Digest behavior changes include spec and fixture updates.
- [ ] Documentation and changelog updates are included where needed.
- [ ] New checks include a focused regression case.
- [ ] Seeded faults, if changed, are asserted to mutate their inputs.
