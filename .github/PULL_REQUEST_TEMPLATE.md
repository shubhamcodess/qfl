## Summary

<!-- What changed? Keep this short and concrete. -->

## Why now?

<!-- Link an issue or explain the user / maintainer problem. -->

## Validation

<!-- Commands run and their results. For example: npm test, npm run eval:real. -->

## Digest contract impact

<!-- Does this change rendered output, schema semantics, or safety behavior? If yes, explain the migration / fixture / SPEC.md updates. Otherwise write: No contract change. -->

## Checklist

- [ ] I ran the relevant tests locally.
- [ ] I updated `SPEC.md` and `spec/fixtures.json` if digest behavior changed.
- [ ] I added a focused regression fixture for a new check or bug fix.
- [ ] I updated docs and `CHANGELOG.md` where users need to know about this change.
- [ ] I asserted that any changed seeded fault actually mutates its input.
- [ ] I did not add raw tool-supplied text to the execution digest.
