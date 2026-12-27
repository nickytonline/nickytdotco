import { getEmDashCollection, getEmDashEntry } from "emdash";
import {
  combineCacheHints,
  type ContentCacheHint,
} from "../utils/route-cache.ts";
import { mapTalkFields, type Talk } from "./talk-data.ts";

export type { Talk } from "./talk-data.ts";

const PAGE_SIZE = 100;
const MAX_PAGES = 20;

/** Every published talk, newest first, then by slug. Throws so a failure is never cached. */
export async function getTalkListing(): Promise<{
  talks: Talk[];
  cacheHint: ContentCacheHint;
}> {
  const talks: Talk[] = [];
  // Set even when no talk matches, so the first publish refreshes the page.
  let cacheHint: ContentCacheHint = { tags: ["talks"] };
  let cursor: string | undefined;

  for (let page = 0; page < MAX_PAGES; page++) {
    const result = await getEmDashCollection("talks", {
      limit: PAGE_SIZE,
      cursor,
    });

    if (result.error) throw result.error;
    cacheHint = combineCacheHints(cacheHint, result.cacheHint);

    for (const { id, data } of result.entries) {
      talks.push({ id, data: mapTalkFields(data, id) });
    }

    if (!result.nextCursor) {
      return {
        talks: talks.sort(
          (a, b) =>
            b.data.date.getTime() - a.data.date.getTime() ||
            a.id.localeCompare(b.id)
        ),
        cacheHint,
      };
    }

    cursor = result.nextCursor;
  }

  throw new Error("Talk query exceeded 2000 rows");
}

export async function getTalkResult(slug: string): Promise<{
  talk?: Talk;
  cacheHint: ContentCacheHint;
}> {
  const { entry, error, cacheHint } = await getEmDashEntry("talks", slug);

  // Not a 404: the talk may exist, the query failed.
  if (error) throw error;

  return {
    talk: entry
      ? { id: entry.id, data: mapTalkFields(entry.data, entry.id) }
      : undefined,
    cacheHint: cacheHint ?? {},
  };
}
