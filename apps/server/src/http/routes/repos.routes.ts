import { Hono } from "hono";
import { z } from "zod";
import { categoryLabel, subcategoryLabel } from "@repo-index/shared";
import { bulkCreateSchema, repoCreateSchema, repoListQuerySchema, repoSlugSchema, repoUpdateSchema } from "@repo-index/shared/schemas";
import type { RepoService } from "../../services/repo.service";
import { validate } from "../validate";

const slugParams = z.object({ owner: z.string(), name: z.string() });
const slugOf = (p: { owner: string; name: string }) => repoSlugSchema.parse(`${p.owner}/${p.name}`);

const csvCell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export function repoRoutes(service: RepoService) {
  return new Hono()
    .get("/", validate("query", repoListQuerySchema), async (c) => c.json(await service.list(c.req.valid("query"))))

    .get("/export.csv", validate("query", repoListQuerySchema), async (c) => {
      const { items } = await service.list({ ...c.req.valid("query"), limit: 100_000, offset: 0 });
      const header = ["Repo", "URL", "Summary", "Description", "Category", "Subcategory", "Tags", "Stars", "Last push", "Created", "Source"];
      const rows = items.map((r) =>
        [r.fullName, r.url, r.summary, r.description, categoryLabel(r.category), subcategoryLabel(r.category, r.subcategory),
          r.tags.join("; "), r.stars, r.pushedAt, r.githubCreatedAt, r.source].map(csvCell).join(","),
      );
      c.header("Content-Type", "text/csv; charset=utf-8");
      c.header("Content-Disposition", 'attachment; filename="repo-index.csv"');
      return c.body([header.join(","), ...rows].join("\n"));
    })

    .post("/check", validate("json", z.object({ repos: z.array(repoSlugSchema).min(1).max(500) })), async (c) =>
      c.json({ results: await service.check(c.req.valid("json").repos) }),
    )

    .post("/", validate("json", repoCreateSchema), async (c) => c.json(await service.create(c.req.valid("json"), "api"), 201))

    .post("/bulk", validate("json", bulkCreateSchema), async (c) =>
      c.json(await service.createMany(c.req.valid("json").repos, "api"), 207),
    )

    .get("/:owner/:name", validate("param", slugParams), async (c) => c.json(await service.get(slugOf(c.req.valid("param")))))

    .patch("/:owner/:name", validate("param", slugParams), validate("json", repoUpdateSchema), async (c) =>
      c.json(await service.update(slugOf(c.req.valid("param")), c.req.valid("json"))),
    )

    .delete("/:owner/:name", validate("param", slugParams), async (c) => {
      await service.remove(slugOf(c.req.valid("param")));
      return c.body(null, 204);
    })

    .post("/:owner/:name/refresh", validate("param", slugParams), async (c) =>
      c.json(await service.refreshStats(slugOf(c.req.valid("param")))),
    );
}
