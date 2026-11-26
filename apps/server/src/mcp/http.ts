import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { Handler } from "hono";
import type { RepoService } from "../services/repo.service";
import { createMcpServer } from "./server";

/**
 * Stateless Streamable HTTP endpoint: a fresh MCP server per request,
 * so it scales horizontally and needs no session storage.
 */
export function mcpHandler(service: RepoService): Handler {
  return async (c) => {
    const server = createMcpServer(service);
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    await server.connect(transport);
    try {
      return await transport.handleRequest(c.req.raw);
    } finally {
      void server.close();
    }
  };
}
