import { describe, expect, it, vi } from "vitest";
import { changesPublishedContent } from "./warmAfterPublish";
import { collectSitePaths, KEY_PATHS, warmPaths } from "./warmCache";

const ORIGIN = "https://preview.example";

function fakeFetch(respond: (path: string) => Response) {
  return vi.fn<typeof fetch>(async (input) => {
    const url = new URL(String(input));
    expect(url.origin).toBe(ORIGIN);

    return respond(url.pathname);
  });
}

describe("collectSitePaths", () => {
  it("lists key pages first and moves sitemap URLs to the deploy's origin", async () => {
    const files = new Map([
      [
        "/sitemap-index.xml",
        "<sitemap><loc>https://www.nickyt.co/sitemap-posts.xml</loc></sitemap>",
      ],
      [
        "/sitemap-posts.xml",
        "<url><loc>https://www.nickyt.co/blog/</loc></url><url><loc>https://www.nickyt.co/blog/one/</loc></url><url><loc>https://www.nickyt.co/_emdash/admin/</loc></url>",
      ],
    ]);

    const paths = await collectSitePaths(
      ORIGIN,
      fakeFetch((path) => new Response(files.get(path)))
    );

    expect(paths).toEqual([...KEY_PATHS, "/blog/one/"]);
  });

  it("still returns the key pages when the sitemap is down", async () => {
    const paths = await collectSitePaths(
      ORIGIN,
      fakeFetch(() => new Response(null, { status: 503 }))
    );

    expect(paths).toEqual(KEY_PATHS);
  });
});

describe("warmPaths", () => {
  it("requests each path once and reports failures", async () => {
    const fetchImpl = fakeFetch(
      (path) => new Response("", { status: path === "/bad/" ? 500 : 200 })
    );

    const result = await warmPaths({
      origin: ORIGIN,
      paths: ["/", "/", "/bad/"],
      budgetMs: 1_000,
      fetchImpl,
    });

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(result).toEqual({ warmed: 1, failed: ["/bad/ (500)"], skipped: 0 });
  });

  it("retries a page Netlify refused to serve", async () => {
    let refusals = 1;

    const fetchImpl = fakeFetch(() => {
      refusals -= 1;

      return new Response("", { status: refusals >= 0 ? 429 : 200 });
    });

    const result = await warmPaths({
      origin: ORIGIN,
      paths: ["/"],
      budgetMs: 1_000,
      fetchImpl,
      sleep: async () => {},
    });

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(result).toEqual({ warmed: 1, failed: [], skipped: 0 });
  });

  it("starts nothing once the time budget is spent", async () => {
    const fetchImpl = fakeFetch(() => new Response(""));

    const result = await warmPaths({
      origin: ORIGIN,
      paths: ["/", "/blog/"],
      budgetMs: 0,
      fetchImpl,
    });

    expect(fetchImpl).not.toHaveBeenCalled();
    expect(result.skipped).toBe(2);
  });
});

describe("changesPublishedContent", () => {
  it.each([
    ["POST", "/_emdash/api/content/posts/01POST/publish"],
    ["POST", "/_emdash/api/content/guests/01GUEST/unpublish"],
    ["DELETE", "/_emdash/api/content/posts/01POST"],
  ])("matches %s %s", (method, path) => {
    expect(changesPublishedContent(method, path)).toBe(true);
  });

  it.each([
    ["PUT", "/_emdash/api/content/posts/01POST"],
    ["POST", "/_emdash/api/content/posts"],
    ["POST", "/api/emdash-scheduled"],
  ])("ignores %s %s", (method, path) => {
    expect(changesPublishedContent(method, path)).toBe(false);
  });
});
