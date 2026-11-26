import { Link } from "react-router";
import { activitySentence, type Repo } from "@repo-index/shared";
import { useRepoFilters } from "../../hooks/useRepoFilters";
import { useTaxonomy } from "../../hooks/useTaxonomy";
import { formatStars } from "../../lib/format";
import { Icon } from "../shared/Icon";
import { RepoMeta } from "./RepoMeta";

export function RepoCard({ repo }: { repo: Repo }) {
  const { category, subLabel } = useTaxonomy();
  const { filters, update, toggle } = useRepoFilters();
  const [owner, name] = repo.fullName.split("/");
  const isNew = repo.githubCreatedAt?.startsWith(String(new Date().getFullYear()));

  return (
    <article className="group rounded-box border border-base-300 bg-base-100 p-5 transition-colors hover:border-base-content/25">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <nav className="eyebrow mb-1.5 flex flex-wrap items-center gap-1.5" aria-label="Category">
            <button type="button" className="hover:text-primary" onClick={() => update({ category: repo.category })}>{category(repo.category)?.label}</button>
            <span aria-hidden="true" className="opacity-50">/</span>
            <button type="button" className="hover:text-primary" onClick={() => update({ category: repo.category, subcategory: repo.subcategory })}>{subLabel(repo.category, repo.subcategory)}</button>
          </nav>
          <h2 className="font-mono text-[1.05rem] leading-snug break-words">
            <Link to={`/repos/${repo.fullName}`} className="underline-offset-4 hover:underline">
              <span className="text-base-content/50">{owner}/</span>
              <span className="font-semibold">{name}</span>
            </Link>
          </h2>
        </div>
        {repo.stars != null && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-selector bg-base-200 px-2 py-1 font-mono text-xs font-semibold tabular-nums" title={`${repo.stars.toLocaleString("en")} GitHub stars`}>
            <Icon name="star" className="size-3.5 fill-current text-warning" /> {formatStars(repo.stars)}
          </span>
        )}
      </div>

      <p className="mt-3 line-clamp-3 text-[0.9375rem] leading-relaxed text-base-content/80">
        {repo.description} {activitySentence(repo.stars, repo.pushedAt)}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        {isNew && <span className="rounded-selector bg-secondary/12 px-2 py-0.5 text-xs font-medium text-secondary">New this year</span>}
        {repo.likely && <span className="rounded-selector bg-warning/12 px-2 py-0.5 text-xs font-medium text-warning" title="Read off a screen without a link">Likely match</span>}
        {repo.tags.map((tag) => {
          const on = filters.tags.includes(tag);
          return (
            <button
              key={tag}
              type="button"
              onClick={() => toggle("tags", tag)}
              aria-pressed={on}
              className={`rounded-selector border px-2 py-0.5 text-xs transition-colors ${
                on ? "border-primary bg-primary text-primary-content" : "border-base-300 text-base-content/70 hover:border-base-content/30 hover:text-base-content"
              }`}
            >
              {tag}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-base-300 pt-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <RepoMeta repo={repo} stars={false} />
          {repo.videos.length > 0 && <span className="font-mono text-xs text-base-content/50">TikTok #{repo.videos.join(", #")}</span>}
        </div>
        <a href={repo.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline">
          GitHub <Icon name="external" className="size-3.5" />
          <span className="sr-only">(opens {repo.fullName} in a new tab)</span>
        </a>
      </div>
    </article>
  );
}
