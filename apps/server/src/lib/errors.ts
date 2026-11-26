import type { ContentfulStatusCode } from "hono/utils/http-status";

export class AppError extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const notFound = (what: string) => new AppError(404, "not_found", `${what} not found`);
export const conflict = (message: string, details?: unknown) => new AppError(409, "conflict", message, details);
export const invalid = (message: string, details?: unknown) => new AppError(422, "invalid_input", message, details);
export const unauthorized = () => new AppError(401, "unauthorized", "Missing or invalid API token");
export const upstream = (message: string) => new AppError(502, "upstream_error", message);
export const rateLimited = (message: string) => new AppError(503, "rate_limited", message);
