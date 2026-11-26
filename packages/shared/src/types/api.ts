import type { CategoryId, FocusId } from "./taxonomy";
import type { Repo, RepoSource } from "./repo";

export type RepoSort = "stars" | "updated" | "added" | "name" | "category";

export interface RepoListQuery {
  q?: string;
  category?: CategoryId;
  subcategory?: string;
  /** All listed tags must be present. */
  tags?: string[];
  /** All listed focus areas must be present. */
  focus?: FocusId[];
  source?: RepoSource;
  /** Pushed in the last 30 days. */
  active?: boolean;
  /** Created on GitHub this calendar year. */
  createdThisYear?: boolean;
  sort?: RepoSort;
  limit?: number;
  offset?: number;
}

export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface CountEntry {
  id: string;
  count: number;
}

export interface IndexStats {
  repos: number;
  videos: number;
  totalStars: number;
  createdThisYear: number;
  categories: CountEntry[];
  /** Keyed by "category/subcategory". */
  subcategories: CountEntry[];
  tags: CountEntry[];
  focus: CountEntry[];
  lastStatsCheck: string | null;
}

export interface BulkResult {
  created: Repo[];
  skipped: { repo: string; reason: string }[];
  failed: { repo: string; error: string }[];
}

export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
}
