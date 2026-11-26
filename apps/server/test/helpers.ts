import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadEnv } from "../src/config/env";
import { createContainer } from "../src/container";
import { createApp } from "../src/http/app";
import { createLogger } from "../src/lib/logger";
import type { GitHubApi, GitHubRepoMeta } from "../src/services/github.client";

export const TOKEN = "test-token-0123456789abcdef";

/**
 * In-process fake of the GitHub API. Repos named "missing/*" do not exist; "*\/old" was renamed
 * to "*\/new"; "blank/*" has no GitHub description (the API returns "" rather than null).
 */
export const fakeGitHub: GitHubApi = {
  hasToken: false,
  async getRepo(slug) {
    if (slug.startsWith("missing/")) return null;
    const fullName = slug.endsWith("/old") ? slug.replace(/\/old$/, "/new") : slug;
    const description = slug.startsWith("blank/") ? "" : "Self-hosted VPN dashboard for WireGuard";
    return { fullName, description, stars: 1234, pushedAt: "2026-11-20", createdAt: "2026-02-01", archived: false, language: "Go", topics: [] } satisfies GitHubRepoMeta;
  },
  async getReadme() {
    return "# Tool\n\nTool is a lightweight dashboard that lets you manage WireGuard peers from the browser.\n\n## Features\n\n- Add and revoke peers in one click\n- QR codes for mobile clients\n- Runs as a single Docker container\n";
  },
};

export async function setup({ seed = false, env: overrides = {} }: { seed?: boolean; env?: NodeJS.ProcessEnv } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "repo-index-test-"));
  const env = loadEnv({
    API_TOKEN: TOKEN,
    DATABASE_URL: `file:${join(dir, "test.db")}`,
    SEED_ON_EMPTY: String(seed),
    LOG_LEVEL: "silent",
    ...overrides,
  });
  const container = await createContainer(env, createLogger("silent"), { github: fakeGitHub });
  const app = createApp(container);
  const auth = { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" };
  return {
    app,
    container,
    auth,
    cleanup() {
      container.close();
      try {
        rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
      } catch {
        // Windows keeps a handle on the SQLite file after close, which would fail the suite on a
        // temp directory the OS cleans up anyway.
      }
    },
  };
}
