import { serve } from "@hono/node-server";
import { loadEnv } from "./config/env";
import { createContainer } from "./container";
import { createApp } from "./http/app";
import { createLogger } from "./lib/logger";
import { startStatsRefreshJob } from "./services/stats-refresh.job";

const env = loadEnv();
const log = createLogger(env.LOG_LEVEL);

const container = await createContainer(env, log);
const app = createApp(container);
const stopJob = startStatsRefreshJob(
  container.repoService,
  { intervalHours: container.github.hasToken ? env.REFRESH_INTERVAL_HOURS : 0, batchSize: env.REFRESH_BATCH_SIZE },
  log.child({ module: "stats-job" }),
);

const server = serve({ fetch: app.fetch, hostname: env.HOST, port: env.PORT }, (info) => {
  log.info({ url: `http://${env.HOST}:${info.port}`, mcp: "/mcp", api: "/api/v1" }, "repo-index listening");
});

server.on("error", (err: NodeJS.ErrnoException) => {
  log.fatal({ err: err.message, code: err.code, port: env.PORT }, err.code === "EADDRINUSE" ? "port already in use" : "server error");
  process.exit(1);
});

let closing = false;
const shutdown = (signal: string) => {
  if (closing) return;
  closing = true;
  log.info({ signal }, "shutting down");
  stopJob();
  server.close(() => {
    container.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

