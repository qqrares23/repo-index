const STOP = new Set("the a an and or of for to in on with your you it its is are that this from by as at be can into any all".split(" "));
const words = (s: string) =>
  new Set((s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => !STOP.has(w) && w.length > 2));
const overlap = (a: Set<string>, b: Set<string>) => {
  let n = 0;
  for (const w of a) if (b.has(w)) n++;
  return a.size ? n / a.size : 1;
};

export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .replace(/https?:\/\/\S+/g, "")
    .trim()
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const JUNK = /release|builds?\b|notari[sz]ed|unsigned|contact us|enterprise plan|contribut|donat|platform support|upgrade note|minimum version|rapidly developing|mono ?repo|sign up|official website|recognized by|quick ?start|you know the drill|coverage is|inspired by|checkpoint|config\.json|requirements?\b|prerequisite|python \d|node(\.js)? \d|at least one|visit the website|read the docs|documentation|changelog|roadmap|faq|discussions|issues? (page|tracker)|pull requests? welcome|star history|deprecated|beta testers|waitlist|pricing|free plan|one-time purchase|discord|join the|\btry \w+ by|--\w|\(\(| we | our |^open\b|signing up/;
const DESCRIPTIVE = /\b(is an?|is the|are|lets?|helps?|provides?|allows?|enables?|turns?|makes?|gives?|designed (to|for)|built (for|to|on)|you can|offers?|brings?|works with|connects?|generates?|converts?|automates?|transforms?|delivers?|manages?|monitors?|tracks?|finds?|scans?|creates?|builds?)\b/;
const NOISE = /(npm|pip|brew|npx|curl|git clone|docker run|install|\$ |```|::|\|\||star us|star the|sponsor|license|copyright|click here|see below|table of contents|>\s|\[!|&nbsp|\bv\d+\.\d|badge)/;

export function isUsefulSentence(s: string): boolean {
  if (s.length < 35 || s.length > 280 || /[:;,]$/.test(s.trimEnd())) return false;
  const lc = s.toLowerCase();
  if (JUNK.test(lc) || !DESCRIPTIVE.test(lc) || NOISE.test(lc)) return false;
  if (/^(we |i |our |thanks|this (repo|project) is (maintained|sponsored))/.test(lc) || s.includes(" - ")) return false;
  if ([...s].filter((ch) => ch.codePointAt(0)! > 0x2e80).length > 3) return false;
  if (s.includes("|") || (s.match(/\//g)?.length ?? 0) > 4) return false;
  return /[a-z]{3}/.test(s);
}

function cleanHighlight(raw: string): string {
  let f = raw.replace(/^\W*[A-Z][\w/&+-]*( [\w/&+-]+){0,3}:\s+/, "").replace(/^[^A-Za-z0-9]+/, "");
  f = f.trim().replace(/^([A-Z][^.!?]{0,40}?)[.!?]\s+(?=[A-Z])/, "");
  f = f.split(/(?<=[.!?;:])\s+/)[0] ?? "";
  return f.replace(/[.;:]+$/, "").trim();
}

function usefulHighlights(raw: readonly string[], seen: Set<string>): string[] {
  return raw
    .map(cleanHighlight)
    .filter((f) => !JUNK.test(f.toLowerCase()) && !/[,;:?]$/.test(f))
    .filter((f) => !/^(quick ?start|getting started|documentation|installation|install|usage|contributing|license|faq|roadmap|changelog|examples?|demo|docs?|api reference|tutorials?|community)\b/i.test(f))
    .filter((f) => !/\(\W\)/.test(f) && f.split(/\s+/).length >= 3)
    .filter((f) => !/\b(through|and|with|to|the|of|in|for|on|a|an|by|from|or|is|are)$/i.test(f))
    .filter((f) => f.length > 12 && f.length < 110 && !/["“”’|]/.test(f) && !/https?:\/\/|\binstall\b|\bnpm\b|\bpip\b/i.test(f))
    .filter((f) => overlap(words(f), seen) < 0.7)
    .slice(0, 3);
}

export interface DescriptionInput {
  summary: string;
  intro?: string;
  highlights?: readonly string[];
  tags?: readonly string[];
}

/**
 * Builds a 2–4 sentence description: the summary, up to two descriptive README
 * sentences, a "Highlights include …" sentence and, if still short, how you use it.
 */
export function buildDescription({ summary, intro = "", highlights = [], tags = [] }: DescriptionInput): string {
  const base = /[.!?]$/.test(summary.trim()) ? summary.trim() : `${summary.trim()}.`;
  const out = [base];
  const seen = words(base);
  for (const s of splitSentences(intro)) {
    if (out.length >= 3) break;
    if (!isUsefulSentence(s)) continue;
    const w = words(s);
    if (!w.size || overlap(w, seen) > 0.55) continue;
    out.push(/[.!?]$/.test(s) ? s : `${s}.`);
    w.forEach((x) => seen.add(x));
  }
  const hs = usefulHighlights(highlights, seen);
  if (out.length < 4 && hs.length >= 2) out.push(`Highlights include ${hs.join("; ")}.`);
  if (out.length < 3) {
    const usage = usageSentence(tags);
    if (usage) out.push(usage);
  }
  return out.slice(0, 4).join(" ").slice(0, 900);
}

/** "You can use it as a desktop app or from the terminal, and it is built with Rust." */
export function usageSentence(tags: readonly string[]): string {
  const t = new Set(tags);
  const uses: string[] = [];
  const extra: string[] = [];
  if (t.has("Desktop app")) uses.push("as a desktop app");
  if (t.has("CLI / terminal")) uses.push("from the terminal");
  if (t.has("Browser / web app")) uses.push("in the browser");
  if (t.has("Mobile")) uses.push("on your phone");
  if (t.has("Self-hosted")) extra.push("can be self-hosted");
  else if (t.has("Runs locally")) extra.push("runs locally on your own machine");
  if (t.has("Docker")) extra.push("supports Docker");
  const lang = ([["Python", "Python"], ["Rust", "Rust"], ["Go", "Go"], ["JavaScript / TypeScript", "JavaScript/TypeScript"]] as const).find(([k]) => t.has(k));
  if (lang) extra.push(`is built with ${lang[1]}`);
  const join = (a: string[]) => (a.length === 1 ? a[0]! : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
  if (uses.length && extra.length) return `You can use it ${uses.slice(0, 2).join(" or ")}, and it ${join(extra)}.`;
  if (uses.length) return `You can use it ${uses.slice(0, 3).join(" or ")}.`;
  if (extra.length) return `It ${join(extra)}.`;
  return "";
}

export function formatStars(n: number): string {
  if (n >= 10_000) return `${Math.round(n / 1000)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(n);
}

/** Live popularity sentence, computed at render time so it never goes stale. */
export function activitySentence(stars: number | null, pushedAt: string | null, now = new Date()): string {
  if (stars == null) return "";
  const f = formatStars(stars);
  let s =
    stars >= 50_000 ? `It is one of the most popular projects in the index, with about ${f} GitHub stars`
    : stars >= 10_000 ? `It is well established, with about ${f} GitHub stars`
    : stars >= 1000 ? `It has about ${f} GitHub stars`
    : `It is a small project with ${f} GitHub stars`;
  if (pushedAt) {
    const days = (now.getTime() - new Date(pushedAt).getTime()) / 86_400_000;
    s += days <= 30 ? " and is actively maintained" : days > 365 ? " and was last updated over a year ago" : " and is still maintained";
  }
  return `${s}.`;
}
