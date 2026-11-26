import type { Env } from "./config/env";
import { openDatabase } from "./db/client";
import { seedIfEmpty } from "./db/seed";
import type { Logger } from "./lib/logger";
import { RepoRepository } from "./repositories/repo.repository";
import { VideoRepository } from "./repositories/video.repository";
import { GitHubClient, type GitHubApi } from "./services/github.client";
import { RepoService } from "./services/repo.service";

/** Composition root: wires infrastructure, repositories and services together. */
export async function createContainer(env: Env, log: Logger, overrides: { github?: GitHubApi } = {}) {
  const database = await openDatabase(env.DATABASE_URL, env.MIGRATIONS_DIR);
  const repos = new RepoRepository(database.db);
  const videos = new VideoRepository(database.db);
  if (env.SEED_ON_EMPTY) await seedIfEmpty(env.SEED_DIR, repos, videos, log);

  const github = overrides.github ?? new GitHubClient({ baseUrl: env.GITHUB_API_URL, token: env.GITHUB_TOKEN });
  const repoService = new RepoService(
    repos,
    videos,
    github,
    { enrichOnAdd: env.ENRICH_ON_ADD, requireGithubMatch: env.REQUIRE_GITHUB_MATCH },
    log.child({ module: "repo-service" }),
  );

  return { env, log, repoService, github, close: () => database.close() };
}

export type Container = Awaited<ReturnType<typeof createContainer>>;
