import { Hono } from "hono";
import type { RepoService } from "../../services/repo.service";

export function metaRoutes(service: RepoService) {
  return new Hono()
    .get("/taxonomy", (c) => {
      c.header("Cache-Control", "public, max-age=300");
      return c.json(service.taxonomy());
    })
    .get("/stats", async (c) => c.json(await service.stats()))
    .get("/videos", async (c) => c.json(await service.listVideos()));
}
