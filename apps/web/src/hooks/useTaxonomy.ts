import { useQuery } from "@tanstack/react-query";
import { getTaxonomy, type CategoryId } from "@repo-index/shared";
import { useCallback } from "react";
import { api } from "../lib/api-client";
import { queryKeys } from "../lib/query-keys";

/** Taxonomy from the API, with the bundled copy as instant placeholder data. */
export function useTaxonomy() {
  const { data = getTaxonomy() } = useQuery({
    queryKey: queryKeys.taxonomy,
    queryFn: api.taxonomy,
    placeholderData: getTaxonomy,
    staleTime: Infinity,
  });
  const category = useCallback((id?: CategoryId) => data.categories.find((c) => c.id === id), [data]);
  const subLabel = useCallback(
    (cat?: CategoryId, sub?: string) => category(cat)?.subcategories.find((s) => s.id === sub)?.label ?? sub ?? "",
    [category],
  );
  return { taxonomy: data, category, subLabel };
}
