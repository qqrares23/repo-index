import type { CategoryId, FocusId } from "./taxonomy";

/** Where a repo entry came from. */
export type RepoSource =
  | "tiktok-collection"
  | "tiktok-search"
  | "github-search"
  | "web"
  | "pick"
  | "api"
  | "mcp"
  | "ui";

export interface Repo {
  id: number;
  /** Canonical "owner/name" as GitHub reports it today. */
  fullName: string;
  /** Old "owner/name" if the repo was renamed after we saved it. */
  previousName: string | null;
  url: string;
  category: CategoryId;
  subcategory: string;
  /** One-line summary. */
  summary: string;
  /** Two to four sentences explaining what the project does. */
  description: string;
  highlights: string[];
  tags: string[];
  focus: FocusId[];
  stars: number | null;
  /** ISO date of the last push on GitHub. */
  pushedAt: string | null;
  /** ISO date the GitHub repo was created. */
  githubCreatedAt: string | null;
  source: RepoSource;
  sourceDetail: string | null;
  /** Numbers of the saved TikTok videos that mention this repo. */
  videos: number[];
  /** True when the repo was read off a screen without a link. */
  likely: boolean;
  notes: string | null;
  addedAt: string;
  updatedAt: string;
  statsCheckedAt: string | null;
}

export interface Video {
  number: number;
  author: string;
  kind: "video" | "photo";
  url: string;
}
