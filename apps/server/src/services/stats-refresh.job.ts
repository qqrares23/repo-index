import type { Logger } from "../lib/logger";
import type { RepoService } from "./repo.service";

/** Periodically refreshes GitHub stars and activity dates in small batches. */
export function startStatsRefreshJob(service: RepoService, opts: { intervalHours: number; batchSize: number }, log: Logger) {
  if (opts.intervalHours <= 0) {
    log.info("stats refresh job disabled");
    return () => {};
  }
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      const result = await service.refreshStale(opts.batchSize);
      log.info(result, "stats refresh finished");
    } catch (err) {
      log.error({ err }, "stats refresh failed");
    } finally {
      running = false;
    }
  };
  const first = setTimeout(run, 60_000);
  const timer = setInterval(run, opts.intervalHours * 3_600_000);
  first.unref();
  timer.unref();
  return () => {
    clearTimeout(first);
    clearInterval(timer);
  };
}
