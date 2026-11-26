import { rateLimited, upstream } from "../lib/errors";

export interface GitHubRepoMeta {
  fullName: string;
  description: string | null;
  stars: number;
  pushedAt: string | null;
  createdAt: string | null;
  archived: boolean;
  language: string | null;
  topics: string[];
}

export interface GitHubClientOptions {
  baseUrl: string;
  token?: string;
  timeoutMs?: number;
}

/** What the service layer needs from GitHub; lets tests swap in a fake. */
export interface GitHubApi {
  readonly hasToken: boolean;
  getRepo(slug: string): Promise<GitHubRepoMeta | null>;
  getReadme(slug: string): Promise<string | null>;
}

/** Minimal GitHub REST client: repository metadata and README only. */
export class GitHubClient implements GitHubApi {
  constructor(private readonly opts: GitHubClientOptions) {}

  get hasToken() {
    return Boolean(this.opts.token);
  }

  private async request(path: string, accept = "application/vnd.github+json"): Promise<Response | null> {
    const headers: Record<string, string> = {
      Accept: accept,
      "User-Agent": "repo-index",
      "X-GitHub-Api-Version": "2022-11-28",
    };
    if (this.opts.token) headers.Authorization = `Bearer ${this.opts.token}`;
    let res: Response;
    try {
      res = await fetch(`${this.opts.baseUrl.replace(/\/$/, "")}${path}`, {
        headers,
        signal: AbortSignal.timeout(this.opts.timeoutMs ?? 10_000),
      });
    } catch (err) {
      throw upstream(`GitHub request failed: ${(err as Error).message}`);
    }
    if (res.status === 404) return null;
    if (res.status === 403 || res.status === 429) {
      const reset = res.headers.get("x-ratelimit-reset");
      const when = reset ? new Date(Number(reset) * 1000).toISOString() : "later";
      throw rateLimited(`GitHub rate limit reached; try again after ${when}. Set GITHUB_TOKEN for a higher limit.`);
    }
    if (!res.ok) throw upstream(`GitHub responded with ${res.status}`);
    return res;
  }

  async getRepo(slug: string): Promise<GitHubRepoMeta | null> {
    const res = await this.request(`/repos/${slug}`);
    if (!res) return null;
    const j = (await res.json()) as Record<string, unknown>;
    return {
      fullName: String(j.full_name),
      description: (j.description as string | null) ?? null,
      stars: Number(j.stargazers_count ?? 0),
      pushedAt: typeof j.pushed_at === "string" ? j.pushed_at.slice(0, 10) : null,
      createdAt: typeof j.created_at === "string" ? j.created_at.slice(0, 10) : null,
      archived: Boolean(j.archived),
      language: (j.language as string | null) ?? null,
      topics: Array.isArray(j.topics) ? (j.topics as string[]) : [],
    };
  }

  async getReadme(slug: string): Promise<string | null> {
    const res = await this.request(`/repos/${slug}/readme`, "application/vnd.github.raw");
    return res ? res.text() : null;
  }
}
