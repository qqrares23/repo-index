import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { RepoService } from "../services/repo.service";
import { registerTools } from "./tools";

export function createMcpServer(service: RepoService) {
  const server = new McpServer(
    { name: "repo-index", version: "1.0.0" },
    {
      instructions:
        "A curated index of useful GitHub repos. Use search_repos to find tools, check_repos before adding, " +
        "list_taxonomy to pick category/subcategory ids, and add_repo/add_repos to save new finds with a one-line summary " +
        "and a 2–4 sentence description.",
    },
  );
  registerTools(server, service);
  return server;
}
