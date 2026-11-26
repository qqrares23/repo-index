import type { CategoryId, FocusId, RepoSort, RepoSource } from "@repo-index/shared";

/** Browse filters, mirrored in the URL query string. */
export interface RepoFilters {
  q: string;
  category?: CategoryId;
  subcategory?: string;
  tags: string[];
  focus: FocusId[];
  source?: RepoSource;
  active: boolean;
  createdThisYear: boolean;
  sort: RepoSort;
}

export type RepoFilterPatch = Partial<RepoFilters>;
