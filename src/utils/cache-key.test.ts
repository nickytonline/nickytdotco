import { describe, expect, it } from "vitest";
import { setPageCacheKey } from "./cache-key";

function varyFor(pathname: string, headers = new Headers()): string | null {
  setPageCacheKey(pathname, headers);

  return headers.get("Netlify-Vary");
}

describe("setPageCacheKey", () => {
  it("keeps only the EmDash draft parameters in a page's cache key", () => {
    expect(varyFor("/blog/what-is-deno/")).toBe("query=_preview|_edit");
  });

  it.each([
    "/_emdash/api/content/posts",
    "/api/webmcp/talks",
    "/_image",
    "/_server-islands/Example",
  ])("leaves the full query string in the key for %s", (pathname) => {
    expect(varyFor(pathname)).toBeNull();
  });

  it("keeps a key the route chose", () => {
    const headers = new Headers({ "Netlify-Vary": "query=q|limit" });
    expect(varyFor("/custom/", headers)).toBe("query=q|limit");
  });
});
