import { Link, useParams } from "react-router";
import { RepoDetails } from "../components/repos/RepoDetails";
import { ErrorAlert } from "../components/shared/ErrorAlert";
import { Icon } from "../components/shared/Icon";
import { LoadingBlock } from "../components/shared/LoadingBlock";
import { PageHeader } from "../components/shared/PageHeader";
import { useRepo } from "../hooks/useRepo";

export function RepoPage() {
  const { owner = "", name = "" } = useParams();
  const { data: repo, isPending, error } = useRepo(`${owner}/${name}`);

  return (
    <>
      <Link to="/" className="btn btn-ghost btn-sm mb-4 -ml-3"><Icon name="back" /> All repos</Link>
      <PageHeader eyebrow={owner} title={name} description={repo?.summary} />
      {isPending ? <LoadingBlock rows={1} /> : error ? <ErrorAlert error={error} /> : <RepoDetails repo={repo} />}
    </>
  );
}
