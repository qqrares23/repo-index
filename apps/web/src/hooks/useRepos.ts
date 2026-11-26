import { useInfiniteQuery } from "@tanstack/react-query";
import type { RepoListQuery } from "@repo-index/shared";
import { api } from "../lib/api-client";
import { queryKeys } from "../lib/query-keys";

const PAGE_SIZE = 30;

/** Paginated repo list ("load more" style). */
export function useRepos(query: RepoListQuery) {
  const result = useInfiniteQuery({
    queryKey: queryKeys.repoList(query),
    queryFn: ({ pageParam }) => api.listRepos({ ...query, limit: PAGE_SIZE, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.offset + last.items.length < last.total ? last.offset + last.items.length : undefined),
  });
  return {
    ...result,
    repos: result.data?.pages.flatMap((p) => p.items) ?? [],
    total: result.data?.pages[0]?.total ?? 0,
  };
}
