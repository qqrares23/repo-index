import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { api } from "../lib/api-client";
import { queryKeys } from "../lib/query-keys";

/** Index-wide counts for the sidebar, tag cloud and header stats. */
export function useStats() {
  const query = useQuery({ queryKey: queryKeys.stats, queryFn: api.stats });
  const counts = useMemo(() => {
    const toMap = (list?: { id: string; count: number }[]) => new Map((list ?? []).map((e) => [e.id, e.count]));
    return {
      categories: toMap(query.data?.categories),
      subcategories: toMap(query.data?.subcategories),
      tags: toMap(query.data?.tags),
      focus: toMap(query.data?.focus),
    };
  }, [query.data]);
  return { ...query, counts };
}
