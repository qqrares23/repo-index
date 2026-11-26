import { BrowseHeader } from "../components/repos/BrowseHeader";
import { RepoFilters } from "../components/repos/RepoFilters";
import { RepoList } from "../components/repos/RepoList";
import { StatsBar } from "../components/repos/StatsBar";
import { useRepoFilters } from "../hooks/useRepoFilters";

export function BrowsePage() {
  const { query, clear, activeCount } = useRepoFilters();
  return (
    <>
      {activeCount === 0 && <StatsBar />}
      <BrowseHeader />
      <RepoFilters />
      <RepoList query={query} onClear={clear} />
    </>
  );
}
