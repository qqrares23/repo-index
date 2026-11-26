import { Link, useLocation } from "react-router";
import type { CategoryId } from "@repo-index/shared";
import { useRepoFilters } from "../../hooks/useRepoFilters";
import { useStats } from "../../hooks/useStats";
import { useTaxonomy } from "../../hooks/useTaxonomy";
import { Brand } from "./Brand";

const Count = ({ n }: { n?: number }) => (
  <span className="font-mono text-[0.7rem] tabular-nums text-base-content/45">{n ?? 0}</span>
);

const item = (active: boolean) =>
  `flex w-full items-center justify-between gap-3 rounded-field px-2.5 py-1.5 text-left text-sm transition-colors ${
    active ? "bg-base-100 font-medium text-base-content shadow-[inset_2px_0_0_var(--color-primary)]" : "text-base-content/75 hover:bg-base-100/70 hover:text-base-content"
  }`;

export function Sidebar() {
  const { taxonomy } = useTaxonomy();
  const { counts, data: stats } = useStats();
  const { filters, update, toggle } = useRepoFilters();
  const onBrowse = useLocation().pathname === "/";
  const selected = onBrowse ? filters.category : undefined;

  const pick = (category?: CategoryId, subcategory?: string) => update({ category, subcategory });

  return (
    <aside className="flex min-h-full w-72 flex-col gap-7 border-r border-base-300 bg-base-200 px-3 pb-8">
      <Link to="/" className="sticky top-0 z-10 flex h-16 items-center bg-base-200 px-2.5">
        <Brand />
      </Link>

      <section>
        <h2 className="eyebrow mb-2 px-2.5">Categories</h2>
        <ul className="space-y-0.5">
          <li>
            <Link to="/" className={item(onBrowse && !selected)}>
              All repos <Count n={stats?.repos} />
            </Link>
          </li>
          {taxonomy.categories.map((cat) => (
            <li key={cat.id}>
              <button type="button" className={item(selected === cat.id && !filters.subcategory)} onClick={() => pick(cat.id)} aria-expanded={selected === cat.id}>
                <span className="truncate">{cat.label}</span>
                <Count n={counts.categories.get(cat.id)} />
              </button>
              {selected === cat.id && (
                <ul className="my-1 ml-3 space-y-0.5 border-l border-base-300 pl-2">
                  {cat.subcategories.map((sub) => (
                    <li key={sub.id}>
                      <button type="button" className={item(filters.subcategory === sub.id)} onClick={() => pick(cat.id, sub.id)}>
                        <span className="truncate">{sub.label}</span>
                        <Count n={counts.subcategories.get(`${cat.id}/${sub.id}`)} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="eyebrow mb-2.5 px-2.5">Tags</h2>
        <div className="flex flex-wrap gap-1.5 px-2.5">
          {taxonomy.tags
            .filter((t) => counts.tags.get(t))
            .map((tag) => {
              const on = onBrowse && filters.tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggle("tags", tag)}
                  aria-pressed={on}
                  className={`inline-flex items-center gap-1.5 rounded-selector border px-2 py-0.5 text-xs transition-colors ${
                    on ? "border-primary bg-primary text-primary-content" : "border-base-300 bg-base-100 text-base-content/75 hover:border-base-content/30 hover:text-base-content"
                  }`}
                >
                  {tag} <span className={`font-mono tabular-nums ${on ? "opacity-80" : "opacity-50"}`}>{counts.tags.get(tag)}</span>
                </button>
              );
            })}
        </div>
      </section>
    </aside>
  );
}
