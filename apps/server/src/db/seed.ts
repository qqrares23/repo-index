import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Repo, Video } from "@repo-index/shared";
import type { Logger } from "../lib/logger";
import type { RepoRepository } from "../repositories/repo.repository";
import type { VideoRepository } from "../repositories/video.repository";

type SeedRepo = Omit<Repo, "id" | "url">;

/** Loads the curated index on first boot when the database is empty. */
export async function seedIfEmpty(seedDir: string, repos: RepoRepository, videos: VideoRepository, log: Logger) {
  if ((await repos.count()) > 0) return;
  const repoFile = join(seedDir, "repos.json");
  if (!existsSync(repoFile)) {
    log.warn({ seedDir }, "no seed file found; starting with an empty index");
    return;
  }
  const seedRepos = JSON.parse(readFileSync(repoFile, "utf8")) as SeedRepo[];
  await repos.insertMany(seedRepos);
  const videoFile = join(seedDir, "videos.json");
  if (existsSync(videoFile)) await videos.insertMany(JSON.parse(readFileSync(videoFile, "utf8")) as Video[]);
  log.info({ repos: seedRepos.length }, "seeded database");
}
