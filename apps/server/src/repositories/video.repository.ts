import { asc, sql } from "drizzle-orm";
import type { Video } from "@repo-index/shared";
import type { Database } from "../db/client";
import { videos } from "../db/schema";

export class VideoRepository {
  constructor(private readonly db: Database) {}

  list(): Promise<Video[]> {
    return this.db.select().from(videos).orderBy(asc(videos.number));
  }

  async count(): Promise<number> {
    const [r] = await this.db.select({ n: sql<number>`count(*)` }).from(videos);
    return Number(r?.n ?? 0);
  }

  async insertMany(rows: Video[]): Promise<void> {
    for (let i = 0; i < rows.length; i += 200) {
      await this.db.insert(videos).values(rows.slice(i, i + 200)).onConflictDoNothing();
    }
  }
}
