export type CategoryId =
  | "ai-coding-agents"
  | "agent-skills"
  | "token-savers"
  | "agent-infrastructure"
  | "evals-observability"
  | "local-ai"
  | "ai-media"
  | "design-ui"
  | "self-hosted-apps"
  | "developer-tools"
  | "frameworks-frontend"
  | "frameworks-backend"
  | "security"
  | "desktop-mobile-utilities"
  | "finance"
  | "learning"
  | "hardware"
  | "game-dev"
  | "networking"
  | "machine-learning";

export type FocusId = "games" | "web" | "skills" | "mcp" | "apps" | "security" | "networking" | "ml";

export interface SubcategoryDefinition {
  id: string;
  label: string;
}

export interface SubcategoryRule {
  subcategory: string;
  /** Case-insensitive regular expression source. "." is a catch-all. */
  match: string;
}

export interface CategoryDefinition {
  id: CategoryId;
  label: string;
  subcategories: readonly SubcategoryDefinition[];
  rules: readonly SubcategoryRule[];
}

export interface TagRule {
  tag: string;
  match: string;
  /** Topic tags only look at the repo name and summary, never the README. */
  topic: boolean;
}

export interface FocusArea {
  id: FocusId;
  label: string;
}

/** Public taxonomy shape returned by the API (rules stripped). */
export interface Taxonomy {
  categories: { id: CategoryId; label: string; subcategories: SubcategoryDefinition[] }[];
  tags: string[];
  focusAreas: FocusArea[];
}
