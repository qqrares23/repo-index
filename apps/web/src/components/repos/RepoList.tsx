import type { RepoListQuery } from "@repo-index/shared";
import { useInfiniteScroll } from "../../hooks/useInfiniteScroll";
import { useRepos } from "../../hooks/useRepos";
import { EmptyState } from "../shared/EmptyState";
import { ErrorAlert } from "../shared/ErrorAlert";
import { LoadingBlock } from "../shared/LoadingBlock";
import { RepoCard } from "./RepoCard";

export function RepoList({ query, onClear }: { query: RepoListQuery; onClear: () => void }) {
  const { repos, isPending, isError, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useRepos(query);
  const sentinel = useInfiniteScroll(() => void fetchNextPage(), Boolean(hasNextPage) && !isFetchingNextPage);

  if (isPending) return <LoadingBlock />;
  if (isError) return <ErrorAlert error={error} onRetry={() => void refetch()} />;
  if (!repos.length)
    return (
      <EmptyState title="No repos match these filters">
        <button type="button" className="btn btn-sm mt-2" onClick={onClear}>Clear filters</button>
      </EmptyState>
    );

  return (
    <div className="space-y-4">
      {repos.map((repo) => (
        <RepoCard key={repo.id} repo={repo} />
      ))}
      <div ref={sentinel} className="flex justify-center py-4">
        {isFetchingNextPage && <span className="loading loading-dots" />}
      </div>
    </div>
  );
}
