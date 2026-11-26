import type { RepoSort, RepoSource } from "@repo-index/shared";
import { useRepoFilters } from "../../hooks/useRepoFilters";
import { useStats } from "../../hooks/useStats";
import { useTaxonomy } from "../../hooks/useTaxonomy";

const SORTS: { id: RepoSort; label: string }[] = [
  { id: "category", label: "By category" },
  { id: "stars", label: "Most stars" },
  { id: "updated", label: "Recently updated" },
  { id: "added", label: "Recently added" },
  { id: "name", label: "Name A–Z" },
];
const SOURCES: { id: RepoSource; label: string }[] = [
  { id: "tiktok-collection", label: "My TikTok collection" },
  { id: "tiktok-search", label: "TikTok search" },
  { id: "github-search", label: "GitHub search" },
  { id: "web", label: "Web articles" },
  { id: "pick", label: "Essential picks" },
  { id: "mcp", label: "Added by AI (MCP)" },
  { id: "api", label: "Added via API" },
  { id: "ui", label: "Added here" },
];

export function RepoFilters() {
  const { filters, update, toggle } = useRepoFilters();
  const { taxonomy } = useTaxonomy();
  const { counts } = useStats();

  return (
    <div className="mb-6 space-y-4">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Focus areas">
        {taxonomy.focusAreas.map((f) => {
          const on = filters.focus.includes(f.id);
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => toggle("focus", f.id)}
              aria-pressed={on}
              className={`inline-flex h-8 items-center gap-2 rounded-full border px-3.5 text-sm transition-colors ${
                on ? "border-primary bg-primary text-primary-content" : "border-base-300 bg-base-100 text-base-content/80 hover:border-base-content/30 hover:text-base-content"
              }`}
            >
              {f.label} <span className={`font-mono text-xs tabular-nums ${on ? "opacity-80" : "opacity-45"}`}>{counts.focus.get(f.id) ?? 0}</span>
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-y border-base-300 py-2.5 text-sm">
        <select className="select select-sm select-ghost w-auto font-medium" value={filters.sort} onChange={(e) => update({ sort: e.target.value as RepoSort })} aria-label="Sort">
          {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
        <select className="select select-sm select-ghost w-auto font-medium" value={filters.source ?? ""} onChange={(e) => update({ source: (e.target.value || undefined) as RepoSource | undefined })} aria-label="Found via">
          <option value="">Found anywhere</option>
          {SOURCES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
        <span className="hidden h-4 w-px bg-base-300 sm:block" aria-hidden="true" />
        <label className="flex cursor-pointer items-center gap-2 text-base-content/75">
          <input type="checkbox" className="toggle toggle-xs toggle-primary" checked={filters.active} onChange={(e) => update({ active: e.target.checked })} />
          Updated in 30 days
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-base-content/75">
          <input type="checkbox" className="toggle toggle-xs toggle-primary" checked={filters.createdThisYear} onChange={(e) => update({ createdThisYear: e.target.checked })} />
          Started this year
        </label>
      </div>
    </div>
  );
}
