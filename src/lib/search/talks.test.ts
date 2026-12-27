import { createClient } from "@libsql/client";
import { describe, expect, it } from "vitest";
import { loadSearchTalks } from "./talks.ts";

describe("loadSearchTalks", () => {
  it("reads published talks and skips drafts and deleted talks", async () => {
    const db = createClient({ url: ":memory:" });

    try {
      await db.execute(`CREATE TABLE ec_talks (
        slug TEXT, title TEXT, venue_name TEXT, content TEXT,
        status TEXT, deleted_at TEXT
      )`);

      const content = [{ _type: "block", children: [{ text: "Live prose" }] }];

      for (const [slug, status, deletedAt] of [
        ["live", "published", null],
        ["draft", "draft", null],
        ["deleted", "published", "2026-12-01"],
      ]) {
        await db.execute({
          sql: "INSERT INTO ec_talks VALUES (?, 'MCP Apps', 'Conf', ?, ?, ?)",
          args: [slug, JSON.stringify(content), status, deletedAt],
        });
      }

      expect(await loadSearchTalks(db)).toEqual([
        { slug: "live", title: "MCP Apps", venue: "Conf", content },
      ]);
    } finally {
      db.close();
    }
  });
});
