import { useState, type FormEvent } from "react";
import type { CategoryId, Repo } from "@repo-index/shared";
import type { RepoCreateInput, RepoUpdateInput } from "@repo-index/shared/schemas";
import { useRepoMutations } from "../../hooks/useRepoMutations";
import { useTaxonomy } from "../../hooks/useTaxonomy";
import { ErrorAlert } from "../shared/ErrorAlert";

interface RepoFormProps {
  /** Edit an existing repo; omit to create a new one. */
  repo?: Repo;
  onDone: (repo: Repo) => void;
  onCancel: () => void;
}

/** Add/edit form. On create only the repo is required: the server fills in the rest from GitHub. */
export function RepoForm({ repo, onDone, onCancel }: RepoFormProps) {
  const { taxonomy, category: findCategory } = useTaxonomy();
  const { create, update } = useRepoMutations();
  const [slug, setSlug] = useState("");
  const [category, setCategory] = useState<CategoryId | "">(repo?.category ?? "");
  const [subcategory, setSubcategory] = useState(repo?.subcategory ?? "");
  const [summary, setSummary] = useState(repo?.summary ?? "");
  const [description, setDescription] = useState(repo?.description ?? "");
  const [tags, setTags] = useState<string[]>(repo?.tags ?? []);
  const [notes, setNotes] = useState(repo?.notes ?? "");
  const mutation = repo ? update : create;

  const toggleTag = (t: string) => setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
  const opt = (v: string) => v.trim() || undefined;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (repo) {
      const patch: RepoUpdateInput = {
        ...(category ? { category } : {}),
        ...(subcategory ? { subcategory } : {}),
        summary, description, tags, notes: opt(notes) ?? null,
      };
      update.mutate({ fullName: repo.fullName, patch }, { onSuccess: onDone });
    } else {
      const input: RepoCreateInput = {
        repo: slug, source: "ui",
        category: category || undefined, subcategory: opt(subcategory),
        summary: opt(summary), description: opt(description),
        tags: tags.length ? tags : undefined, notes: opt(notes),
      };
      create.mutate(input, { onSuccess: onDone });
    }
  };

  const subs = findCategory(category || undefined)?.subcategories ?? [];

  return (
    <form onSubmit={submit} className="space-y-4">
      {!repo && (
        <fieldset className="fieldset">
          <legend className="fieldset-legend">GitHub repo</legend>
          <input className="input w-full" required value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="owner/name or https://github.com/owner/name" autoFocus />
          <p className="label">Stars, dates and a description are pulled from GitHub automatically.</p>
        </fieldset>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <fieldset className="fieldset">
          <legend className="fieldset-legend">Category</legend>
          <select className="select w-full" value={category} onChange={(e) => { setCategory(e.target.value as CategoryId); setSubcategory(""); }}>
            {!repo && <option value="">Detect automatically</option>}
            {taxonomy.categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </fieldset>
        <fieldset className="fieldset">
          <legend className="fieldset-legend">Subcategory</legend>
          <select className="select w-full" value={subcategory} onChange={(e) => setSubcategory(e.target.value)} disabled={!category}>
            <option value="">Detect automatically</option>
            {subs.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </fieldset>
      </div>

      <fieldset className="fieldset">
        <legend className="fieldset-legend">Summary {!repo && <span className="font-normal opacity-60">(optional)</span>}</legend>
        <input className="input w-full" value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={300} placeholder="One line on what it does" />
      </fieldset>

      <fieldset className="fieldset">
        <legend className="fieldset-legend">Description {!repo && <span className="font-normal opacity-60">(optional)</span>}</legend>
        <textarea className="textarea h-28 w-full" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1200} placeholder="2–4 sentences. Leave empty to generate one from the README." />
      </fieldset>

      <fieldset className="fieldset">
        <legend className="fieldset-legend">Tags</legend>
        <div className="flex flex-wrap gap-1.5">
          {taxonomy.tags.map((t) => (
            <button key={t} type="button" onClick={() => toggleTag(t)} className={`badge cursor-pointer ${tags.includes(t) ? "badge-primary" : "badge-outline"}`}>{t}</button>
          ))}
        </div>
      </fieldset>

      <fieldset className="fieldset">
        <legend className="fieldset-legend">Notes <span className="font-normal opacity-60">(private)</span></legend>
        <textarea className="textarea w-full" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
      </fieldset>

      {mutation.isError && <ErrorAlert error={mutation.error} />}

      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={mutation.isPending}>
          {mutation.isPending && <span className="loading loading-spinner loading-sm" />}
          {repo ? "Save changes" : "Add repo"}
        </button>
      </div>
    </form>
  );
}
