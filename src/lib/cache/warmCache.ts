/** Pages most visitors land on. Warmed first, before the sitemap. */
export const KEY_PATHS = [
  "/",
  "/blog/",
  "/watch/",
  "/videos/",
  "/talks/",
  "/speaking/",
  "/projects/",
  "/newsletter/",
  "/tags/",
  "/mcp/",
  "/feed.xml",
];

const SITEMAP_INDEX_PATH = "/sitemap-index.xml";
const WARM_CONCURRENCY = 8;
const USER_AGENT = "nickytdotco-cache-warmer";

export interface WarmOptions {
  /** Origin to request. Sitemap URLs are rewritten to it. */
  origin: string;
  paths: string[];
  /** Stop starting new requests after this long. */
  budgetMs: number;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

export interface WarmResult {
  warmed: number;
  failed: string[];
  skipped: number;
}

/** Paths of every `<loc>` in a sitemap or sitemap index. */
export function sitemapPaths(xml: string): string[] {
  return [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].flatMap((match) =>
    URL.canParse(match[1]) ? [new URL(match[1]).pathname] : []
  );
}

/** Key pages first, then everything else the sitemaps list. */
export async function collectSitePaths(
  origin: string,
  fetchImpl: typeof fetch = fetch
): Promise<string[]> {
  const read = async (path: string): Promise<string[]> => {
    try {
      const response = await fetchImpl(new URL(path, origin), {
        headers: { "user-agent": USER_AGENT },
      });

      return response.ok ? sitemapPaths(await response.text()) : [];
    } catch (error) {
      console.error(`[warm-cache] Could not read ${path}:`, error);

      return [];
    }
  };

  const sitemaps = await read(SITEMAP_INDEX_PATH);
  const pages = await Promise.all(sitemaps.map(read));

  return [...new Set([...KEY_PATHS, ...pages.flat()])];
}

/**
 * Request each path so the CDN stores a fresh copy before a visitor asks.
 * A page that is already cached costs one cache hit.
 */
export async function warmPaths(options: WarmOptions): Promise<WarmResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now;
  const deadline = now() + options.budgetMs;
  const queue = [...new Set(options.paths)];
  const failed: string[] = [];
  let warmed = 0;

  const worker = async (): Promise<void> => {
    while (queue.length > 0 && now() < deadline) {
      const path = queue.shift();

      if (path === undefined) return;

      try {
        const response = await fetchImpl(new URL(path, options.origin), {
          headers: { "user-agent": USER_AGENT },
        });

        // Read the whole body so the CDN has a complete response to store.
        await response.arrayBuffer();

        if (response.ok) warmed += 1;
        else failed.push(path);
      } catch {
        failed.push(path);
      }
    }
  };

  await Promise.all(Array.from({ length: WARM_CONCURRENCY }, worker));

  return { warmed, failed, skipped: queue.length };
}
