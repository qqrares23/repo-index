import pino from "pino";

export type Logger = pino.Logger;

/** JSON logger. stdio MCP mode must log to stderr (fd 2) so stdout stays clean for the protocol. */
export function createLogger(level: string, fd: 1 | 2 = 1): Logger {
  return pino({ level, base: { service: "repo-index" } }, pino.destination(fd));
}
