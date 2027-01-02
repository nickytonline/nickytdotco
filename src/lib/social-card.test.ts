import { describe, expect, it } from "vitest";
import { layoutSocialCard, renderSocialCard } from "./social-card";
import {
  normalizeSocialText,
  socialImageUrl,
  SOCIAL_IMAGE_TITLE_LIMIT,
} from "../utils/social-image";
import { setPageCacheKey } from "../utils/cache-key";
import { createSocialCardHandler } from "./social-card-response";
import { createContext } from "astro/middleware";

const secret = "ab".repeat(64);

describe("social cards", () => {
  it.each([
    "Uses",
    "My 2026 Year in Review",
    "Open PRs, Don't Merge Them: Fine-Grained Authorization for Hosted MCP Servers You Don't Own",
    "A practical guide to building accessible, secure web applications with TypeScript, React, and the Model Context Protocol — lessons learned from shipping open source tools and working with developer communities around the world",
    "W".repeat(SOCIAL_IMAGE_TITLE_LIMIT),
    "Montréal, café & TypeScript: <script>alert('hello')</script>",
  ])("fits the full headline: %s", async (title) => {
    const card = await layoutSocialCard(title, "Blog");

    expect(card.titleHeight).toBeGreaterThan(0);
    expect(card.titleHeight).toBeLessThanOrEqual(314);
    expect(card.titleWidth).toBeLessThanOrEqual(700);
    expect(card.svg).not.toContain("<script>");
  });

  it("keeps short headlines large and scales long ones down", async () => {
    const short = await layoutSocialCard("Uses", "Uses");
    const long = await layoutSocialCard("W".repeat(240), "Blog");

    expect(short.fontSize).toBe(112);
    expect(long.fontSize).toBeLessThan(short.fontSize);
  });

  it("renders a real 1200×630 PNG", async () => {
    const png = Buffer.from(await renderSocialCard("Hello, Montréal!", "Blog"));

    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
  });

  it("draws distinct extended Latin glyphs rather than the same missing-glyph box", async () => {
    await expect(
      layoutSocialCard("Matija Šošić, Łukasz & Nguyễn", "Guests")
    ).resolves.toHaveProperty("svg");

    const glyphs = await Promise.all(
      ["Š", "Ć", "Ł", "Ễ"].map(async (glyph) =>
        Buffer.from(await renderSocialCard(glyph, "Guests")).toString("base64")
      )
    );

    // Missing glyphs previously all rendered as the same .notdef outline.
    expect(new Set(glyphs).size).toBe(4);
  });

  it.each(["你好", "Hello 😀"])(
    "rejects unsupported glyphs so the handler serves the fallback: %s",
    async (title) => {
      await expect(layoutSocialCard(title, "Blog")).rejects.toThrow(
        "unsupported characters"
      );
    }
  );

  it("encodes title punctuation without turning it into query parameters", () => {
    const title = "MCP & OAuth? A guide #1 | Nick Taylor's Talks";
    const url = new URL(socialImageUrl(title, "/talks/mcp/", secret));

    expect(url.origin).toBe("https://www.nickyt.co");
    expect(url.pathname).toBe("/og.png");
    expect(url.searchParams.get("title")).toBe("MCP & OAuth? A guide #1");
    expect(url.searchParams.get("section")).toBe("Talks");
    expect([...url.searchParams.keys()]).toEqual([
      "v",
      "title",
      "section",
      "sig",
    ]);
    expect(url.searchParams.get("sig")).toMatch(/^[a-f\d]{128}$/);
  });

  it("bounds input without splitting Unicode surrogate pairs", () => {
    expect(normalizeSocialText("  Hello\n Montréal  ", 40)).toBe(
      "Hello Montréal"
    );
    expect(normalizeSocialText("😀".repeat(10), 5)).toBe("😀😀😀😀…");
  });

  it("serves PNGs with a cache key that distinguishes different cards", async () => {
    const context = createContext({
      defaultLocale: "en",
      request: new Request(socialImageUrl("Uses", "/uses/", secret)),
    });

    const response = await createSocialCardHandler(secret)(context);
    setPageCacheKey("/og.png", response.headers);

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");
    expect(response.headers.get("Netlify-Vary")).toBe(
      "query=title|section|v|sig"
    );
    expect(response.headers.get("Netlify-CDN-Cache-Control")).toContain(
      "durable"
    );
  });
});
