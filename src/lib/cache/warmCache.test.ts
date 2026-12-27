import { describe, expect, it, vi } from "vitest";
import { changesPublishedContent } from "./warmAfterPublish";
import {
  collectWarmPaths,
  featuredPaths,
  KEY_PATHS,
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

describe("collectWarmPaths", () => {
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
