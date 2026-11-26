import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createMcpServer } from "../src/mcp/server";
import { setup } from "./helpers";

let ctx: Awaited<ReturnType<typeof setup>>;
let client: Client;

beforeAll(async () => {
  ctx = await setup();
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await createMcpServer(ctx.container.repoService).connect(serverSide);
  client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(clientSide);
});
afterAll(async () => {
  await client.close();
  ctx.cleanup();
});

const call = async (name: string, args: Record<string, unknown>) => {
  const res = (await client.callTool({ name, arguments: args })) as { isError?: boolean; content: { text: string }[] };
  return { isError: Boolean(res.isError), data: res.isError ? res.content[0]!.text : JSON.parse(res.content[0]!.text) };
};

describe("MCP tools", () => {
  it("lists the expected tools", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(
      ["add_repo", "add_repos", "check_repos", "get_repo", "list_taxonomy", "refresh_repo", "remove_repo", "search_repos", "update_repo"],
    );
  });

  it("adds, finds, checks and removes a repo", async () => {
    const added = await call("add_repo", { repo: "acme/mcp-tool", category: "agent-infrastructure", description: "Connects agents to a vector store. It runs locally and needs no account. Useful for prototyping RAG." });
    expect(added.isError).toBe(false);
    expect(added.data.repo).toBe("acme/mcp-tool");

    const found = await call("search_repos", { query: "mcp-tool" });
    expect(found.data.total).toBe(1);

    const checked = await call("check_repos", { repos: ["acme/mcp-tool", "acme/nope"] });
    expect(checked.data.map((r: { exists: boolean }) => r.exists)).toEqual([true, false]);

    const dup = await call("add_repo", { repo: "acme/mcp-tool" });
    expect(dup.isError).toBe(true);

    expect((await call("remove_repo", { repo: "acme/mcp-tool" })).isError).toBe(false);
  });

  it("explains invalid tags", async () => {
    const res = await call("add_repo", { repo: "acme/tagged", tags: ["Not a tag"] });
    expect(res.isError).toBe(true);
    expect(res.data).toContain("Unknown tags");
  });
});
