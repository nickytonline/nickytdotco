/** Pages most visitors land on. Warmed first, before featured content. */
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
  "/tags/talks/",
  "/mcp/",
  "/zero-trust-security/",
  "/feed.xml",
];

/** Main pages that link to featured and recent content. */
const FEATURE_PATHS = ["/", "/blog/", "/watch/", "/speaking/", "/mcp/"];

/** Lists every post and video with the date it was published. */
const FEED_PATH = "/feed.xml";

/** Lists every talk, newest first. */
const TALKS_PATH = "/talks/";

const RECENT_TALKS = 10;

const RECENT_MONTHS = 6;

/** Marks where a page stops featuring content and starts listing all of it. */
const ARCHIVE_MARKER = "data-full-archive";

const WARM_CONCURRENCY = 6;

/** Netlify starts refusing requests from one client at about 12 a second. */
const REQUEST_INTERVAL_MS = 150;
const REFUSED_WAIT_MS = 5_000;
const MAX_ATTEMPTS = 3;

const USER_AGENT = "nickytdotco-cache-warmer";

export interface WarmOptions {
  /** Origin to request. */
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

/** Site pages a page links to, up to its full archive if it has one. */
export function featuredPaths(html: string): string[] {
  const [featured] = html.split(ARCHIVE_MARKER);

  return [...featured.matchAll(/href="(\/[^"?#]*)/g)].flatMap(([, path]) =>
    path.endsWith("/") && !/^\/[/_]/.test(path) ? [path] : []
  );
}

/** The newest talks linked from the talks page. */
export function newestTalkPaths(html: string): string[] {
  const talks = featuredPaths(html).filter((path) =>
    /^\/talks\/[^/]+\/$/.test(path)
  );

  return [...new Set(talks)].slice(0, RECENT_TALKS);
}

/** Pages in an RSS feed published on or after `since`. */
export function recentPaths(xml: string, since: Date): string[] {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].flatMap(([, entry]) => {
    const link = entry.match(/<link>([^<]+)</)?.[1];
    const date = entry.match(/<pubDate>([^<]+)</)?.[1];

    return link && date && new Date(date) >= since
      ? [new URL(link).pathname]
      : [];
  });
}

function recentSince(now: Date): Date {
  const since = new Date(now);
  since.setUTCMonth(since.getUTCMonth() - RECENT_MONTHS);

  return since;
}

/**
 * Main pages first, then the content they feature, then posts and videos from
 * the last six months and the newest talks. Reading the live pages keeps the list in step with
 * what the site features and publishes.
 */
export async function collectWarmPaths(
  origin: string,
  fetchImpl: typeof fetch = fetch,
  now: Date = new Date()
): Promise<string[]> {
  const read = async (
    path: string,
    toPaths: (body: string) => string[]
  ): Promise<string[]> => {
    try {
      const response = await fetchImpl(new URL(path, origin), {
        headers: { "user-agent": USER_AGENT },
      });

      return response.ok ? toPaths(await response.text()) : [];
    } catch (error) {
      console.error(`[warm-cache] Could not read ${path}:`, error);

      return [];
    }
  };

  const since = recentSince(now);

  const found = await Promise.all([
    ...FEATURE_PATHS.map((path) => read(path, featuredPaths)),
    read(FEED_PATH, (xml) => recentPaths(xml, since)),
    read(TALKS_PATH, newestTalkPaths),
  ]);

  return [...new Set([...KEY_PATHS, ...found.flat()])];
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
