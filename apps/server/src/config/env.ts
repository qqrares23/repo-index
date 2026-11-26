import { existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { REPO_ROOT, SERVER_ROOT } from "../lib/paths";

const envFile = join(REPO_ROOT, ".env");
if (existsSync(envFile)) process.loadEnvFile(envFile);

const bool = (fallback: boolean) =>
  z.preprocess((v) => (v === undefined || v === "" ? fallback : ["true", "1", "yes"].includes(String(v).toLowerCase())), z.boolean());

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.coerce.number().int().positive().default(8787),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),

  DATABASE_URL: z.string().default(`file:${join(REPO_ROOT, "data", "repo-index.db")}`),
  MIGRATIONS_DIR: z.string().default(join(SERVER_ROOT, "drizzle")),
  SEED_ON_EMPTY: bool(true),
  SEED_DIR: z.string().default(join(SERVER_ROOT, "seed")),

  API_TOKEN: z.string().min(16, "API_TOKEN must be at least 16 characters"),
  PUBLIC_READ: bool(true),
  CORS_ORIGINS: z
    .string()
    .default("")
    .transform((v) => v.split(",").map((s) => s.trim()).filter(Boolean)),

  GITHUB_TOKEN: z.string().optional(),
  GITHUB_API_URL: z.url().default("https://api.github.com"),
  ENRICH_ON_ADD: bool(true),
  REQUIRE_GITHUB_MATCH: bool(true),
  REFRESH_INTERVAL_HOURS: z.coerce.number().min(0).default(24),
  REFRESH_BATCH_SIZE: z.coerce.number().int().min(1).max(5000).default(200),

  WEB_DIST_DIR: z.string().optional(),
});

export type Env = z.infer<typeof schema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return parsed.data;
}
