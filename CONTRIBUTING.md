# Contributing

Thanks for helping improve `qfl`.

## Setup

```bash
git clone https://github.com/shubhamcodess/qfl
cd qfl/ts
npm install
npm run build
npm test
```

Node 20+ is required (Node 24 runs the TypeScript test files directly).

## What runs before a PR is merged

```bash
cd ts
npm test          # format fixtures + the paper corpus
npm run eval:real # real API snapshots
npm run eval:hf   # HuggingFace-backed eval
```

CI (`.github/workflows/ci.yml`) runs the same on every push and pull request.

## Changing behaviour

The digest format is a contract (`SPEC.md`). If your change affects output:

1. Update `SPEC.md` in the same PR.
2. Update `spec/fixtures.json` and explain in the PR why the expected output changes.
3. Keep the paper corpus passing (`npm test`).

Changes that add new checks should come with a fixture that fails before the
change and passes after.

## Style

- Small, focused PRs with a clear description.
- TypeScript strict mode, no new runtime dependencies unless justified.
- Every seeded fault in an eval must be asserted to actually change its input.

## Reporting bugs

Use the issue templates (`.github/ISSUE_TEMPLATE/`). For security issues, do
**not** open an issue -- see [SECURITY.md](SECURITY.md).
