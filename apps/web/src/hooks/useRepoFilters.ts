import { useCallback, useMemo } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { FOCUS_AREAS, isCategoryId, type FocusId, type RepoListQuery, type RepoSort } from "@repo-index/shared";
import type { RepoFilterPatch, RepoFilters } from "../types";

const SORTS: RepoSort[] = ["category", "stars", "updated", "added", "name"];
const list = (v: string | null) => (v ? v.split(",").filter(Boolean) : []);

/** Reads and writes browse filters from the URL so every view is shareable and back-button friendly. */
export function useRepoFilters() {
  const [params, setParams] = useSearchParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const onBrowse = pathname === "/";

  const filters = useMemo<RepoFilters>(() => {
    const category = params.get("category");
    const sort = params.get("sort") as RepoSort | null;
    return {
      q: params.get("q") ?? "",
      category: category && isCategoryId(category) ? category : undefined,
      subcategory: params.get("sub") ?? undefined,
      tags: list(params.get("tags")),
      focus: list(params.get("focus")).filter((f): f is FocusId => FOCUS_AREAS.some((a) => a.id === f)),
      source: (params.get("source") as RepoFilters["source"]) ?? undefined,
      active: params.get("active") === "1",
      createdThisYear: params.get("new") === "1",
      sort: sort && SORTS.includes(sort) ? sort : "category",
    };
  }, [params]);

  const update = useCallback(
    (patch: RepoFilterPatch) => {
      const next = { ...filters, ...patch };
      if ("category" in patch && !("subcategory" in patch)) next.subcategory = undefined;
      const p = new URLSearchParams();
      if (next.q) p.set("q", next.q);
      if (next.category) p.set("category", next.category);
      if (next.subcategory) p.set("sub", next.subcategory);
      if (next.tags.length) p.set("tags", next.tags.join(","));
      if (next.focus.length) p.set("focus", next.focus.join(","));
      if (next.source) p.set("source", next.source);
      if (next.active) p.set("active", "1");
      if (next.createdThisYear) p.set("new", "1");
      if (next.sort !== "category") p.set("sort", next.sort);
      // Filters live on the browse page: from any other page (settings, repo details) go there first.
      if (onBrowse) setParams(p, { replace: "q" in patch });
      else navigate({ pathname: "/", search: p.toString() });
    },
    [filters, setParams, navigate, onBrowse],
  );

  const toggle = useCallback(
    <K extends "tags" | "focus">(key: K, value: RepoFilters[K][number]) => {
      const current = filters[key] as string[];
      update({ [key]: current.includes(value) ? current.filter((v) => v !== value) : [...current, value] });
    },
    [filters, update],
  );

  const clear = useCallback(() => (onBrowse ? setParams(new URLSearchParams()) : navigate("/")), [onBrowse, setParams, navigate]);

  const query: RepoListQuery = useMemo(
    () => ({
      q: filters.q || undefined,
      category: filters.category,
      subcategory: filters.subcategory,
      tags: filters.tags,
      focus: filters.focus,
      source: filters.source,
      active: filters.active,
      createdThisYear: filters.createdThisYear,
      sort: filters.sort,
    }),
    [filters],
  );

  const activeCount =
    (filters.q ? 1 : 0) + (filters.category ? 1 : 0) + filters.tags.length + filters.focus.length +
    (filters.source ? 1 : 0) + (filters.active ? 1 : 0) + (filters.createdThisYear ? 1 : 0);

  return { filters, query, update, toggle, clear, activeCount };
}
