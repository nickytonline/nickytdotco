import { describe, expect, it, vi } from "vitest";
import { changesPublishedContent } from "./warmAfterPublish";
import {
  collectWarmPaths,
  featuredPaths,
  KEY_PATHS,
  recentPaths,
  warmPaths,
} from "./warmCache";

const ORIGIN = "https://preview.example";

function fakeFetch(respond: (path: string) => Response) {
  return vi.fn<typeof fetch>(async (input) => {
    const url = new URL(String(input));
    expect(url.origin).toBe(ORIGIN);

    return respond(url.pathname);
  });
}

describe("featuredPaths", () => {
  it("keeps site pages and skips files, other sites and the admin", () => {
    const html = `
      <a href="/blog/one/">One</a>
      <a href="/talks/two/?ref=home#slides">Two</a>
      <link href="/feed.xml">
      <a href="/_emdash/admin/">Admin</a>
      <a href="//cdn.example/three/">Three</a>
      <a href="https://github.com/nickytonline/">GitHub</a>`;

    expect(featuredPaths(html)).toEqual(["/blog/one/", "/talks/two/"]);
  });

  it("stops at a page's full archive", () => {
    const html = `<a href="/blog/start-here/"></a>
      <section data-full-archive><a href="/blog/from-2015/"></a></section>`;

    expect(featuredPaths(html)).toEqual(["/blog/start-here/"]);
  });
});

describe("recentPaths", () => {
  const since = new Date("2026-06-27T00:00:00Z");

  it("keeps feed items published since the date", () => {
    const xml = `
      <channel><link>https://www.nickyt.co/</link>
      <item><title>New</title><link>https://www.nickyt.co/blog/new/</link>
        <pubDate>Fri, 04 Dec 2026 15:00:00 GMT</pubDate></item>
      <item><title>Old</title><link>https://www.nickyt.co/blog/old/</link>
        <pubDate>Sun, 12 Mar 2017 20:22:41 GMT</pubDate></item></channel>`;

    expect(recentPaths(xml, since)).toEqual(["/blog/new/"]);
  });

  it("keeps sitemap pages since the date and skips undated ones", () => {
    const xml = `
      <url><loc>https://www.nickyt.co/talks/new/</loc>
        <lastmod>2026-11-26T23:00:00.000Z</lastmod></url>
      <url><loc>https://www.nickyt.co/talks/old/</loc>
        <lastmod>2024-02-21T00:00:00.000Z</lastmod></url>
      <url><loc>https://www.nickyt.co/talks/undated/</loc></url>`;

    expect(recentPaths(xml, since)).toEqual(["/talks/new/"]);
  });
});

describe("collectWarmPaths", () => {
  it("adds content from the last six months after featured content", async () => {
    const entry = (path: string, date: string) =>
      `<url><loc>https://www.nickyt.co${path}</loc><lastmod>${date}</lastmod></url>`;

    const paths = await collectWarmPaths(
      ORIGIN,
      fakeFetch((path) => {
        if (path === "/") return new Response('<a href="/blog/featured/"></a>');

        return new Response(
          path === "/talks-sitemap.xml"
            ? entry("/talks/recent/", "2026-07-01T00:00:00Z") +
                entry("/talks/old/", "2026-06-01T00:00:00Z")
            : ""
        );
      }),
      new Date("2026-12-27T12:00:00Z")
    );

    expect(paths).toEqual([...KEY_PATHS, "/blog/featured/", "/talks/recent/"]);
  });

  it("lists main pages first, then what they feature, once each", async () => {
    const paths = await collectWarmPaths(
      ORIGIN,
      fakeFetch(
        () => new Response('<a href="/blog/"></a><a href="/blog/one/"></a>')
      )
    );

    expect(paths).toEqual([...KEY_PATHS, "/blog/one/"]);
  });

  it("still returns the main pages when a page fails", async () => {
    const paths = await collectWarmPaths(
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
