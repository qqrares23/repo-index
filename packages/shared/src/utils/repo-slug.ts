const SLUG_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;

/**
 * Accepts "owner/name", "github.com/owner/name" or a full GitHub URL and
 * returns "owner/name", or null if it is not a GitHub repository reference.
 */
export function parseRepoSlug(input: string): string | null {
  const raw = input.trim().replace(/\.git$/i, "").replace(/\/+$/, "");
  const fromUrl = raw.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/\s?#]+)\/([^/\s?#]+)/i);
  const slug = fromUrl ? `${fromUrl[1]}/${fromUrl[2]}` : raw;
  return SLUG_RE.test(slug) ? slug : null;
}

export const repoUrl = (fullName: string) => `https://github.com/${fullName}`;

export const sameRepo = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
