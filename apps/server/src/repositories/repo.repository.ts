import { and, asc, desc, eq, gte, inArray, or, sql, type SQL } from "drizzle-orm";
import { CATEGORIES, repoUrl, type CountEntry, type Repo, type RepoListQuery } from "@repo-index/shared";
import type { Database } from "../db/client";
import { repos, type NewRepoRow, type RepoRow } from "../db/schema";

const CATEGORY_ORDER = sql.raw(
  `CASE category ${CATEGORIES.map((c, i) => `WHEN '${c.id}' THEN ${i}`).join(" ")} ELSE 99 END`,
);

export const toRepo = ({ fullNameKey: _key, ...row }: RepoRow): Repo => ({
  ...row,
  url: repoUrl(row.fullName),
});

/** Data access for repos. No business rules here: only queries. */
export class RepoRepository {
  constructor(private readonly db: Database) {}

  private where(q: RepoListQuery): SQL | undefined {
    const conds: (SQL | undefined)[] = [];
    if (q.category) conds.push(eq(repos.category, q.category));
    if (q.subcategory) conds.push(eq(repos.subcategory, q.subcategory));
    if (q.source) conds.push(eq(repos.source, q.source));
    for (const tag of q.tags ?? []) conds.push(sql`exists (select 1 from json_each(${repos.tags}) where value = ${tag})`);
    for (const f of q.focus ?? []) conds.push(sql`exists (select 1 from json_each(${repos.focus}) where value = ${f})`);
    if (q.active) conds.push(gte(repos.pushedAt, new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10)));
    if (q.createdThisYear) conds.push(gte(repos.githubCreatedAt, `${new Date().getFullYear()}-01-01`));
    for (const word of (q.q ?? "").toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8)) {
      const p = `%${word.replace(/[%_]/g, "")}%`;
      conds.push(
        or(
          sql`lower(${repos.fullName}) like ${p}`,
          sql`lower(${repos.summary}) like ${p}`,
          sql`lower(${repos.description}) like ${p}`,
          sql`lower(${repos.tags}) like ${p}`,
        ),
      );
    }
    return conds.length ? and(...conds) : undefined;
  }

  private orderBy(sort: RepoListQuery["sort"]) {
    switch (sort) {
      case "stars": return [sql`${repos.stars} is null`, desc(repos.stars)];
      case "updated": return [sql`${repos.pushedAt} is null`, desc(repos.pushedAt)];
      case "added": return [desc(repos.addedAt), desc(repos.id)];
      case "name": return [asc(repos.fullNameKey)];
      default: return [CATEGORY_ORDER, asc(repos.subcategory), sql`${repos.stars} is null`, desc(repos.stars)];
    }
  }

  async list(q: RepoListQuery & { limit: number; offset: number }): Promise<{ items: Repo[]; total: number }> {
    const where = this.where(q);
    const [rows, [count]] = await Promise.all([
      this.db.select().from(repos).where(where).orderBy(...this.orderBy(q.sort)).limit(q.limit).offset(q.offset),
      this.db.select({ n: sql<number>`count(*)` }).from(repos).where(where),
    ]);
    return { items: rows.map(toRepo), total: Number(count?.n ?? 0) };
  }

  /** Finds a repo by current or previous name (case-insensitive). */
  async findBySlug(slug: string): Promise<Repo | null> {
    const key = slug.toLowerCase();
    const [row] = await this.db
      .select()
      .from(repos)
      .where(or(eq(repos.fullNameKey, key), sql`lower(${repos.previousName}) = ${key}`))
      .limit(1);
    return row ? toRepo(row) : null;
  }

  async findManyBySlugs(slugs: string[]): Promise<Repo[]> {
    if (!slugs.length) return [];
    const keys = slugs.map((s) => s.toLowerCase());
    const rows = await this.db
      .select()
      .from(repos)
      .where(or(inArray(repos.fullNameKey, keys), inArray(sql`lower(${repos.previousName})`, keys)));
    return rows.map(toRepo);
  }

  async insert(row: Omit<NewRepoRow, "id" | "fullNameKey">): Promise<Repo> {
    const [created] = await this.db
      .insert(repos)
      .values({ ...row, fullNameKey: row.fullName.toLowerCase() })
      .returning();
    return toRepo(created!);
  }

  async insertMany(rows: Omit<NewRepoRow, "id" | "fullNameKey">[]): Promise<void> {
    for (let i = 0; i < rows.length; i += 200) {
      const chunk = rows.slice(i, i + 200).map((r) => ({ ...r, fullNameKey: r.fullName.toLowerCase() }));
      await this.db.insert(repos).values(chunk).onConflictDoNothing();
    }
  }

  async update(id: number, patch: Partial<Omit<NewRepoRow, "id">>): Promise<Repo> {
    const values = patch.fullName ? { ...patch, fullNameKey: patch.fullName.toLowerCase() } : patch;
    const [row] = await this.db.update(repos).set(values).where(eq(repos.id, id)).returning();
    return toRepo(row!);
  }

  async delete(id: number): Promise<void> {
    await this.db.delete(repos).where(eq(repos.id, id));
  }

  async count(): Promise<number> {
    const [r] = await this.db.select({ n: sql<number>`count(*)` }).from(repos);
    return Number(r?.n ?? 0);
  }

  /** Repos whose GitHub stats were checked longest ago (never-checked first). */
  async stalest(limit: number): Promise<Repo[]> {
    const rows = await this.db
      .select()
      .from(repos)
      .orderBy(sql`${repos.statsCheckedAt} is not null`, asc(repos.statsCheckedAt))
      .limit(limit);
    return rows.map(toRepo);
  }

  async counts() {
    const [totals] = await this.db
      .select({
        repos: sql<number>`count(*)`,
        stars: sql<number>`coalesce(sum(${repos.stars}), 0)`,
        thisYear: sql<number>`sum(case when ${repos.githubCreatedAt} >= ${`${new Date().getFullYear()}-01-01`} then 1 else 0 end)`,
        lastCheck: sql<string | null>`max(${repos.statsCheckedAt})`,
      })
      .from(repos);
    const categories = await this.db
      .select({ id: repos.category, count: sql<number>`count(*)` })
      .from(repos)
      .groupBy(repos.category);
    const subcategories = await this.db
      .select({ id: sql<string>`${repos.category} || '/' || ${repos.subcategory}`, count: sql<number>`count(*)` })
      .from(repos)
      .groupBy(repos.category, repos.subcategory);
    const jsonCounts = (column: typeof repos.tags | typeof repos.focus) =>
      this.db.all<CountEntry>(
        sql`select j.value as id, count(*) as count from ${repos}, json_each(${column}) j group by j.value order by count desc`,
      );
    const [tags, focus] = await Promise.all([jsonCounts(repos.tags), jsonCounts(repos.focus)]);
    const num = (rows: { id: string; count: number }[]) => rows.map((r) => ({ id: r.id, count: Number(r.count) }));
    return {
      repos: Number(totals?.repos ?? 0),
      totalStars: Number(totals?.stars ?? 0),
      createdThisYear: Number(totals?.thisYear ?? 0),
      lastStatsCheck: totals?.lastCheck ?? null,
      categories: num(categories),
      subcategories: num(subcategories),
      tags: num(tags),
      focus: num(focus),
    };
  }
}
