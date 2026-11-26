import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { CategoryId, FocusId, RepoSource } from "@repo-index/shared";

const jsonArray = <T>(name: string) =>
  text(name, { mode: "json" }).$type<T[]>().notNull().default(sql`'[]'`);

export const repos = sqliteTable(
  "repos",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    fullName: text("full_name").notNull(),
    /** Lower-cased full name, used for case-insensitive uniqueness. */
    fullNameKey: text("full_name_key").notNull().unique(),
    previousName: text("previous_name"),
    category: text("category").$type<CategoryId>().notNull(),
    subcategory: text("subcategory").notNull(),
    summary: text("summary").notNull(),
    description: text("description").notNull(),
    highlights: jsonArray<string>("highlights"),
    tags: jsonArray<string>("tags"),
    focus: jsonArray<FocusId>("focus"),
    videos: jsonArray<number>("videos"),
    stars: integer("stars"),
    pushedAt: text("pushed_at"),
    githubCreatedAt: text("github_created_at"),
    source: text("source").$type<RepoSource>().notNull(),
    sourceDetail: text("source_detail"),
    likely: integer("likely", { mode: "boolean" }).notNull().default(false),
    notes: text("notes"),
    addedAt: text("added_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    statsCheckedAt: text("stats_checked_at"),
  },
  (t) => [
    index("repos_category_idx").on(t.category, t.subcategory),
    index("repos_stars_idx").on(t.stars),
    index("repos_pushed_idx").on(t.pushedAt),
    index("repos_previous_name_idx").on(t.previousName),
    index("repos_stats_checked_idx").on(t.statsCheckedAt),
  ],
);

export const videos = sqliteTable("videos", {
  number: integer("number").primaryKey(),
  author: text("author").notNull(),
  kind: text("kind").$type<"video" | "photo">().notNull(),
  url: text("url").notNull(),
});

export type RepoRow = typeof repos.$inferSelect;
export type NewRepoRow = typeof repos.$inferInsert;
export type VideoRow = typeof videos.$inferSelect;
