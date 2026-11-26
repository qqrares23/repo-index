export interface ReadmeSummary {
  /** First descriptive paragraph of the README. */
  intro: string;
  /** Up to six feature bullets. */
  highlights: string[];
}

const clean = (s: string) =>
  s
    .replace(/<[^>]+>/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]{1,3}/g, "")
    .replace(/\s+/g, " ")
    .trim();

const DECORATION = /^([#|>]|[-*+]\s|\d+\.\s|\[!\[|!\[|<img|<a |<p align|<div|<picture|<source|<br|---|===)/;
const SKIP_START = ["npx ", "npm ", "pip ", "curl ", "brew ", "git clone", "language", "english", "read this", "table of contents", "[!", "note:", "important", "warning", ">", "star ", "if you", "thanks", "license", "copyright"];
const DESCRIPTIVE = /\b(is an?|are|lets you|helps|turns|allows|gives|provides|open[- ]source|a (fast|simple|free|modern|lightweight|powerful)|toolkit|framework|platform|library|collection|tool that|app that)\b/;
const FEATURE_HEADING = /^#{1,4}\s*(?:[^\w\s]{0,3}\s*)?(?:key\s+)?(?:features|what it does|highlights|why|capabilities|what you get|what's inside)[^\n]*\n([\s\S]*?)(?=^#{1,4}\s|$(?![\s\S]))/im;

/** Extracts a short intro paragraph and feature bullets from README markdown. */
export function parseReadme(markdown: string): ReadmeSummary {
  const text = markdown
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/```[\s\S]*?```/g, "")
    .replace(/<details>[\s\S]*?<\/details>/g, "");

  const good: string[] = [];
  const ok: string[] = [];
  for (const block of text.split(/\n\s*\n/).slice(0, 40)) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length || lines.every((l) => DECORATION.test(l))) continue;
    const c = clean(lines.filter((l) => !/^(#|\||<img|!\[|\[!\[)/.test(l)).join(" "));
    const lc = c.toLowerCase();
    if (c.length < 60 || (c.match(/\|/g)?.length ?? 0) >= 2 || (c.match(/·/g)?.length ?? 0) >= 3) continue;
    if (lc.includes("&nbsp") || lc.includes("sponsor") || SKIP_START.some((p) => lc.startsWith(p))) continue;
    if (c.split(/\s+/).length < 9) continue;
    (DESCRIPTIVE.test(lc.slice(0, 220)) ? good : ok).push(c);
    if (good.length) break;
  }
  const intro = (good[0] ?? ok[0] ?? "").slice(0, 560);

  let block = text.match(FEATURE_HEADING)?.[1] ?? "";
  if (!block) block = text.match(/((?:^\s*[-*]\s+.+\n){3,})/m)?.[1] ?? "";
  const highlights: string[] = [];
  for (const line of block.split("\n")) {
    const l = line.trim();
    if (!/^[-*]\s+|^\d+\.\s+/.test(l)) continue;
    const c = clean(l.replace(/^[-*]\s+|^\d+\.\s+/, ""));
    if (c.length > 12 && c.length < 220 && !/^(http|\[)/i.test(c) && (c.match(/\|/g)?.length ?? 0) < 2) highlights.push(c);
    if (highlights.length >= 6) break;
  }
  return { intro, highlights };
}
