import type { ApiErrorBody, BulkResult, IndexStats, Page, Repo, RepoListQuery, Taxonomy, Video } from "@repo-index/shared";
import type { RepoCreateInput, RepoUpdateInput } from "@repo-index/shared/schemas";
import { authToken } from "./auth-token";

const BASE = `${(import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "")}/api/v1`;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set("Content-Type", "application/json");
  const token = authToken.get();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (body as ApiErrorBody | null)?.error;
    throw new ApiError(res.status, err?.code ?? "http_error", err?.message ?? res.statusText, err?.details);
  }
  return body as T;
}

export function toSearchParams(query: RepoListQuery): string {
  const p = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "" || value === false) continue;
    if (Array.isArray(value)) {
      if (value.length) p.set(key, value.join(","));
    } else p.set(key, String(value));
  }
  return p.toString();
}

const repoPath = (fullName: string) => `/repos/${fullName}`;

export const api = {
  taxonomy: () => request<Taxonomy>("/taxonomy"),
  stats: () => request<IndexStats>("/stats"),
  videos: () => request<Video[]>("/videos"),
  listRepos: (query: RepoListQuery) => request<Page<Repo>>(`/repos?${toSearchParams(query)}`),
  getRepo: (fullName: string) => request<Repo>(repoPath(fullName)),
  createRepo: (input: RepoCreateInput) => request<Repo>("/repos", { method: "POST", body: JSON.stringify(input) }),
  createRepos: (repos: RepoCreateInput[]) => request<BulkResult>("/repos/bulk", { method: "POST", body: JSON.stringify({ repos }) }),
  updateRepo: (fullName: string, patch: RepoUpdateInput) =>
    request<Repo>(repoPath(fullName), { method: "PATCH", body: JSON.stringify(patch) }),
  deleteRepo: (fullName: string) => request<void>(repoPath(fullName), { method: "DELETE" }),
  refreshRepo: (fullName: string) => request<Repo>(`${repoPath(fullName)}/refresh`, { method: "POST" }),
  exportUrl: (query: RepoListQuery) => `${BASE}/repos/export.csv?${toSearchParams(query)}`,
};
