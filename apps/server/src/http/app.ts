import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import type { Container } from "../container";
import { notFound } from "../lib/errors";
import { mcpHandler } from "../mcp/http";
import { requireToken, requireTokenForWrites } from "./middleware/auth";
import { errorHandler } from "./middleware/error-handler";
import { requestLogger } from "./middleware/request-logger";
import { metaRoutes } from "./routes/meta.routes";
import { repoRoutes } from "./routes/repos.routes";
import { mountWebApp } from "./static";

export function createApp({ env, log, repoService }: Pick<Container, "env" | "log" | "repoService">) {
  const app = new Hono();
  const httpLog = log.child({ module: "http" });

  app.onError(errorHandler(httpLog));
  app.use("*", requestLogger(httpLog));
  app.use("*", secureHeaders({ crossOriginResourcePolicy: false }));
  if (env.CORS_ORIGINS.length) {
    app.use("/api/*", cors({ origin: env.CORS_ORIGINS, allowHeaders: ["Authorization", "Content-Type"], maxAge: 600 }));
  }

  // ---- REST API (v1) ----
  const api = new Hono()
    .get("/health", (c) => c.json({ status: "ok", time: new Date().toISOString() }))
    .use("*", bodyLimit({ maxSize: 1024 * 1024 }))
    .use("*", requireTokenForWrites(env.API_TOKEN, env.PUBLIC_READ))
    .route("/", metaRoutes(repoService))
    .route("/repos", repoRoutes(repoService))
    .all("*", () => {
      throw notFound("Endpoint");
    });
  app.route("/api/v1", api);

  // ---- MCP (Streamable HTTP) ----
  app.all("/mcp", bodyLimit({ maxSize: 1024 * 1024 }), requireToken(env.API_TOKEN), mcpHandler(repoService));

  // ---- Web app (optional, same origin) ----
  if (env.WEB_DIST_DIR && mountWebApp(app, env.WEB_DIST_DIR)) httpLog.info({ dir: env.WEB_DIST_DIR }, "serving web app");

  return app;
}

export type App = ReturnType<typeof createApp>;
