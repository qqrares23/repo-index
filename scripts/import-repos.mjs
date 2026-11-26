#!/usr/bin/env node
/**
 * Bulk-import repos into a running Repo Index through its MCP server.
 *
 *   node scripts/import-repos.mjs [data-file ...]    (default: every scripts/data/*.json)
 *
 * Reads API_TOKEN and PORT from the project's .env, so the token never has to be typed or pasted.
 * Data file shape: { "add": [ { repo, category?, subcategory?, summary?, tags?, ... } ], "move": [ { repo, category, subcategory } ] }
 * Safe to re-run: repos that already exist are skipped, not duplicated.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const envFile = resolve(root, ".env");
if (existsSync(envFile)) process.loadEnvFile(envFile);

const token = process.env.API_TOKEN;
const base = (process.env.REPO_INDEX_URL ?? `http://localhost:${process.env.HOST_PORT || process.env.PORT || 8790}`).replace(/\/$/, "");
const dataDir = resolve(root, "scripts/data");
const dataFiles = process.argv.length > 2
  ? process.argv.slice(2).map((f) => resolve(root, f))
  : readdirSync(dataDir).filter((f) => f.endsWith(".json") && !f.startsWith("import-result")).sort().map((f) => resolve(dataDir, f));
const BATCH = 25;

if (!token) {
  console.error("API_TOKEN is missing from .env");
  process.exit(1);
}

let nextId = 0;
async function callTool(name, args) {
  const res = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++nextId, method: "tools/call", params: { name, arguments: args } }),
  });
  if (res.status === 401) throw new Error("The server rejected the API token (401). Check API_TOKEN in .env and restart the app.");
  if (!res.ok) throw new Error(`MCP ${name} failed with HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const body = await res.json();
  if (body.error) throw new Error(`MCP ${name} error: ${body.error.message}`);
  const text = body.result?.content?.[0]?.text ?? "";
  if (body.result?.isError) return { error: text };
  return JSON.parse(text);
}

async function importFile(dataFile) {
  const { add = [], move = [] } = JSON.parse(readFileSync(dataFile, "utf8"));
  console.log(`\n${dataFile.split(/[\\/]/).pop()}: importing ${add.length} repos into ${base} via MCP (batches of ${BATCH})…`);
  const summary = { created: [], skipped: [], failed: [], moved: [], moveFailed: [] };

  for (let i = 0; i < add.length; i += BATCH) {
    const batch = add.slice(i, i + BATCH);
    const result = await callTool("add_repos", { repos: batch });
    if (result.error) {
      console.error(`  batch ${i / BATCH + 1}: ${result.error}`);
      summary.failed.push(...batch.map((r) => ({ repo: r.repo, error: result.error })));
      continue;
    }
    summary.created.push(...result.created.map((r) => r.repo));
    summary.skipped.push(...result.skipped);
    summary.failed.push(...result.failed);
    console.log(`  ${Math.min(i + BATCH, add.length)}/${add.length}: +${result.created.length} added, ${result.skipped.length} already there, ${result.failed.length} failed`);
    if (result.failed.some((f) => /rate limit/i.test(f.error))) {
      console.error("GitHub rate limit reached. Add GITHUB_TOKEN to .env (or wait an hour) and run this script again; finished repos are skipped.");
      summary.rateLimited = true;
      break;
    }
  }

  for (const m of move) {
    const result = await callTool("update_repo", m);
    if (result.error) summary.moveFailed.push({ repo: m.repo, error: result.error });
    else summary.moved.push(`${m.repo} → ${m.subcategory}`);
  }

  const reportFile = resolve(dirname(dataFile), `import-result-${dataFile.split(/[\\/]/).pop()}`);
  writeFileSync(reportFile, JSON.stringify(summary, null, 2));
  console.log(`\nDone: ${summary.created.length} added, ${summary.skipped.length} skipped (already indexed), ${summary.failed.length} failed, ${summary.moved.length} re-categorised.`);
  for (const f of summary.failed) console.log(`  failed: ${f.repo}: ${f.error}`);
  for (const f of summary.moveFailed) console.log(`  move failed: ${f.repo}: ${f.error}`);
  console.log(`Full report: ${reportFile}`);
  return summary;
}

async function main() {
  try {
    const health = await fetch(`${base}/api/v1/health`);
    if (!health.ok) throw new Error(`HTTP ${health.status}`);
  } catch (err) {
    console.error(`Repo Index is not reachable at ${base} (${err.message}). Start it first (docker compose up -d).`);
    process.exit(1);
  }
  for (const file of dataFiles) {
    const summary = await importFile(file);
    if (summary.rateLimited) break;
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
