const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:8787";

const snippets = [
  {
    title: "Claude Code (HTTP MCP)",
    code: `claude mcp add --transport http repo-index ${origin}/mcp \\\n  --header "Authorization: Bearer YOUR_API_TOKEN"`,
  },
  {
    title: "Any MCP client (JSON config)",
    code: JSON.stringify({ mcpServers: { "repo-index": { type: "http", url: `${origin}/mcp`, headers: { Authorization: "Bearer YOUR_API_TOKEN" } } } }, null, 2),
  },
  {
    title: "REST API: add a repo",
    code: `curl -X POST ${origin}/api/v1/repos \\\n  -H "Authorization: Bearer YOUR_API_TOKEN" \\\n  -H "Content-Type: application/json" \\\n  -d '{"repo":"owner/name"}'`,
  },
];

export function ConnectionGuide() {
  return (
    <section className="card card-border bg-base-100">
      <div className="card-body">
        <h2 className="card-title">Connect an AI agent or script</h2>
        <p className="text-base-content/70">
          The MCP server exposes tools to search, check, add, update and remove repos. Full API reference is in <code>documentation.md</code>.
        </p>
        {snippets.map((s) => (
          <div key={s.title}>
            <h3 className="mb-1 text-sm font-semibold">{s.title}</h3>
            <pre className="overflow-x-auto rounded-box bg-base-200 p-3 text-xs"><code>{s.code}</code></pre>
          </div>
        ))}
      </div>
    </section>
  );
}
