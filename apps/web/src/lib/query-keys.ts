import type { RepoListQuery } from "@repo-index/shared";

/** Centralised React Query keys so invalidation stays consistent. */
export const queryKeys = {
  taxonomy: ["taxonomy"] as const,
  stats: ["stats"] as const,
  repos: ["repos"] as const,
  repoList: (query: RepoListQuery) => ["repos", "list", query] as const,
  repo: (fullName: string) => ["repos", "detail", fullName.toLowerCase()] as const,
};
