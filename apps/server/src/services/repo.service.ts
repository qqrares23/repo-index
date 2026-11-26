import { ALL_TAGS, buildDescription, classifySubcategory, focusFor, getCategory, getTaxonomy, guessCategory, isSubcategoryOf, parseReadme, tagsFor, type BulkResult, type CategoryId, type IndexStats, type Page, type Repo, type RepoSource, type Taxonomy } from "@repo-index/shared";
import { type RepoCreateInput, type RepoListQueryInput, type RepoUpdateInput } from "@repo-index/shared/schemas";
import { conflict, invalid, notFound } from "../lib/errors";
import type { Logger } from "../lib/logger";
import type { RepoRepository } from "../repositories/repo.repository";
import type { VideoRepository } from "../repositories/video.repository";
import type { GitHubApi, GitHubRepoMeta } from "./github.client";

export interface RepoServiceOptions {
  enrichOnAdd: boolean;
  requireGithubMatch: boolean;
}

const now = () => new Date().toISOString();
const unique = <T>(xs: T[]) => [...new Set(xs)];

/** Business rules for the index: validation, enrichment, classification. */
export class RepoService {
  constructor(
    private readonly repos: RepoRepository,
    private readonly videos: VideoRepository,
    private readonly github: GitHubApi,
    private readonly opts: RepoServiceOptions,
    private readonly log: Logger,
  ) {}

  taxonomy(): Taxonomy {
    return getTaxonomy();
  }

  async list(query: RepoListQueryInput): Promise<Page<Repo>> {
    const { items, total } = await this.repos.list(query);
    return { items, total, limit: query.limit, offset: query.offset };
  }

  async get(slug: string): Promise<Repo> {
    const repo = await this.repos.findBySlug(slug);
    if (!repo) throw notFound(`Repo ${slug}`);
    return repo;
  }

  /** Tells which of the given repos are already in the index. */
  async check(slugs: string[]): Promise<{ repo: string; exists: boolean; fullName: string | null }[]> {
    const found = await this.repos.findManyBySlugs(slugs);
    const lookup = new Map<string, Repo>();
    for (const r of found) {
      lookup.set(r.fullName.toLowerCase(), r);
      if (r.previousName) lookup.set(r.previousName.toLowerCase(), r);
    }
    return slugs.map((s) => {
      const hit = lookup.get(s.toLowerCase());
      return { repo: s, exists: Boolean(hit), fullName: hit?.fullName ?? null };
    });
  }

  async stats(): Promise<IndexStats> {
    const [counts, videos] = await Promise.all([this.repos.counts(), this.videos.count()]);
    return { ...counts, videos };
  }

  listVideos() {
    return this.videos.list();
  }

  private validateTags(tags: string[] | undefined): string[] {
    const unknown = (tags ?? []).filter((t) => !ALL_TAGS.includes(t));
    if (unknown.length) throw invalid(`Unknown tags: ${unknown.join(", ")}`, { allowed: ALL_TAGS });
    return tags ?? [];
  }

  private validateSubcategory(category: CategoryId, subcategory: string) {
    if (!isSubcategoryOf(category, subcategory)) {
      throw invalid(`"${subcategory}" is not a subcategory of ${category}`, {
        allowed: getCategory(category).subcategories.map((s) => s.id),
      });
    }
  }

  async create(input: RepoCreateInput, origin: RepoSource): Promise<Repo> {
    const existing = await this.repos.findBySlug(input.repo);
    if (existing) throw conflict(`${existing.fullName} is already in the index`, { repo: existing.fullName });

    let meta: GitHubRepoMeta | null = null;
    let readme = { intro: "", highlights: [] as string[] };
    if (this.opts.enrichOnAdd) {
      meta = await this.github.getRepo(input.repo);
      if (!meta && this.opts.requireGithubMatch) throw invalid(`${input.repo} was not found on GitHub`);
      if (meta && meta.fullName.toLowerCase() !== input.repo.toLowerCase()) {
        const renamed = await this.repos.findBySlug(meta.fullName);
        if (renamed) throw conflict(`${renamed.fullName} is already in the index`, { repo: renamed.fullName });
      }
      if (meta) {
        const md = await this.github.getReadme(meta.fullName).catch((err: Error) => {
          this.log.warn({ err: err.message, repo: meta?.fullName }, "README fetch failed");
          return null;
        });
        if (md) readme = parseReadme(md);
      }
    }

    const fullName = meta?.fullName ?? input.repo;
    // `||`, not `??`: GitHub returns "" for a repo with no description, and an empty summary
    // would produce an empty description too.
    const summary = input.summary || meta?.description?.trim() || fullName.split("/")[1]!;
    const category = input.category ?? guessCategory(fullName, summary);
    if (input.subcategory) this.validateSubcategory(category, input.subcategory);
    const subcategory = input.subcategory ?? classifySubcategory(category, fullName, summary);
    const tags = unique([...this.validateTags(input.tags), ...tagsFor(category, fullName, summary, readme.intro)]);
    const ts = now();

    const repo = await this.repos.insert({
      fullName,
      previousName: meta && fullName.toLowerCase() !== input.repo.toLowerCase() ? input.repo : null,
      category,
      subcategory,
      summary,
      description: input.description ?? buildDescription({ summary, intro: readme.intro, highlights: readme.highlights, tags }),
      highlights: readme.highlights.slice(0, 4),
      tags,
      focus: focusFor(category, fullName, summary, tags),
      videos: input.videos ?? [],
      stars: meta?.stars ?? null,
      pushedAt: meta?.pushedAt ?? null,
      githubCreatedAt: meta?.createdAt ?? null,
      source: input.source ?? origin,
      sourceDetail: input.sourceDetail ?? null,
      likely: false,
      notes: input.notes ?? null,
      addedAt: ts,
      updatedAt: ts,
      statsCheckedAt: meta ? ts : null,
    });
    this.log.info({ repo: repo.fullName, category, subcategory, origin }, "repo added");
    return repo;
  }

  async createMany(inputs: RepoCreateInput[], origin: RepoSource): Promise<BulkResult> {
    const result: BulkResult = { created: [], skipped: [], failed: [] };
    for (const input of inputs) {
      try {
        result.created.push(await this.create(input, origin));
      } catch (err) {
        const e = err as { code?: string; message: string };
        if (e.code === "conflict") result.skipped.push({ repo: input.repo, reason: e.message });
        else result.failed.push({ repo: input.repo, error: e.message });
      }
    }
    return result;
  }

  async update(slug: string, patch: RepoUpdateInput): Promise<Repo> {
    const repo = await this.get(slug);
    const category = patch.category ?? repo.category;
    const summary = patch.summary ?? repo.summary;
    let subcategory = patch.subcategory ?? repo.subcategory;
    if (patch.category && !patch.subcategory && !isSubcategoryOf(category, subcategory)) {
      subcategory = classifySubcategory(category, repo.fullName, summary);
    }
    this.validateSubcategory(category, subcategory);
    const tags = patch.tags ? this.validateTags(patch.tags) : repo.tags;
    return this.repos.update(repo.id, {
      ...patch,
      category,
      subcategory,
      summary,
      tags,
      focus: focusFor(category, repo.fullName, summary, tags),
      updatedAt: now(),
    });
  }

  async remove(slug: string): Promise<void> {
    const repo = await this.get(slug);
    await this.repos.delete(repo.id);
    this.log.info({ repo: repo.fullName }, "repo removed");
  }

  /** Pulls fresh stars and dates from GitHub; follows renames. */
  async refreshStats(slug: string): Promise<Repo> {
    const repo = await this.get(slug);
    const meta = await this.github.getRepo(repo.fullName);
    if (!meta) return this.repos.update(repo.id, { statsCheckedAt: now() });

    let rename: { fullName: string; previousName: string } | undefined;
    if (meta.fullName.toLowerCase() !== repo.fullName.toLowerCase()) {
      // Renaming into a name that is already indexed would break the full_name_key unique index,
      // so keep the old name and still record the fresh stats.
      const clash = await this.repos.findBySlug(meta.fullName);
      if (clash && clash.id !== repo.id) {
        this.log.warn(
          { repo: repo.fullName, renamedTo: meta.fullName, indexedAs: clash.fullName },
          "GitHub rename not applied: that name is already in the index",
        );
      } else {
        rename = { fullName: meta.fullName, previousName: repo.fullName };
      }
    }

    return this.repos.update(repo.id, {
      stars: meta.stars,
      pushedAt: meta.pushedAt,
      githubCreatedAt: meta.createdAt ?? repo.githubCreatedAt,
      statsCheckedAt: now(),
      ...rename,
    });
  }

  /** Refreshes the repos checked longest ago. Stops early on rate limits. */
  async refreshStale(batchSize: number): Promise<{ refreshed: number; failed: number }> {
    let refreshed = 0;
    let failed = 0;
    for (const repo of await this.repos.stalest(batchSize)) {
      try {
        await this.refreshStats(repo.fullName);
        refreshed++;
      } catch (err) {
        failed++;
        if ((err as { code?: string }).code === "rate_limited") {
          this.log.warn({ refreshed }, "stats refresh paused: GitHub rate limit");
          break;
        }
      }
    }
    return { refreshed, failed };
  }
}
