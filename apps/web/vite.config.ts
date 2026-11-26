import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const repoRoot = fileURLToPath(new URL("../..", import.meta.url));

export default defineConfig(({ mode }) => {
  // Read the same root .env as the server so the dev proxy always targets the right port.
  const env = loadEnv(mode, repoRoot, "");
  const apiTarget = env.API_PROXY_TARGET || `http://localhost:${env.PORT || 8790}`;
  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      proxy: { "/api": apiTarget, "/mcp": apiTarget },
    },
    build: { outDir: "dist", sourcemap: true },
  };
});