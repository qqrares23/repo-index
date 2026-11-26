import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ALL_TAGS, categoryLabel, subcategoryLabel, type Repo } from "@repo-index/shared";
import { categoryIdSchema, focusIdSchema, repoCreateSchema, repoSlugSchema, repoSourceSchema, repoUpdateSchema } from "@repo-index/shared/schemas";
import type { RepoService } from "../services/repo.service";

const text = (value: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(value, null, 1) }] });
const fail = (err: unknown) => ({
  isError: true,
  content: [{ type: "text" as const, text: (err as Error).message + ((err as { details?: unknown }).details ? `\n${JSON.stringify((err as { details?: unknown }).details)}` : "") }],
});

/** Compact view that keeps tool results small for the model. */
const brief = (r: Repo) => ({
  repo: r.fullName,
  url: r.url,
  category: `${categoryLabel(r.category)} › ${subcategoryLabel(r.category, r.subcategory)}`,
  summary: r.summary,
  stars: r.stars,
  lastPush: r.pushedAt,
  tags: r.tags,
});

const safe = <A>(fn: (args: A) => Promise<unknown>) => async (args: A) => {
  try {
    return text(await fn(args));
  } catch (err) {
    return fail(err);
  }
};

export function registerTools(server: McpServer, service: RepoService) {
  server.registerTool(
    "list_taxonomy",
    {
      title: "List categories, subcategories, tags and focus areas",
      description: "Returns every category id with its subcategory ids, the allowed tags and focus areas, with repo counts. Call this before add_repo so you can pick valid ids.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    safe(async () => {
      const [tax, stats] = [service.taxonomy(), await service.stats()];
      const count = (list: { id: string; count: number }[], id: string) => list.find((x) => x.id === id)?.count ?? 0;
      return {
        categories: tax.categories.map((c) => ({
          id: c.id,
          label: c.label,
          repos: count(stats.categories, c.id),
          subcategories: c.subcategories.map((s) => ({ id: s.id, label: s.label, repos: count(stats.subcategories, `${c.id}/${s.id}`) })),
        })),
        tags: tax.tags,
        focusAreas: tax.focusAreas,
      };
    }),
  );

  server.registerTool(
    "search_repos",
    {
      title: "Search the repo index",
      description: "Full-text search with optional filters. Returns compact results sorted by the chosen order.",
      inputSchema: {
        query: z.string().optional().describe("Words to match in name, summary, description or tags"),
        category: categoryIdSchema.optional(),
        subcategory: z.string().optional(),
        tags: z.array(z.string()).optional().describe("All of these tags must be present"),
        focus: z.array(focusIdSchema).optional(),
        sort: z.enum(["stars", "updated", "added", "name", "category"]).default("stars"),
        limit: z.number().int().min(1).max(50).default(20),
      },
      annotations: { readOnlyHint: true },
    },
    safe(async ({ query, category, subcategory, tags, focus, sort, limit }) => {
      const page = await service.list({ q: query, category, subcategory, tags, focus, sort, limit, offset: 0 });
      return { total: page.total, results: page.items.map(brief) };
    }),
  );

  server.registerTool(
    "get_repo",
    {
      title: "Get one repo",
      description: "Full details of a repo in the index, by owner/name or GitHub URL.",
      inputSchema: { repo: z.string() },
      annotations: { readOnlyHint: true },
    },
    safe(async ({ repo }) => service.get(repoSlugSchema.parse(repo))),
  );

  server.registerTool(
    "check_repos",
    {
      title: "Check which repos are already indexed",
      description: "Use before adding repos to avoid duplicates. Accepts owner/name or GitHub URLs.",
      inputSchema: { repos: z.array(z.string()).min(1).max(200) },
      annotations: { readOnlyHint: true },
    },
    safe(async ({ repos }) => service.check(repos.map((r) => repoSlugSchema.parse(r)))),
  );

  const addShape = {
    repo: z.string().describe("owner/name or GitHub URL"),
    category: categoryIdSchema.optional().describe("Category id from list_taxonomy; guessed if omitted"),
    subcategory: z.string().optional().describe("Subcategory id within the category; classified if omitted"),
    summary: z.string().optional().describe("One line on what it does; defaults to the GitHub description"),
    description: z.string().optional().describe("2–4 plain sentences explaining what it does and who it is for; generated from the README if omitted"),
    tags: z.array(z.string()).optional().describe(`Extra tags. Allowed: ${ALL_TAGS.join(", ")}`),
    source: repoSourceSchema.optional(),
    sourceDetail: z.string().optional().describe("Where you found it, e.g. a search query or article"),
    notes: z.string().optional(),
  };

  server.registerTool(
    "add_repo",
    {
      title: "Add a repo",
      description: "Adds a GitHub repo. The server fetches stars, dates and README from GitHub, then classifies and tags it. Fails if it already exists.",
      inputSchema: addShape,
      annotations: { readOnlyHint: false, idempotentHint: false },
    },
    safe(async (args) => brief(await service.create(repoCreateSchema.parse({ ...args, source: args.source ?? "mcp" }), "mcp"))),
  );

  server.registerTool(
    "add_repos",
    {
      title: "Add several repos",
      description: "Adds up to 50 repos in one call. Existing ones are skipped, not overwritten.",
      inputSchema: { repos: z.array(z.object(addShape)).min(1).max(50) },
      annotations: { readOnlyHint: false },
    },
    safe(async ({ repos }) => {
      const result = await service.createMany(repos.map((r) => repoCreateSchema.parse({ ...r, source: r.source ?? "mcp" })), "mcp");
      return { created: result.created.map(brief), skipped: result.skipped, failed: result.failed };
    }),
  );

  server.registerTool(
    "update_repo",
    {
      title: "Update a repo",
      description: "Changes category, subcategory, summary, description, tags or notes of an indexed repo.",
      inputSchema: {
        repo: z.string(),
        category: categoryIdSchema.optional(),
        subcategory: z.string().optional(),
        summary: z.string().optional(),
        description: z.string().optional(),
        tags: z.array(z.string()).optional(),
        notes: z.string().optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: true },
    },
    safe(async ({ repo, ...patch }) => brief(await service.update(repoSlugSchema.parse(repo), repoUpdateSchema.parse(patch)))),
  );

  server.registerTool(
    "remove_repo",
    {
      title: "Remove a repo",
      description: "Deletes a repo from the index. This cannot be undone.",
      inputSchema: { repo: z.string() },
      annotations: { readOnlyHint: false, destructiveHint: true },
    },
    safe(async ({ repo }) => {
      await service.remove(repoSlugSchema.parse(repo));
      return { removed: repo };
    }),
  );

  server.registerTool(
    "refresh_repo",
    {
      title: "Refresh GitHub stats",
      description: "Re-reads stars and activity dates from GitHub for one repo, following renames.",
      inputSchema: { repo: z.string() },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: true },
    },
    safe(async ({ repo }) => brief(await service.refreshStats(repoSlugSchema.parse(repo)))),
  );
}
