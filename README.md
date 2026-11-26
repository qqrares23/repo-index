# Repo Index

A self-hosted, searchable catalogue of useful GitHub repos, with a web UI, a REST API and an MCP server so AI agents can search it and add new finds.

- **Web app:** browse 1,600+ curated repos by category, subcategory, tag and focus area; add, edit and remove repos.
- **REST API:** `/api/v1`, token-protected writes.
- **MCP server:** `/mcp` (Streamable HTTP) and a stdio entry. Tools: search, check, add, bulk add, update, remove, refresh.
- **Auto-enrichment:** give it `owner/name`. It fetches stars, dates and the README from GitHub, then picks the category, subcategory and tags and writes a short description.

Architecture, API reference and operations guide: **[documentation.md](./documentation.md)**.

## Quick start (Docker)

```bash
cp .env.example .env
# edit .env: set API_TOKEN to a long random string (and GITHUB_TOKEN if you have one)
docker compose up -d --build
```

Open http://localhost:8787. Go to **Settings** and paste your `API_TOKEN` to enable adding and editing from the browser.

The first start imports the curated index. Data lives in the `repo-index-data` Docker volume.

## Connect an AI agent

**Claude Code**

```bash
claude mcp add --transport http repo-index http://localhost:8787/mcp \
  --header "Authorization: Bearer YOUR_API_TOKEN"
```

Then ask things like “find self-hosted VPN tools in my repo index” or “add github.com/owner/name to my repo index”.

**Claude Desktop** (stdio, via the running container). Add this to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "repo-index": {
      "command": "docker",
      "args": ["exec", "-i", "repo-index", "node", "apps/server/dist/mcp-stdio.js"]
    }
  }
}
```

**Other MCP clients:** point them at `http://localhost:8787/mcp` with the header `Authorization: Bearer YOUR_API_TOKEN`.

## REST API examples

```bash
TOKEN=your-api-token

# Search
curl "http://localhost:8787/api/v1/repos?q=wireguard&sort=stars&limit=5"

# Add (only "repo" is required)
curl -X POST http://localhost:8787/api/v1/repos \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"repo":"https://github.com/owner/name"}'

# Check which repos already exist
curl -X POST http://localhost:8787/api/v1/repos/check \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"repos":["sharkdp/fd","owner/new-thing"]}'
```

## Local development

Requires Node.js 22+.

```bash
npm install
cp .env.example .env     # set API_TOKEN
npm run dev              # API + MCP on :8787, web on :5173
npm run check            # typecheck + tests
npm run build && npm start
```

| Path | What |
| --- | --- |
| `apps/server` | Hono API, MCP server, SQLite (Drizzle), background stats refresh |
| `apps/web` | React + Vite + Tailwind CSS + daisyUI |
| `packages/shared` | Types, taxonomy rules, validation schemas, description builder |
