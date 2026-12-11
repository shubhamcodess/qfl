# QFL website

The product site for QFL and the paper *The Blind Script*. Plain Vite and TypeScript, no framework. It builds to a static folder that GitHub Pages serves.

## Commands

```sh
cd site
npm install
npm run dev      # local server with hot reload
npm test         # digest parity with the paper, world port, SHA-256 shim
npm run build    # type-check, then build to site/dist
npm run preview  # serve the built folder
```

## How it is put together

- `index.html` holds every section. Each section's behaviour lives in `src/components/`.
- `src/lib/qfl.ts` imports the library straight from `../ts/src`, so the site always runs the code in this repo. Vite swaps `node:crypto` for the small SHA-256 in `src/lib/sha256.ts`.
- `src/lib/world.ts` is a port of the paper harness's tool world (`harness/world.py`) and its faults. `test/world.test.ts` checks it page by page against the Python output.
- Scripts from the playground and the live demo run in a Web Worker (`src/lib/sandbox.worker.ts`) with network access removed and a 2 second limit.
- The live demo calls OpenRouter with the visitor's own key. They either connect with OpenRouter's sign-in, which makes a key capped at $1, or paste a key. The key is kept in `sessionStorage` only. No key is ever built into the site.

## Paper data

`src/data/paper.json` (schemas, tasks, results, recorded runs) and `test/fixtures/world-pages.json` come from the paper repo. To refresh them after the paper changes:

```sh
git clone https://github.com/shubhamcodess/codemode-quiet-faults ../../codemode-quiet-faults
python3 -I scripts/extract-paper.py ../../codemode-quiet-faults
npm test
```

## Deploying

`.github/workflows/pages.yml` tests, builds and deploys on every push to `main` that touches `site/` or `ts/src/`. In the repo's Settings → Pages, set Source to **GitHub Actions** once.
