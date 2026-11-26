# Repo Index — Architecture & Operations

This document is the source of truth for how Repo Index is built, why, and how to run and extend it. Keep it up to date when the architecture changes.

---

## 1. What it is

Repo Index is a self-hosted catalogue of useful GitHub repositories. It has:

- a **web app** to browse by category, subcategory, tag and focus area, and to add, edit or remove repos;
- a **REST API** (`/api/v1`) for scripts and integrations;
- an **MCP server** (`/mcp` over Streamable HTTP, plus a stdio entry) so AI agents can search the index and add new finds;
- a **background job** that keeps GitHub stars and activity dates fresh.

New repos only need `owner/name`. The server pulls metadata and the README from GitHub, then classifies, tags and describes the repo with the same rules used for the curated seed data.

### Design goals

| Goal | How |
| --- | --- |
| Easy to read and trace | Thin layers with one job each (route → service → repository), plain functions, no magic DI container |
| Fast and light | Hono on Node, SQLite (libSQL) with indexes, single small container |
| Safe by default | Token-protected writes, constant-time token checks, input validation at the edge, secure headers, body limits |
| One source of truth | Taxonomy, validation schemas and API types live in `packages/shared` and are used by both apps |
| Easy to operate | One Docker image, one volume, health endpoint, structured JSON logs, automatic migrations and seeding |

---

## 2. Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Language | TypeScript (strict) | Shared types end to end |
| Backend framework | [Hono](https://hono.dev) + `@hono/node-server` | Tiny, very fast, Web-standard `Request`/`Response`, readable routing |
| Database | SQLite via [libSQL](https://github.com/tursodatabase/libsql) | Zero-ops, file-based, WAL mode; can point at a libSQL/Turso server later by changing `DATABASE_URL` |
| ORM / migrations | [Drizzle ORM](https://orm.drizzle.team) + drizzle-kit | Typed schema in code, SQL-like queries, generated SQL migrations |
| Validation | [Zod](https://zod.dev) (shared) | One schema validates REST bodies, query strings and MCP tool input |
| MCP | `@modelcontextprotocol/sdk` | Official SDK; stateless Streamable HTTP + stdio |
| Logging | [pino](https://getpino.io) | Structured JSON, very low overhead |
| Frontend | React 19 + Vite | Fast dev server and build |
| Styling | Tailwind CSS 4 + [daisyUI 5](https://daisyui.com) | Utility CSS with ready-made, themeable components (light/dark) |
| Data fetching | TanStack Query | Caching, pagination, invalidation after mutations |
| Routing | React Router | URL-driven pages and filters |
| Tests | Vitest | Same runner for shared logic, API and MCP |
| Packaging | npm workspaces, tsup (server bundle), Docker multi-stage | Small runtime image, reproducible builds |

---

## 3. Repository layout

```
repo-index/
├── apps/
│   ├── server/                     # Backend: REST API, MCP, background job
│   │   ├── src/
│   │   │   ├── index.ts            # HTTP entry: env → container → app → listen; graceful shutdown
│   │   │   ├── container.ts        # Composition root: wires db, repositories, services
│   │   │   ├── config/env.ts       # Zod-validated environment (loads ../../.env if present)
│   │   │   ├── db/
│   │   │   │   ├── schema.ts       # Drizzle tables + indexes
│   │   │   │   ├── client.ts       # Open libSQL, WAL, run migrations
│   │   │   │   └── seed.ts         # First-boot import of the curated index
│   │   │   ├── repositories/       # Data access only (SQL), no business rules
│   │   │   ├── services/           # Business rules: enrichment, classification, refresh
│   │   │   │   ├── repo.service.ts
│   │   │   │   ├── github.client.ts
│   │   │   │   └── stats-refresh.job.ts
│   │   │   ├── http/
│   │   │   │   ├── app.ts          # Middleware order, route mounting, static web app
│   │   │   │   ├── routes/         # repos.routes.ts, meta.routes.ts
│   │   │   │   ├── middleware/     # auth, error handler, request logger
│   │   │   │   ├── validate.ts     # zod validator → shared error format
│   │   │   │   └── static.ts       # Serves apps/web/dist with SPA fallback
│   │   │   ├── mcp/
│   │   │   │   ├── tools.ts        # Tool definitions (thin wrappers over RepoService)
│   │   │   │   ├── server.ts       # McpServer factory
│   │   │   │   ├── http.ts         # Stateless Streamable HTTP handler
│   │   │   │   └── stdio.ts        # stdio entry for command-launched clients
│   │   │   └── lib/                # errors, logger, paths
│   │   ├── drizzle/                # SQL migrations + meta/_journal.json (commit these;
│   │   │                           #   generated for schema changes, hand-written for data)
│   │   ├── seed/                   # repos.json + videos.json (curated index)
│   │   └── test/                   # API + MCP integration tests (+ helpers.ts fixtures)
│   └── web/                        # Frontend SPA
│       └── src/
│           ├── main.tsx            # Providers (React Query, Router)
│           ├── router.tsx          # Route table; every page renders inside AppLayout
│           ├── layouts/            # AppLayout: navbar + responsive drawer + <Outlet/>
│           ├── pages/              # Thin pages that compose components
│           ├── components/
│           │   ├── shared/         # Generic UI: Icon, Modal, PageHeader, SearchInput, EmptyState…
│           │   ├── layout/         # Navbar, Sidebar, ThemeToggle, Brand
│           │   ├── repos/          # Repo-specific UI: RepoCard, RepoList, RepoFilters, RepoForm…
│           │   └── settings/       # ApiTokenForm, ConnectionGuide
│           ├── hooks/              # Custom hooks: data, filters, mutations, token, theme
│           ├── lib/                # api-client, query keys/client, token store, formatters
│           └── types/              # UI types (filters) + re-exported shared types
├── packages/
│   └── shared/                     # Used by both apps
│       └── src/
│           ├── types/              # Interfaces: Repo, Taxonomy, API contracts
│           ├── taxonomy/           # Category/subcategory/tag rules + classifiers
│           ├── content/            # README parsing, description builder
│           ├── schemas/            # Zod schemas (subpath export: @repo-index/shared/schemas)
│           └── utils/              # Repo slug parsing
├── Dockerfile · docker-compose.yml · .env.example
├── documentation.md                # This file
└── README.md                       # Quick start
```

**Rule of thumb:** a page should read like a table of contents. Pages compose components; components get data through hooks; hooks call `lib/api-client`; nothing in `components/` calls `fetch` directly.

---

## 4. Backend architecture

### 4.1 Layers

```
HTTP request ─▶ middleware ─▶ route ─▶ RepoService ─▶ RepoRepository ─▶ SQLite
                 (logger,      (validate   (rules,        (SQL only)
                  headers,      input)      enrichment,
                  auth, limits)             classification)
MCP tool call ─────────────────────────▶ RepoService (same rules, same validation)
Background job ────────────────────────▶ RepoService.refreshStale()
```

- **Routes** parse and validate input with shared Zod schemas, call one service method, and shape the response. No business logic.
- **Services** own the rules: duplicate detection (including renamed repos), GitHub enrichment, category/subcategory/tag validation, description generation, stats refresh.
- **Repositories** are the only place with SQL. They return domain objects (`Repo`), never raw rows.
- **Composition root** (`container.ts`) builds everything once; tests pass a fake GitHub client through the same function.

### 4.2 Request lifecycle (add a repo)

1. `POST /api/v1/repos` → `requireTokenForWrites` checks `Authorization: Bearer …` in constant time.
2. `validate("json", repoCreateSchema)` normalises `https://github.com/a/b` → `a/b`; errors return `422`.
3. `RepoService.create`:
   1. rejects duplicates by current *or* previous name (`409`);
   2. fetches GitHub metadata (`404` from GitHub → `422` unless `REQUIRE_GITHUB_MATCH=false`), follows renames;
   3. fetches and parses the README (intro paragraph + feature bullets);
   4. takes the summary from the request, else the GitHub description, else the repo name — the fallbacks use `||`, not `??`, because GitHub returns `""` (not `null`) for a repo with no description and an empty summary would yield an empty description;
   5. picks category (given, or `guessCategory`), validates or classifies the subcategory, merges given tags with derived tags, computes focus areas;
   6. builds a 2–4 sentence description unless one was provided;
   7. inserts and logs.
4. Response `201` with the full `Repo`.

### 4.3 Error format

Every error uses one shape (`ApiErrorBody` in shared types):

```json
{ "error": { "code": "invalid_input", "message": "\"x\" is not a subcategory of networking", "details": { "allowed": ["…"] } } }
```

| Status | `code` | When |
| --- | --- | --- |
| 400/422 | `invalid_input` | Validation failed, unknown tag/subcategory, repo not on GitHub |
| 401 | `unauthorized` | Missing or wrong token |
| 404 | `not_found` | Unknown repo or endpoint |
| 409 | `conflict` | Repo already indexed |
| 502 | `upstream_error` | GitHub unreachable or returned an error |
| 503 | `rate_limited` | GitHub rate limit hit (includes reset time) |
| 500 | `internal_error` | Unexpected; details are logged, not returned |

### 4.4 Data model

**`repos`**

| Column | Type | Notes |
| --- | --- | --- |
| `id` | integer PK | Autoincrement |
| `full_name` | text | Canonical `owner/name` |
| `full_name_key` | text **unique** | Lower-cased; enforces case-insensitive uniqueness |
| `previous_name` | text, indexed | Set when GitHub reports a rename |
| `category` / `subcategory` | text | Ids from the shared taxonomy; composite index |
| `summary` | text | One line |
| `description` | text | 2–4 sentences (no star counts: those are rendered live) |
| `highlights`, `tags`, `focus`, `videos` | JSON text | Arrays; filtered with `json_each` |
| `stars` | integer, indexed | From GitHub |
| `pushed_at`, `github_created_at` | text (ISO date) | From GitHub |
| `source`, `source_detail` | text | Where it was found (`mcp`, `api`, `ui`, `github-search`, …) |
| `likely` | boolean | Read off a screen without a link |
| `notes` | text | Private notes |
| `added_at`, `updated_at`, `stats_checked_at` | text (ISO timestamp) | `stats_checked_at` indexed for the refresh job |

**`videos`** — `number` (PK), `author`, `kind` (`video`/`photo`), `url`. Repos reference videos by number.

Derived text such as “It has about 12k GitHub stars and is actively maintained” is computed at render time (`activitySentence` in shared) so it never goes stale.

### 4.5 Migrations and seeding

- Change `apps/server/src/db/schema.ts`, then run `npm run db:generate` to create a new SQL file in `apps/server/drizzle/`. Commit it.
- **Data-only migrations are written by hand**, since `db:generate` only diffs the schema: add the `.sql` file and its `meta/_journal.json` entry yourself (copy the shape of the previous entry and give it a larger `when`; the migrator applies every entry whose `when` is greater than the newest one recorded in `__drizzle_migrations`). `0001_frameworks_split.sql` is the worked example.
- A data migration that rewrites taxonomy ids must be **paired with the same remap in `seed/repos.json`**, or existing databases and fresh installs will disagree.
- Migrations run automatically on every start (`db/client.ts`). They are forward-only; back up before upgrading (see §9.5 — check what `DATABASE_URL` points at first).
- On first start with an empty database, `seed/repos.json` and `seed/videos.json` are imported (`SEED_ON_EMPTY=true`).

### 4.6 Background stats refresh

`stats-refresh.job.ts` runs every `REFRESH_INTERVAL_HOURS` (first run one minute after boot), refreshing the `REFRESH_BATCH_SIZE` repos checked longest ago. It follows renames and stops cleanly on GitHub rate limits. It only starts when `GITHUB_TOKEN` is set, because the anonymous limit (60/hour) is too low.

`refreshStats` applies a rename only when the new name is free: if GitHub reports that `a/b` is now `c/d` and `c/d` is already indexed, writing it would violate the `full_name_key` unique index, so the repo keeps its current name, the stats are still saved, and the clash is logged at `warn`. Merging those two entries is a manual decision.

---

## 5. Taxonomy and content pipeline (`packages/shared`)

- **Categories** (20) each have display-ordered **subcategories** and an ordered list of **rules** (`match` is a case-insensitive regex tested against `owner/name + summary`). The first matching rule wins; the last rule is the catch-all.
- **Frameworks are split by side, then by language**, so both axes are one click apart in the sidebar:
  - **Frontend frameworks & UI** (`frameworks-frontend`) — React & Next.js, Vue & Nuxt, Svelte, Angular, TanStack, State/data/validation, other JS frontend, CSS & styling, Mobile & desktop, Rust frontend, Python frontend.
  - **Backend & web frameworks** (`frameworks-backend`) — one subcategory per language: Node/Deno/Bun, Python, PHP, Ruby, Go, Rust, Java & Kotlin, C# & .NET, Elixir, other backend.
  - Rule order carries the overlaps: TanStack and the cross-platform toolkits (React Native, Expo, Flutter, Electron, Tauri) come before React because they all mention it; a state or validation library (Redux, Zod, tRPC) beats a bare “React” mention; React comes before CSS so “React + Tailwind” stays with React while Tailwind itself is CSS. On the backend Node is last, because so many summaries mention JS/TS in passing. Languages with only one or two entries (Swift, Scala, Haskell, Zig, Clojure, C++, Lua, Dart) live in the catch-all until they earn a subcategory.
  - Frameworks have exactly one home: `developer-tools` no longer carries `frontend-frameworks`, `backend-and-web-frameworks`, `mobile-and-desktop-app-frameworks` or `state-forms-and-data-libraries`.
- **Tags** (33) come from rules too. *Topic* tags (e.g. Design, Red team) only look at the name and summary; factual tags (Python, Docker, Desktop app) may also read the README intro.
- **Focus areas** (8) are cross-cutting filters (Games & Roblox, Web & app dev, Claude skills & plugins, MCP servers, Open-source apps, Cybersecurity, Networking, ML & data).
- **Descriptions**: `buildDescription` = summary + up to two descriptive README sentences (junk such as install steps, badges and pricing is filtered out) + “Highlights include …” + a usage sentence if still short. Max four sentences.

**Adding or changing a category:** edit `taxonomy/definitions.ts` (keep ids stable, they are stored in the database), extend the `CategoryId` union in `types/taxonomy.ts`, run `npm test`. Renaming an id requires a data migration *and* the same remap applied to `seed/repos.json`, so existing databases and fresh installs agree — `drizzle/0001_frameworks_split.sql` is the worked example.

---

## 6. REST API reference (`/api/v1`)

Reads are public when `PUBLIC_READ=true` (default); writes always need `Authorization: Bearer <API_TOKEN>`.

| Method & path | Purpose |
| --- | --- |
| `GET /health` | Liveness (no auth, not logged) |
| `GET /taxonomy` | Categories with subcategories, tags, focus areas |
| `GET /stats` | Totals and counts per category, subcategory, tag, focus |
| `GET /videos` | Saved TikTok videos |
| `GET /repos` | List/search (see query below) → `{ items, total, limit, offset }` |
| `GET /repos/export.csv` | Same filters, CSV download |
| `GET /repos/:owner/:name` | One repo (also by previous name) |
| `POST /repos/check` | `{ repos: string[] }` → which already exist |
| `POST /repos` | Add one repo (`repo` required; everything else optional) |
| `POST /repos/bulk` | `{ repos: [...] }` up to 100 → `{ created, skipped, failed }` (207). Enrichment is sequential (two GitHub calls per repo), so a full batch can hold the request open for minutes — `scripts/import-repos.mjs` sends 25 at a time |
| `PATCH /repos/:owner/:name` | Update category, subcategory, summary, description, tags, notes, videos |
| `DELETE /repos/:owner/:name` | Remove (204) |
| `POST /repos/:owner/:name/refresh` | Re-read stars and dates from GitHub |

**List query:** `q` (words, all must match), `category`, `subcategory`, `tags` (comma-separated, all required), `focus` (comma-separated, all required), `source`, `active=true` (pushed in the last 30 days), `createdThisYear=true`, `sort` (`category` | `stars` | `updated` | `added` | `name`), `limit` (1–500, default 50), `offset`.

**Create body:**

```json
{
  "repo": "owner/name or https://github.com/owner/name",
  "category": "networking",
  "subcategory": "vpn-and-mesh-networks",
  "summary": "One line",
  "description": "Two to four sentences.",
  "tags": ["Docker", "Self-hosted"],
  "source": "github-search",
  "sourceDetail": "topic:wireguard",
  "notes": "Try on the NAS"
}
```

---

## 7. MCP server

| Transport | Endpoint / command | Auth |
| --- | --- | --- |
| Streamable HTTP (stateless, JSON responses) | `POST /mcp` | `Authorization: Bearer <API_TOKEN>` |
| stdio | `node apps/server/dist/mcp-stdio.js` (or `npm run mcp:stdio` in dev) | Local process; uses `DATABASE_URL` directly |

Stateless mode creates a fresh MCP server per request, so there is no session store and the endpoint can sit behind any load balancer.

**Tools**

| Tool | Purpose |
| --- | --- |
| `list_taxonomy` | Category/subcategory ids, tags and focus areas, with counts |
| `search_repos` | Search with filters; compact results |
| `get_repo` | Full details for one repo |
| `check_repos` | Which of a list are already indexed (call before adding) |
| `add_repo` / `add_repos` | Add one / up to 50; enriched and classified server-side |
| `update_repo` | Change category, subcategory, summary, description, tags, notes |
| `remove_repo` | Delete (marked destructive) |
| `refresh_repo` | Re-read GitHub stats |

Tool errors come back as `isError: true` with a readable message and, where useful, the list of allowed values, so an agent can correct itself and retry.

**Client setup**

```bash
# Claude Code
claude mcp add --transport http repo-index http://localhost:8787/mcp \
  --header "Authorization: Bearer $API_TOKEN"
```

```json
// Claude Desktop (stdio through the running container)
{
  "mcpServers": {
    "repo-index": { "command": "docker", "args": ["exec", "-i", "repo-index", "node", "apps/server/dist/mcp-stdio.js"] }
  }
}
```

A cloud-hosted agent (for example a scheduled task) cannot reach `localhost`. Expose the server through a tunnel or reverse proxy with HTTPS first (see §9.3).

---

## 8. Frontend architecture (`apps/web`)

### 8.1 Structure and responsibilities

| Folder | Responsibility | Examples |
| --- | --- | --- |
| `layouts/` | Page chrome shared by all routes | `AppLayout` (navbar, drawer sidebar, `<Outlet/>`) |
| `pages/` | Compose components; almost no logic | `BrowsePage` is four components |
| `components/shared/` | Generic, domain-free UI | `Modal`, `PageHeader`, `SearchInput`, `EmptyState`, `Icon` |
| `components/layout/` | App chrome pieces | `Navbar`, `Sidebar`, `ThemeToggle`, `Brand` |
| `components/repos/` | Repo feature UI | `RepoCard`, `RepoList`, `RepoFilters`, `RepoForm`, `RepoDetails` |
| `components/settings/` | Settings feature UI | `ApiTokenForm`, `ConnectionGuide` |
| `hooks/` | All state and data access | `useRepos`, `useRepoFilters`, `useRepoMutations`, `useApiToken` |
| `lib/` | Framework-free helpers | `api-client`, `query-keys`, `format`, `auth-token` |
| `types/` | UI-only interfaces + shared re-exports | `RepoFilters` |

Keep components small but don't split for its own sake: a new component is worth it when it is reused or when it clearly names a piece of a page.

### 8.2 State

- **URL is the state for browsing.** `useRepoFilters` reads/writes `q`, `category`, `sub`, `tags`, `focus`, `source`, `active`, `new`, `sort`. Every view is shareable and works with the back button.
- **Server state** lives in TanStack Query. Keys are centralised in `lib/query-keys.ts`; mutations invalidate `repos` and `stats` and prime the detail cache.
- **Local state** only for form drafts and the modal open flag.
- **Token** is stored in `localStorage` through a tiny external store (`lib/auth-token.ts`) read by both React (`useApiToken`) and the API client.

### 8.3 Styling

Tailwind 4 with daisyUI 5 components (`navbar`, `drawer`, `menu`, `card`, `badge`, `stats`, `modal`, `fieldset`, `toggle`…). Themes: `light` (default) and `dark` (follows the OS, toggle in the navbar) are custom "card catalogue" palettes (warm paper, ink, one vermilion primary) defined in `index.css` under the built-in names, so change colours there. Type is Geist + Geist Mono (bundled via `@fontsource-variable`, no external requests); mono is used for repo names, counts and paths, and the `eyebrow` utility gives the small uppercase labels. Tailwind only scans `apps/web/src` (`source("./")` in `index.css`).

### 8.4 Bundle

The web app imports shared code from `@repo-index/shared` only. Zod schemas sit behind the `@repo-index/shared/schemas` subpath so they are not bundled into the browser.

---

## 9. Configuration, security and operations

### 9.1 Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `API_TOKEN` | — (required, ≥16 chars) | Write access for API, MCP and UI |
| `GITHUB_TOKEN` | — | Higher GitHub limits; enables the refresh job |
| `PUBLIC_READ` | `true` | `false` makes reads need the token too |
| `PORT` / `HOST` | `8787` / `0.0.0.0` | Listen address *inside* the container. `HOST_PORT` (compose only, default `8787`) is the port published on the host, so `HOST_PORT=8790` means you browse `:8790` while the server still listens on `8787`. |
| `DATABASE_URL` | `file:<repo>/data/repo-index.db` | libSQL URL (`file:` or `libsql://`). Compose passes this straight through, so setting a `libsql://…?authToken=…` here moves the live data to a hosted database and the `data` volume is then unused — see the backup note in §9.5. |
| `MIGRATIONS_DIR` | `<apps/server>/drizzle` | Where the migrator reads from; resolved by walking up to the server's `package.json`, so it works from both `src/` and `dist/` |
| `SEED_DIR` | `<apps/server>/seed` | Where `repos.json` / `videos.json` are read from on first start |
| `CORS_ORIGINS` | empty | Comma-separated origins when the web app is hosted separately |
| `ENRICH_ON_ADD` | `true` | Fetch GitHub metadata/README on add |
| `REQUIRE_GITHUB_MATCH` | `true` | Reject repos GitHub does not know |
| `REFRESH_INTERVAL_HOURS` | `24` | `0` disables the refresh job |
| `REFRESH_BATCH_SIZE` | `200` | Repos per refresh run |
| `SEED_ON_EMPTY` | `true` | Import the curated index on first start |
| `WEB_DIST_DIR` | set in Docker | Serve the built web app from the API server |
| `GITHUB_API_URL` | `https://api.github.com` | GitHub Enterprise or test doubles |
| `LOG_LEVEL` | `info` | pino level |

The process fails fast with a readable list of problems if the environment is invalid.

`.env` lives at the repo root and is read by the server (`config/env.ts`), by the Vite dev proxy (so it targets the right port) and by `scripts/import-repos.mjs` (so the token is never pasted on a command line). It is excluded by `.gitignore` and `.dockerignore`; treat any `authToken` inside `DATABASE_URL` as a live credential.

### 9.2 Security checklist

- Writes and MCP require the bearer token; comparison is constant-time (SHA-256 digests + `timingSafeEqual`).
- Use a long random `API_TOKEN`; rotate by changing `.env` and restarting.
- All input is validated with Zod at the edge (body, query, params, tool args).
- `secureHeaders` (nosniff, frame options, etc.), 1 MB body limit on API and MCP.
- CORS is off unless `CORS_ORIGINS` is set.
- The container runs as the unprivileged `node` user; data lives on a volume.
- Rate limiting is expected at the reverse proxy if the server is exposed publicly.
- Never commit `.env`; `.gitignore` and `.dockerignore` exclude it.

### 9.3 Deployment

```bash
cp .env.example .env        # set API_TOKEN (and GITHUB_TOKEN)
docker compose up -d --build
# → http://localhost:8787  (or http://localhost:$HOST_PORT if you set one)
```

The same command is how you deploy a change: it rebuilds the image and recreates the container, and pending migrations run on start. Check `docker compose ps` for `healthy` afterwards.

To expose it on the internet, put a TLS reverse proxy in front, e.g. Caddy:

```
repos.example.com {
  reverse_proxy repo-index:8787
}
```

Or use Cloudflare Tunnel / Tailscale Funnel to avoid opening ports.

### 9.4 Observability

- `GET /api/v1/health` for liveness; the Docker `HEALTHCHECK` uses it.
- JSON logs (pino) with `module` fields (`http`, `repo-service`, `stats-job`). Each request logs method, path, status and duration. Pipe to any log stack, or `docker compose logs -f`.

### 9.5 Backups and upgrades

```bash
# Online backup of the SQLite database (safe while running)
# Check what DATABASE_URL points at first: this only backs up a local file: database.
# If it is a libsql:// URL the real data lives on the server and this command silently
# copies a stale leftover file instead — back that up with `turso db shell <db> .dump > backup.sql`
# (or the provider's own snapshot feature).
docker compose exec repo-index node -e "const {createClient}=require('@libsql/client');createClient({url:'file:/app/data/repo-index.db'}).execute(\"VACUUM INTO '/app/data/backup.db'\").then(()=>console.log('ok'))"
docker compose cp repo-index:/app/data/backup.db ./backup-$(date +%F).db

# Upgrade
git pull && docker compose up -d --build   # migrations run on start
```

### 9.6 Scaling

SQLite in WAL mode comfortably handles a personal or team index (thousands of repos, many reads per second). The HTTP and MCP layers are stateless. To run several instances, point `DATABASE_URL` at a libSQL server (`libsql://…`) instead of a file. No code changes are needed.

---

## 10. Development

```bash
npm install
cp .env.example .env         # set API_TOKEN
npm run dev                  # server on :8787 (tsx watch) + web on :5173 (proxying /api and /mcp)
npm run check                # typecheck + tests for all workspaces
npm run build                # web → apps/web/dist, server → apps/server/dist
npm start                    # run the built server
```

### 10.1 Testing strategy

| Suite | Location | What it covers |
| --- | --- | --- |
| Shared unit tests | `packages/shared/test` | Slug parsing, classifiers (including the frontend/backend framework split and its rule ordering), README parsing, description builder |
| API integration | `apps/server/test/api.test.ts` | Real Hono app + real SQLite (temp file) + fake GitHub: filters, auth, create/duplicate/rename/update/delete, validation, the empty-GitHub-description fallback, and the rename-into-an-existing-name clash |
| MCP integration | `apps/server/test/mcp.test.ts` | Real MCP server over an in-memory transport: tool list, add/search/check/remove, error messages |

`test/helpers.ts` holds the shared fixtures: `setup({ seed, env })` builds a container on a temp-file database with the fake GitHub client, where `env` overrides any variable (e.g. `{ ENRICH_ON_ADD: "false" }` to insert rows without calling GitHub). In the fake client `missing/*` does not exist, `*/old` was renamed to `*/new`, and `blank/*` has no GitHub description. Always call `cleanup()`; it tolerates a failed temp-directory removal, because Windows keeps a handle on the SQLite file after close and the directory is in the OS temp dir anyway.

### 10.2 How to…

- **Add an API endpoint:** add a Zod schema in `shared/schemas` if it takes input → add a service method → add the route in `http/routes/*` → add a test in `test/api.test.ts` → document it in §6.
- **Add an MCP tool:** add a `registerTool` block in `mcp/tools.ts` that calls an existing service method; keep results compact (`brief`) → extend `test/mcp.test.ts` → document in §7.
- **Add a page:** create `pages/XPage.tsx` that composes components, register it in `router.tsx`, link it from `Navbar` or `Sidebar`.
- **Add a column:** edit `db/schema.ts` → `npm run db:generate` → update `Repo` in shared types and the repository mapping → update the UI.
- **Change the taxonomy:** edit `taxonomy/definitions.ts` and the `CategoryId` union (§5) → if any stored id changes, hand-write a data migration *and* remap `seed/repos.json` (§4.5) → `npm run check`. Ids are data: adding one is cheap, renaming one is a migration.

### 10.3 Conventions

- Files: `kebab-case.ts` on the server, `PascalCase.tsx` for React components, `useCamelCase.ts` for hooks.
- No `fetch` outside `lib/api-client.ts` on the web, and no SQL outside `repositories/` on the server.
- Ids (category, subcategory, focus, source) are stable kebab-case strings; labels can change freely.
- Commit generated migrations; never edit an applied migration.
