import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  // Relative asset paths, so the same build works at /qfl/ on GitHub Pages and in a preview.
  base: "./",
  resolve: {
    alias: {
      // QFL's only Node API is createHash for opaque tokens; the shim gives the same hashes.
      "node:crypto": here("./src/lib/sha256.ts"),
    },
  },
  server: { fs: { allow: [here("..")] } },
  worker: { format: "es" },
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
    // Two pages: the paper at / and the docs at /docs/.
    rollupOptions: { input: { main: here("./index.html"), docs: here("./docs/index.html") } },
  },
});
