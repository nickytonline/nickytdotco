import type { Client } from "@libsql/client";
import { isString } from "../../utils/type-guards.ts";

export interface SearchTalk {
  slug: string;
  title: string;
  venue?: string;
  content: unknown;
}

/** Reads live field values, like `loadSearchBlogPosts`. */
export async function loadSearchTalks(
  db: Pick<Client, "execute">
): Promise<SearchTalk[]> {
  const result = await db.execute(`
    SELECT slug, title, venue_name, content
    FROM ec_talks
    WHERE status = 'published' AND deleted_at IS NULL
  `);

  return result.rows.map((row) => {
    if (!isString(row.slug) || !isString(row.title)) {
      throw new Error("Published EmDash talk is missing its slug or title.");
    }

    return {
      slug: row.slug,
      title: row.title,
      venue: isString(row.venue_name) ? row.venue_name : undefined,
      content: isString(row.content) ? JSON.parse(row.content) : row.content,
    };
  });
}
