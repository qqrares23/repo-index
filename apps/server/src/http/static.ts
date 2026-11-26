import { existsSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { serveStatic } from "@hono/node-server/serve-static";
import type { Hono } from "hono";

/** Serves the built web app with an SPA fallback to index.html. */
export function mountWebApp(app: Hono, distDir: string) {
  const indexFile = join(distDir, "index.html");
  if (!existsSync(indexFile)) return false;
  const root = relative(process.cwd(), distDir) || ".";
  const html = readFileSync(indexFile, "utf8");

  app.use("/assets/*", async (c, next) => {
    await next();
    if (c.res.ok) c.header("Cache-Control", "public, max-age=31536000, immutable");
  });
  app.use("/*", serveStatic({ root }));
  app.get("*", (c) => {
    c.header("Cache-Control", "no-cache");
    return c.html(html);
  });
  return true;
}
