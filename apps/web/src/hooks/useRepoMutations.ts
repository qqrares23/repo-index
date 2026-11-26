import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Repo } from "@repo-index/shared";
import type { RepoCreateInput, RepoUpdateInput } from "@repo-index/shared/schemas";
import { api } from "../lib/api-client";
import { queryKeys } from "../lib/query-keys";

/** Create, update, delete and refresh, each invalidating lists and stats on success. */
export function useRepoMutations() {
  const qc = useQueryClient();
  const invalidate = (repo?: Repo) => {
    void qc.invalidateQueries({ queryKey: queryKeys.repos });
    void qc.invalidateQueries({ queryKey: queryKeys.stats });
    if (repo) qc.setQueryData(queryKeys.repo(repo.fullName), repo);
  };

  return {
    create: useMutation({ mutationFn: (input: RepoCreateInput) => api.createRepo(input), onSuccess: invalidate }),
    update: useMutation({
      mutationFn: ({ fullName, patch }: { fullName: string; patch: RepoUpdateInput }) => api.updateRepo(fullName, patch),
      onSuccess: invalidate,
    }),
    remove: useMutation({ mutationFn: (fullName: string) => api.deleteRepo(fullName), onSuccess: () => invalidate() }),
    refresh: useMutation({ mutationFn: (fullName: string) => api.refreshRepo(fullName), onSuccess: invalidate }),
  };
}
