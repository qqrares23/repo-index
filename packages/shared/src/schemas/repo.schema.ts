import { z } from "zod";
import { CATEGORIES, FOCUS_AREAS, TAG_RULES } from "../taxonomy/definitions";
import { parseRepoSlug } from "../utils/repo-slug";
import type { CategoryId, FocusId } from "../types/taxonomy";

const categoryIds = CATEGORIES.map((c) => c.id) as [CategoryId, ...CategoryId[]];
const focusIds = FOCUS_AREAS.map((f) => f.id) as [FocusId, ...FocusId[]];
const tagNames = TAG_RULES.map((t) => t.tag);

export const repoSlugSchema = z
  .string()
  .min(3)
  .transform((value, ctx) => {
    const slug = parseRepoSlug(value);
    if (!slug) {
      ctx.addIssue({ code: "custom", message: "Expected a GitHub repo as owner/name or a github.com URL" });
      return z.NEVER;
    }
    return slug;
  });

export const categoryIdSchema = z.enum(categoryIds);
export const focusIdSchema = z.enum(focusIds);
export const repoSourceSchema = z.enum(["tiktok-collection", "tiktok-search", "github-search", "web", "pick", "api", "mcp", "ui"]);
export const tagSchema = z.string().refine((t) => tagNames.includes(t), { message: "Unknown tag" });

/** Body for creating a repo. Everything except `repo` is optional and filled in automatically. */
export const repoCreateSchema = z.object({
  repo: repoSlugSchema,
  category: categoryIdSchema.optional(),
  subcategory: z.string().min(1).optional(),
  summary: z.string().trim().min(3).max(300).optional(),
  description: z.string().trim().min(10).max(1200).optional(),
  tags: z.array(z.string()).max(15).optional(),
  source: repoSourceSchema.optional(),
  sourceDetail: z.string().trim().max(200).optional(),
  videos: z.array(z.number().int().positive()).max(50).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export const repoUpdateSchema = z
  .object({
    category: categoryIdSchema,
    subcategory: z.string().min(1),
    summary: z.string().trim().min(3).max(300),
    description: z.string().trim().min(10).max(1200),
    tags: z.array(z.string()).max(15),
    sourceDetail: z.string().trim().max(200).nullable(),
    videos: z.array(z.number().int().positive()).max(50),
    notes: z.string().trim().max(2000).nullable(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update" });

const csv = <T extends z.ZodType>(item: T) =>
  z.preprocess((v) => (typeof v === "string" ? v.split(",").map((s) => s.trim()).filter(Boolean) : v), z.array(item));

const bool = z.preprocess((v) => (v === "true" || v === "1" ? true : v === "false" || v === "0" ? false : v), z.boolean());

export const repoListQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  category: categoryIdSchema.optional(),
  subcategory: z.string().optional(),
  tags: csv(z.string()).optional(),
  focus: csv(focusIdSchema).optional(),
  source: repoSourceSchema.optional(),
  active: bool.optional(),
  createdThisYear: bool.optional(),
  sort: z.enum(["stars", "updated", "added", "name", "category"]).default("category"),
  limit: z.coerce.number().int().min(1).max(500).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const bulkCreateSchema = z.object({ repos: z.array(repoCreateSchema).min(1).max(100) });

export type RepoCreateInput = z.infer<typeof repoCreateSchema>;
export type RepoUpdateInput = z.infer<typeof repoUpdateSchema>;
export type RepoListQueryInput = z.infer<typeof repoListQuerySchema>;
