import { useState } from "react";
import { useNavigate } from "react-router";
import { activitySentence, type Repo } from "@repo-index/shared";
import { useApiToken } from "../../hooks/useApiToken";
import { useRepoMutations } from "../../hooks/useRepoMutations";
import { useTaxonomy } from "../../hooks/useTaxonomy";
import { ErrorAlert } from "../shared/ErrorAlert";
import { Icon } from "../shared/Icon";
import { Modal } from "../shared/Modal";
import { RepoForm } from "./RepoForm";
import { RepoMeta } from "./RepoMeta";

const SOURCE_LABEL: Record<Repo["source"], string> = {
  "tiktok-collection": "My TikTok collection", "tiktok-search": "TikTok search", "github-search": "GitHub search",
  web: "Web article", pick: "Essential pick", api: "API", mcp: "AI agent (MCP)", ui: "Added here",
};

export function RepoDetails({ repo }: { repo: Repo }) {
  const { category, subLabel } = useTaxonomy();
  const { hasToken } = useApiToken();
  const { remove, refresh } = useRepoMutations();
  const [editing, setEditing] = useState(false);
  const navigate = useNavigate();

  const onDelete = () => {
    if (confirm(`Remove ${repo.fullName} from the index? This cannot be undone.`)) {
      remove.mutate(repo.fullName, { onSuccess: () => navigate("/") });
    }
  };

  const facts: [string, string][] = [
    ["Category", `${category(repo.category)?.label} › ${subLabel(repo.category, repo.subcategory)}`],
    ["Found via", repo.sourceDetail ? `${SOURCE_LABEL[repo.source]}: ${repo.sourceDetail}` : SOURCE_LABEL[repo.source]],
    ...(repo.previousName ? [["Previously", repo.previousName] as [string, string]] : []),
    ...(repo.videos.length ? [["TikTok videos", `#${repo.videos.join(", #")}`] as [string, string]] : []),
    ["Added", new Date(repo.addedAt).toLocaleDateString("en")],
    ["Stats checked", repo.statsCheckedAt ? new Date(repo.statsCheckedAt).toLocaleDateString("en") : "never"],
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-5 lg:col-span-2">
        <RepoMeta repo={repo} />
        <p className="text-lg leading-relaxed">{repo.description} {activitySentence(repo.stars, repo.pushedAt)}</p>
        {repo.highlights.length > 0 && (
          <section>
            <h2 className="mb-2 font-semibold">From the README</h2>
            <ul className="list-disc space-y-1 pl-5 text-base-content/80">
              {repo.highlights.map((h) => <li key={h}>{h}</li>)}
            </ul>
          </section>
        )}
        <div className="flex flex-wrap gap-1.5">
          {repo.tags.map((t) => <span key={t} className="rounded-selector border border-base-300 bg-base-100 px-2 py-0.5 text-xs text-base-content/75">{t}</span>)}
        </div>
        {repo.notes && <div className="alert alert-info alert-soft"><span>{repo.notes}</span></div>}
      </div>

      <aside className="card card-border h-fit bg-base-100">
        <div className="card-body gap-4">
          <a href={repo.url} target="_blank" rel="noreferrer" className="btn btn-primary">
            Open on GitHub <Icon name="external" />
          </a>
          <dl className="space-y-2 text-sm">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="text-base-content/60">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {hasToken && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-sm" onClick={() => setEditing(true)}><Icon name="edit" /> Edit</button>
              <button type="button" className="btn btn-sm" onClick={() => refresh.mutate(repo.fullName)} disabled={refresh.isPending}>
                <Icon name="refresh" /> Refresh stats
              </button>
              <button type="button" className="btn btn-sm btn-error btn-outline" onClick={onDelete}><Icon name="trash" /> Remove</button>
            </div>
          )}
          {(refresh.isError || remove.isError) && <ErrorAlert error={refresh.error ?? remove.error} />}
        </div>
      </aside>

      <Modal open={editing} title={`Edit ${repo.fullName}`} onClose={() => setEditing(false)}>
        <RepoForm repo={repo} onCancel={() => setEditing(false)} onDone={() => setEditing(false)} />
      </Modal>
    </div>
  );
}
