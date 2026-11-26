import { Link, useLocation, useNavigate } from "react-router";
import { useRepoFilters } from "../../hooks/useRepoFilters";
import { Icon } from "../shared/Icon";
import { SearchInput } from "../shared/SearchInput";
import { AddRepoButton } from "../repos/AddRepoButton";
import { Brand } from "./Brand";
import { ThemeToggle } from "./ThemeToggle";

export const DRAWER_ID = "app-drawer";

export function Navbar() {
  const { filters, update } = useRepoFilters();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const onSearch = (q: string) => {
    if (pathname === "/") update({ q });
    else navigate(q ? `/?q=${encodeURIComponent(q)}` : "/");
  };

  return (
    <nav className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-base-300 bg-base-200/85 px-3 backdrop-blur-md lg:px-10">
      <label htmlFor={DRAWER_ID} className="btn btn-ghost btn-square btn-sm lg:hidden" aria-label="Open categories">
        <Icon name="menu" className="size-5" />
      </label>
      {/* The sidebar carries the brand on desktop. */}
      <Link to="/" className="lg:hidden" aria-label="Repo Index home"><Brand compact /></Link>
      <div className="mx-auto min-w-0 max-w-xl flex-1">
        <SearchInput value={pathname === "/" ? filters.q : ""} onChange={onSearch} placeholder="Search repos, tags, descriptions…" />
      </div>
      <AddRepoButton />
      <ThemeToggle />
      <Link to="/settings" className="btn btn-ghost btn-square btn-sm" aria-label="Settings">
        <Icon name="settings" className="size-[1.15rem]" />
      </Link>
    </nav>
  );
}
