import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Page, Repo } from "@repo-index/shared";
import { setup } from "./helpers";

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup({ seed: true });
});
afterAll(() => ctx.cleanup());

describe("REST API", () => {
  it("serves the seeded index with filters", async () => {
    const res = await ctx.app.request("/api/v1/repos?category=security&sort=stars&limit=5");
    expect(res.status).toBe(200);
    const page = (await res.json()) as Page<Repo>;
    expect(page.total).toBeGreaterThan(100);
    expect(page.items).toHaveLength(5);
    expect(page.items.every((r) => r.category === "security")).toBe(true);
    expect(page.items[0]!.stars!).toBeGreaterThanOrEqual(page.items[1]!.stars!);
  });

  it("requires all requested tags", async () => {
    const page = (await (await ctx.app.request("/api/v1/repos?tags=MCP,Python&limit=50")).json()) as Page<Repo>;
    expect(page.items.every((r) => r.tags.includes("MCP") && r.tags.includes("Python"))).toBe(true);
  });

  it("rejects writes without a token", async () => {
    const res = await ctx.app.request("/api/v1/repos", { method: "POST", body: JSON.stringify({ repo: "acme/tool" }) });
    expect(res.status).toBe(401);
  });

  it("adds a repo, enriching and classifying it", async () => {
    const res = await ctx.app.request("/api/v1/repos", { method: "POST", headers: ctx.auth, body: JSON.stringify({ repo: "https://github.com/acme/wg-panel" }) });
    expect(res.status).toBe(201);
    const repo = (await res.json()) as Repo;
    expect(repo).toMatchObject({ fullName: "acme/wg-panel", category: "networking", stars: 1234, source: "api" });
    expect(repo.description.split(/[.!?]\s/).length).toBeGreaterThanOrEqual(2);
    expect(repo.highlights.length).toBeGreaterThan(0);
    expect(repo).not.toHaveProperty("fullNameKey");
  });

  it("rejects duplicates case-insensitively", async () => {
    const res = await ctx.app.request("/api/v1/repos", { method: "POST", headers: ctx.auth, body: JSON.stringify({ repo: "ACME/WG-PANEL" }) });
    expect(res.status).toBe(409);
  });

  it("follows GitHub renames and finds repos by their old name", async () => {
    const res = await ctx.app.request("/api/v1/repos", { method: "POST", headers: ctx.auth, body: JSON.stringify({ repo: "acme/old", category: "developer-tools" }) });
    expect(((await res.json()) as Repo).previousName).toBe("acme/old");
    const byOld = await ctx.app.request("/api/v1/repos/acme/old");
    expect(((await byOld.json()) as Repo).fullName).toBe("acme/new");
  });

  it("refuses repos that do not exist on GitHub", async () => {
    const res = await ctx.app.request("/api/v1/repos", { method: "POST", headers: ctx.auth, body: JSON.stringify({ repo: "missing/thing" }) });
    expect(res.status).toBe(422);
  });

  it("validates subcategories against the category", async () => {
    const res = await ctx.app.request("/api/v1/repos", {
      method: "POST", headers: ctx.auth,
      body: JSON.stringify({ repo: "acme/x", category: "networking", subcategory: "roblox-tooling-and-libraries" }),
    });
    expect(res.status).toBe(422);
    expect(((await res.json()) as { error: { details: { allowed: string[] } } }).error.details.allowed).toContain("vpn-and-mesh-networks");
  });

  it("updates and deletes", async () => {
    const patch = await ctx.app.request("/api/v1/repos/acme/wg-panel", { method: "PATCH", headers: ctx.auth, body: JSON.stringify({ notes: "try it", tags: ["Docker"] }) });
    expect(((await patch.json()) as Repo).tags).toEqual(["Docker"]);
    expect((await ctx.app.request("/api/v1/repos/acme/wg-panel", { method: "DELETE", headers: ctx.auth })).status).toBe(204);
    expect((await ctx.app.request("/api/v1/repos/acme/wg-panel")).status).toBe(404);
  });

  it("falls back to the repo name when GitHub has no description", async () => {
    const res = await ctx.app.request("/api/v1/repos", { method: "POST", headers: ctx.auth, body: JSON.stringify({ repo: "blank/quiet-tool" }) });
    expect(res.status).toBe(201);
    const repo = (await res.json()) as Repo;
    expect(repo.summary).toBe("quiet-tool");
    expect(repo.description.trim()).not.toBe(".");
  });

  it("reports stats", async () => {
    const stats = (await (await ctx.app.request("/api/v1/stats")).json()) as { repos: number; tags: unknown[] };
    expect(stats.repos).toBeGreaterThan(1600);
    expect(stats.tags.length).toBeGreaterThan(20);
  });
});

describe("GitHub renames", () => {
  it("keeps the old name when a repo is renamed into one that is already indexed", async () => {
    // Enrichment off so both rows can be created under their raw names; refreshStats still calls GitHub.
    const ctx2 = await setup({ env: { ENRICH_ON_ADD: "false" } });
    try {
      for (const repo of ["acme/new", "acme/old"]) {
        const res = await ctx2.app.request("/api/v1/repos", {
          method: "POST", headers: ctx2.auth,
          body: JSON.stringify({ repo, summary: "Terminal dashboard", category: "developer-tools" }),
        });
        expect(res.status).toBe(201);
      }
      // GitHub reports acme/old -> acme/new, which is taken: the rename must be skipped, not crash.
      const res = await ctx2.app.request("/api/v1/repos/acme/old/refresh", { method: "POST", headers: ctx2.auth });
      expect(res.status).toBe(200);
      const refreshed = (await res.json()) as Repo;
      expect(refreshed.fullName).toBe("acme/old");
      expect(refreshed.stars).toBe(1234);
      expect(refreshed.statsCheckedAt).not.toBeNull();
      // and the repo that owns the name is untouched
      const other = (await (await ctx2.app.request("/api/v1/repos/acme/new")).json()) as Repo;
      expect(other.fullName).toBe("acme/new");
    } finally {
      ctx2.cleanup();
    }
  });
});
