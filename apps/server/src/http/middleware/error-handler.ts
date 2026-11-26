import type { ErrorHandler } from "hono";
import { HTTPException } from "hono/http-exception";
import { ZodError } from "zod";
import type { ApiErrorBody } from "@repo-index/shared";
import { AppError } from "../../lib/errors";
import type { Logger } from "../../lib/logger";

export function errorHandler(log: Logger): ErrorHandler {
  return (err, c) => {
    if (err instanceof AppError) {
      return c.json<ApiErrorBody>({ error: { code: err.code, message: err.message, details: err.details } }, err.status);
    }
    if (err instanceof ZodError) {
      return c.json<ApiErrorBody>({ error: { code: "invalid_input", message: "Invalid request", details: err.issues } }, 400);
    }
    if (err instanceof HTTPException) {
      return c.json<ApiErrorBody>({ error: { code: "http_error", message: err.message } }, err.status);
    }
    log.error({ err, path: c.req.path }, "unhandled error");
    return c.json<ApiErrorBody>({ error: { code: "internal_error", message: "Something went wrong" } }, 500);
  };
}
