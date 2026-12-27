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
const WARM_CONCURRENCY = 6;

/** Netlify starts refusing requests from one client at about 12 a second. */
const REQUEST_INTERVAL_MS = 150;
const REFUSED_WAIT_MS = 5_000;
const MAX_ATTEMPTS = 3;

const USER_AGENT = "nickytdotco-cache-warmer";

export interface WarmOptions {
  /** Origin to request. Sitemap URLs are rewritten to it. */
  origin: string;
  paths: string[];
  /** Stop starting new requests after this long. */
  budgetMs: number;
  fetchImpl?: typeof fetch;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

export interface WarmResult {
  warmed: number;
  /** Path and reason, e.g. `/blog/ (500)`. */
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

  const publicPages = pages
    .flat()
    .filter((path) => !path.startsWith("/_emdash/"));

  return [...new Set([...KEY_PATHS, ...publicPages])];
}

/**
 * Request each path so the CDN stores a fresh copy before a visitor asks.
 * A page that is already cached costs one cache hit.
 */
export async function warmPaths(options: WarmOptions): Promise<WarmResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now;

  const sleep =
    options.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  const deadline = now() + options.budgetMs;

  const queue = [...new Set(options.paths)].map((path) => ({
    path,
    attempt: 1,
  }));

  const failed: string[] = [];
  let warmed = 0;
  let nextStart = now();

  /** Space out requests across all workers. */
  const waitForTurn = async (): Promise<void> => {
    const start = Math.max(nextStart, now());
    nextStart = start + REQUEST_INTERVAL_MS;
    await sleep(start - now());
  };

  const worker = async (): Promise<void> => {
    while (queue.length > 0 && now() < deadline) {
      const job = queue.shift();

      if (!job) return;

      await waitForTurn();

      try {
        const response = await fetchImpl(new URL(job.path, options.origin), {
          headers: { "user-agent": USER_AGENT },
        });

        // Read the whole body so the CDN has a complete response to store.
        await response.arrayBuffer();

        if (response.ok) {
          warmed += 1;
        } else if (response.status === 429 && job.attempt < MAX_ATTEMPTS) {
          nextStart = Math.max(nextStart, now() + REFUSED_WAIT_MS);
          queue.push({ path: job.path, attempt: job.attempt + 1 });
        } else {
          failed.push(`${job.path} (${response.status})`);
        }
      } catch (error) {
        const reason = error instanceof Error ? error.message : "unknown error";
        failed.push(`${job.path} (${reason})`);
      }
    }
  };

  await Promise.all(Array.from({ length: WARM_CONCURRENCY }, worker));

  return { warmed, failed, skipped: queue.length };
}
