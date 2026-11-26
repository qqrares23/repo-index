import { useStats } from "../../hooks/useStats";
import { useTaxonomy } from "../../hooks/useTaxonomy";
import { formatNumber } from "../../lib/format";

/** Landing hero for the unfiltered browse page: one headline and the index totals. */
export function StatsBar() {
  const { data } = useStats();
  const { taxonomy } = useTaxonomy();
  if (!data) return null;
  const items = [
    ["repos", formatNumber(data.repos)],
    ["categories", taxonomy.categories.length],
    ["subcategories", taxonomy.categories.reduce((n, c) => n + c.subcategories.length, 0)],
    ["GitHub stars", formatNumber(data.totalStars)],
    ["started this year", data.createdThisYear],
    ["TikToks read", data.videos],
  ] as const;
  return (
    <section className="mb-10 border-b border-base-300 pb-8">
      <p className="eyebrow mb-3">The index</p>
      <p className="max-w-2xl text-3xl font-semibold leading-[1.1] tracking-tight text-balance sm:text-[2.6rem]">
        A field guide to open source worth <span className="text-primary">keeping</span>.
      </p>
      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-6">
        {items.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-xs text-base-content/55">{label}</dt>
            <dd className="font-mono text-xl font-semibold tabular-nums tracking-tight">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
