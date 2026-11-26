import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadEnv } from "../config/env";
import { createContainer } from "../container";
import { createLogger } from "../lib/logger";
import { createMcpServer } from "./server";

/** Local stdio entry for MCP clients that launch a command (e.g. Claude Desktop). Logs go to stderr. */
const env = loadEnv();
const log = createLogger(env.LOG_LEVEL, 2);
const container = await createContainer(env, log);
const server = createMcpServer(container.repoService);
await server.connect(new StdioServerTransport());
log.info("MCP stdio server ready");

const shutdown = async () => {
  await server.close();
  container.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
