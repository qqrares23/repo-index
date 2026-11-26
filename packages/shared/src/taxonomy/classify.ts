import { CATEGORIES, FOCUS_AREAS, TAG_RULES } from "./definitions";
import type { CategoryDefinition, CategoryId, FocusId, Taxonomy } from "../types/taxonomy";

const regexCache = new Map<string, RegExp>();
const rx = (source: string) => {
  let re = regexCache.get(source);
  if (!re) {
    re = new RegExp(source, "i");
    regexCache.set(source, re);
  }
  return re;
};

const byId = new Map<CategoryId, CategoryDefinition>(CATEGORIES.map((c) => [c.id, c]));

export function getCategory(id: CategoryId): CategoryDefinition {
  const category = byId.get(id);
  if (!category) throw new Error(`Unknown category: ${id}`);
  return category;
}

export const isCategoryId = (id: string): id is CategoryId => byId.has(id as CategoryId);

export const isSubcategoryOf = (category: CategoryId, subcategory: string) =>
  getCategory(category).subcategories.some((s) => s.id === subcategory);

export const categoryLabel = (id: CategoryId) => getCategory(id).label;

export const subcategoryLabel = (category: CategoryId, sub: string) =>
  getCategory(category).subcategories.find((s) => s.id === sub)?.label ?? sub;

export const ALL_TAGS: readonly string[] = TAG_RULES.map((t) => t.tag);

export function getTaxonomy(): Taxonomy {
  return {
    categories: CATEGORIES.map(({ id, label, subcategories }) => ({ id, label, subcategories: [...subcategories] })),
    tags: [...ALL_TAGS],
    focusAreas: [...FOCUS_AREAS],
  };
}

/** Picks the subcategory for a repo within a known category. */
export function classifySubcategory(category: CategoryId, fullName: string, summary: string): string {
  const def = getCategory(category);
  const text = `${fullName} ${summary}`.toLowerCase();
  const rule = def.rules.find((r) => rx(r.match).test(text));
  return rule?.subcategory ?? def.rules[def.rules.length - 1]!.subcategory;
}

/** Ordered hints used only when a caller does not say which category a repo belongs to. */
const CATEGORY_HINTS: readonly [CategoryId, string][] = [
  ["game-dev", "roblox|godot|unity|unreal|game engine|gamedev|game dev|\\bgames?\\b|sprite|luau"],
  ["agent-skills", "\\bskills?\\b|claude code plugin|slash commands?|cursor ?rules|agents\\.md|subagents?"],
  ["agent-infrastructure", "\\bmcp\\b|model context protocol|\\brag\\b|vector (db|database)|agent (framework|memory|sdk)|browser agent|scrap(e|er|ing)"],
  ["evals-observability", "\\bevals?\\b|observability|tracing|llm monitoring|code review"],
  ["token-savers", "\\btokens?\\b|context window|repo to prompt|codebase map"],
  ["ai-coding-agents", "coding agent|pair program|claude code|codex|agent harness|ai agent"],
  ["local-ai", "inference|run (llms?|models) locally|gguf|ollama|local llm|llm server"],
  ["ai-media", "text-to-speech|\\btts\\b|voice|music generation|video generation|image generation|diffusion|upscal"],
  ["security", "security|pentest|osint|vulnerab|exploit|malware|red.team|\\bctf\\b|reverse engineer|password manager|privacy"],
  ["networking", "\\bvpn\\b|wireguard|reverse proxy|tunnel|\\bdns\\b|network (monitor|scanner)|home ?lab|traceroute|router|\\bssh\\b"],
  ["machine-learning", "machine learning|deep learning|pytorch|computer vision|data science|mlops|notebook|dataset|\\bocr\\b"],
  ["finance", "trading|stocks?|finance|budget|portfolio|backtest"],
  ["hardware", "esp32|arduino|firmware|raspberry pi|3d print|keyboard|\\bsdr\\b|robot|\\biot\\b"],
  ["frameworks-frontend", "tanstack|next\\.?js|nuxt|svelte|angular|htmx|astro|remix|solid\\.?js|react (hooks?|librar|state|router|component)|vue (librar|component)|(ui|frontend|front-end|javascript|reactive|component) framework|meta-framework|framework for (building )?(user interfaces|web apps|websites)|library for (building )?(web and native )?user interfaces|web components|\\bsignals\\b|html over the wire|react native|\\bexpo\\b|flutter|electron|tauri|cross-platform (mobile|desktop|native|apps?)|state management|form (library|validation|state)|data fetching"],
  ["frameworks-backend", "laravel|symfony|django|flask|fastapi|\\brails\\b|spring boot|nestjs|fastify|\\bhono\\b|express\\b|web framework|backend framework|http (server|framework)|api framework|rest(ful)? api|mvc framework|server framework|micro ?framework|full-stack framework|graphql server|\\basgi\\b|\\bwsgi\\b|\\bframework\\b"],
  ["design-ui", "ui components?|design system|tailwind|icons?|animation|diagram|figma|charts?"],
  ["learning", "awesome|curated list|course|tutorial|roadmap|interview|\\bbook\\b|learn"],
  ["self-hosted-apps", "self-host|alternative to|open-source alternative|crm|wiki|media server"],
  ["desktop-mobile-utilities", "desktop app|\\bwindows\\b|macos|android|ios app|screen record|clipboard|launcher"],
];

export function guessCategory(fullName: string, summary: string): CategoryId {
  const text = `${fullName} ${summary}`.toLowerCase();
  return CATEGORY_HINTS.find(([, pattern]) => rx(pattern).test(text))?.[0] ?? "developer-tools";
}

const SECURITY_LIKE: ReadonlySet<CategoryId> = new Set([
  "security", "learning", "agent-skills", "evals-observability", "networking", "agent-infrastructure",
]);
const TEAM_TAGS = new Set(["Blue team", "Red team", "OSINT"]);
const AUTO_TAG: Partial<Record<CategoryId, string>> = {
  security: "Cybersecurity",
  "agent-skills": "Agent skills",
  "game-dev": "Game dev",
  "machine-learning": "Machine learning",
  networking: "Networking",
};

/** Derives tags from the repo name, summary and README intro. */
export function tagsFor(category: CategoryId, fullName: string, summary: string, intro = ""): string[] {
  const full = `${fullName} ${summary} ${intro.slice(0, 400)}`.toLowerCase();
  const topic = `${fullName.split("/").pop()!.replace(/-/g, " ")} ${summary}`.toLowerCase();
  const tags: string[] = [];
  for (const rule of TAG_RULES) {
    if (TEAM_TAGS.has(rule.tag) && !SECURITY_LIKE.has(category)) continue;
    if (rx(rule.match).test(rule.topic ? topic : full)) tags.push(rule.tag);
  }
  const auto = AUTO_TAG[category];
  if (auto && !tags.includes(auto)) tags.push(auto);
  return tags;
}

/** Cross-cutting focus areas shown as filter chips. */
export function focusFor(category: CategoryId, fullName: string, summary: string, tags: readonly string[]): FocusId[] {
  const t = `${fullName} ${summary}`.toLowerCase();
  const out: FocusId[] = [];
  const has = (re: RegExp) => re.test(t);
  if (category === "game-dev" || (tags.includes("Game dev") && has(/game|roblox|godot|unity|unreal|sprite|luau/))) out.push("games");
  if (category === "design-ui" || category === "developer-tools" || category === "frameworks-frontend" || category === "frameworks-backend" ||
      has(/\b(web|react|next\.?js|tailwind|css|frontend|front-end|ui components?|mobile app|ios|android|expo|api|saas|svelte|auth|database|orm|website|landing|three\.js|app store|typescript|javascript)\b/)) out.push("web");
  if (category === "agent-skills" || has(/\b(skills?|plugins?|claude code|subagents?|slash commands?)\b/)) out.push("skills");
  if (/\bmcp\b/.test(t) || fullName.toLowerCase().includes("mcp")) out.push("mcp");
  if (category === "self-hosted-apps" || category === "desktop-mobile-utilities" ||
      has(/(open-source|open source|self-hosted|self-hostable).{0,40}(alternative|app|platform|client|tracker|editor)/)) out.push("apps");
  if (category === "security" || has(/(security|pentest|penetration|osint|vulnerab|hacking|red.team|secrets? scan|malware|exploit|threat|firewall)/)) out.push("security");
  if (category === "networking" || has(/\b(network|vpn|wireguard|dns|proxy|tunnel|traceroute|packet|lan|tailscale|reverse proxy)\b/)) out.push("networking");
  if (category === "machine-learning" || category === "local-ai" ||
      has(/(machine learning|\bml\b|deep learning|neural|fine-tun|training|pytorch|computer vision|data science|reinforcement)/)) out.push("ml");
  return out;
}
