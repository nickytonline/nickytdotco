import { collectWarmPaths, warmPaths } from "./warmCache.ts";

/** Purges reach every edge node within seconds, so give them a moment. */
const PURGE_SETTLE_MS = 3_000;
const PUBLISH_WARM_BUDGET_MS = 15_000;

const PUBLISH_PATH =
  /^\/_emdash\/api\/content\/[^/]+\/[^/]+\/(?:publish|unpublish|restore)\/?$/;

const ENTRY_PATH = /^\/_emdash\/api\/content\/[^/]+\/[^/]+\/?$/;

export type WaitUntil = (promise: Promise<unknown>) => void;

/** Admin requests after which EmDash has purged public pages. */
export function changesPublishedContent(
  method: string,
  pathname: string
): boolean {
  if (method === "POST") return PUBLISH_PATH.test(pathname);

  return method === "DELETE" && ENTRY_PATH.test(pathname);
}

/** Render the main pages and featured content again once a purge has gone out. */
export function warmAfterPublish(
  origin: string,
  waitUntil: WaitUntil | undefined
): void {
  // Without waitUntil the function can freeze as soon as it responds.
  if (!waitUntil) return;

  const run = async (): Promise<void> => {
    try {
      await new Promise((resolve) => setTimeout(resolve, PURGE_SETTLE_MS));

      const result = await warmPaths({
        origin,
        paths: await collectWarmPaths(origin),
        budgetMs: PUBLISH_WARM_BUDGET_MS,
      });

      console.log("[warm-cache] After publish:", JSON.stringify(result));
    } catch (error) {
      console.error("[warm-cache] After publish failed:", error);
    }
  };

  waitUntil(run());
}
