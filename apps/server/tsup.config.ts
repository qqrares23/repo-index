import { defineConfig } from "tsup";

export default defineConfig({
  entry: { index: "src/index.ts", "mcp-stdio": "src/mcp/stdio.ts" },
  format: ["esm"],
  platform: "node",
  target: "node22",
  outDir: "dist",
  clean: true,
  sourcemap: true,
  // Bundle the workspace package; keep real npm dependencies external.
  noExternal: ["@repo-index/shared"],
});
