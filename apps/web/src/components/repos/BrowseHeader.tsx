import { useRepoFilters } from "../../hooks/useRepoFilters";
import { useRepos } from "../../hooks/useRepos";
import { useTaxonomy } from "../../hooks/useTaxonomy";
import { api } from "../../lib/api-client";
import { Icon } from "../shared/Icon";
import { PageHeader } from "../shared/PageHeader";

/** Title, result count, active-filter chips and CSV export for the browse page. */
export function BrowseHeader() {
  const { filters, query, update, toggle, clear, activeCount } = useRepoFilters();
  const { total, isPending } = useRepos(query);
  const { taxonomy, category, subLabel } = useTaxonomy();
  const cat = category(filters.category);

  const title = filters.subcategory ? subLabel(filters.category, filters.subcategory) : cat?.label ?? "All repos";
  const chips = [
    ...(filters.q ? [{ label: `“${filters.q}”`, remove: () => update({ q: "" }) }] : []),
    ...filters.tags.map((t) => ({ label: t, remove: () => toggle("tags", t) })),
    ...filters.focus.map((f) => ({ label: taxonomy.focusAreas.find((a) => a.id === f)?.label ?? f, remove: () => toggle("focus", f) })),
  ];

  return (
    <>
      <PageHeader
        eyebrow={filters.subcategory && cat ? cat.label : filters.category ? "Category" : undefined}
        title={title}
        description={
          <span className="font-mono text-sm tabular-nums">{isPending ? "Loading…" : `${total.toLocaleString("en")} repos`}</span>
        }
        actions={
          <a className="btn btn-ghost btn-sm gap-1.5 border-base-300" href={api.exportUrl({ ...query, limit: undefined })} download>
            <Icon name="download" /> CSV
          </a>
        }
      />
      {activeCount > 0 && (
        <div className="-mt-2 mb-6 flex flex-wrap items-center gap-2">
          {chips.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={c.remove}
              aria-label={`Remove filter ${c.label}`}
              className="inline-flex items-center gap-1.5 rounded-selector bg-neutral px-2.5 py-1 text-xs font-medium text-neutral-content transition-opacity hover:opacity-85"
            >
              {c.label} <span aria-hidden="true" className="opacity-60">✕</span>
            </button>
          ))}
          <button type="button" className="text-xs text-base-content/60 underline-offset-4 hover:text-base-content hover:underline" onClick={clear}>
            Clear all
          </button>
        </div>
      )}
    </>
  );
}
