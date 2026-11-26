import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api-client";
import { queryKeys } from "../lib/query-keys";

export function useRepo(fullName: string) {
  return useQuery({ queryKey: queryKeys.repo(fullName), queryFn: () => api.getRepo(fullName), enabled: Boolean(fullName) });
}
