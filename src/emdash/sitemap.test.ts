import { describe, expect, it } from "vitest";
import { renderTagSitemap } from "./sitemap.ts";

const site = new URL("https://www.nickyt.co");

describe("renderTagSitemap", () => {
  it("normalizes, de-duplicates and sorts tag slugs", () => {
    const xml = renderTagSitemap(
      ["MCP", "mcp", "Zero Trust", " ", "webdev", "Web Development"],
      site
    );

    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
      (match) => match[1]
    );

    expect(locs).toEqual([
      "https://www.nickyt.co/tags/mcp/",
      "https://www.nickyt.co/tags/webdevelopment/",
      "https://www.nickyt.co/tags/zerotrust/",
    ]);
  });
});
