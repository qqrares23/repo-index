import type { Repo } from "@repo-index/shared";
import { formatStars, monthYear, relativeDays } from "../../lib/format";
import { Icon } from "../shared/Icon";

/** Stars, last push and creation date: shared by the card and the detail page. */
export function RepoMeta({ repo, stars = true }: { repo: Repo; stars?: boolean }) {
  const fresh = repo.pushedAt && Date.now() - Date.parse(repo.pushedAt) < 30 * 86_400_000;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-base-content/60">
      {stars && repo.stars != null && (
        <span className="inline-flex items-center gap-1 font-medium text-base-content">
          <Icon name="star" className="size-3.5 fill-current text-warning" /> {formatStars(repo.stars)}
        </span>
      )}
      {repo.pushedAt && (
        <span className={`inline-flex items-center gap-1.5 ${fresh ? "text-success" : ""}`}>
          <span className={`size-1.5 rounded-full ${fresh ? "bg-success" : "bg-base-content/30"}`} aria-hidden="true" />
          updated {relativeDays(repo.pushedAt)}
        </span>
      )}
      {repo.githubCreatedAt && <span>since {monthYear(repo.githubCreatedAt)}</span>}
    </div>
  );
}
