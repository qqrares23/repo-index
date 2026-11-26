import { createHash, timingSafeEqual } from "node:crypto";
import type { MiddlewareHandler } from "hono";
import { unauthorized } from "../../lib/errors";

const digest = (s: string) => createHash("sha256").update(s).digest();

/** Requires `Authorization: Bearer <API_TOKEN>`. Compares in constant time. */
export function requireToken(token: string): MiddlewareHandler {
  const expected = digest(token);
  return async (c, next) => {
    const header = c.req.header("authorization") ?? "";
    const given = header.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() ?? "";
    if (!given || !timingSafeEqual(digest(given), expected)) throw unauthorized();
    await next();
  };
}

/** Skips the token check for safe methods when reads are public. */
export function requireTokenForWrites(token: string, publicRead: boolean): MiddlewareHandler {
  const check = requireToken(token);
  return (c, next) => (publicRead && (c.req.method === "GET" || c.req.method === "HEAD") ? next() : check(c, next));
}
