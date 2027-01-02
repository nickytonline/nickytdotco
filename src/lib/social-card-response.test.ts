import { readFile } from "node:fs/promises";
import { createContext } from "astro/middleware";
import { expect, it, vi } from "vitest";
import { createSocialCardHandler } from "./social-card-response";
import { renderSocialCard } from "./social-card";
import { setPageCacheKey } from "../utils/cache-key";
import { socialImageUrl } from "../utils/social-image";

const secret = "ab".repeat(64);

it.each([
  `title=${"a".repeat(241)}`,
  `section=${"a".repeat(41)}`,
  `v=${"a".repeat(17)}`,
  "title=First&title=Second",
  "section=Blog&section=Talks",
  "v=1&v=2",
  "sig=first&sig=second",
  `unused=${"a".repeat(4096)}`,
])(
  "rejects invalid requests without invoking the renderer: %s",
  async (query) => {
    const renderer = vi.fn(async () => new Uint8Array());
    const handler = createSocialCardHandler(secret, renderer);

    const context = createContext({
      defaultLocale: "en",
      request: new Request(`https://www.nickyt.co/og.png?${query}`),
    });

    const response = await handler(context);

    expect(response.status).toBe(400);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Netlify-CDN-Cache-Control")).toBe("no-store");
    expect(renderer).not.toHaveBeenCalled();
  }
);

it("passes URL-like markup as text, never as a remote image source", async () => {
  const renderer = vi.fn(async () => new Uint8Array());
  const handler = createSocialCardHandler(secret, renderer);
  const title = '<img src="http://169.254.169.254/latest/meta-data/">';
  const url = socialImageUrl(title, "/blog/", secret);

  const context = createContext({
    defaultLocale: "en",
    request: new Request(url),
  });

  await handler(context);

  expect(renderer).toHaveBeenCalledWith(title, "Blog");
});

it("returns the bundled PNG on failure and permits a subsequent render to recover", async () => {
  const failure = new Error("Renderer unavailable");
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  let fail = true;

  const handler = createSocialCardHandler(secret, async (title, section) => {
    if (fail) throw failure;

    return renderSocialCard(title, section);
  });

  const context = createContext({
    defaultLocale: "en",
    request: new Request(socialImageUrl("Uses", "/uses/", secret)),
  });

  try {
    const response = await handler(context);
    setPageCacheKey("/og.png", response.headers);
    const png = Buffer.from(await response.arrayBuffer());

    const expected = await readFile(
      new URL("../assets/social-card-fallback.png", import.meta.url)
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=60");
    expect(response.headers.get("Netlify-CDN-Cache-Control")).toBe(
      "public, s-maxage=60"
    );
    expect(response.headers.get("Netlify-Vary")).toBe(
      "query=title|section|v|sig"
    );
    expect(png.equals(expected)).toBe(true);
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining("serving branded fallback"),
      failure
    );

    fail = false;
    const recovered = await handler(context);
    expect(recovered.status).toBe(200);
    expect(recovered.headers.get("Netlify-CDN-Cache-Control")).toContain(
      "durable, s-maxage=31536000"
    );
    expect(Buffer.from(await recovered.arrayBuffer()).equals(expected)).toBe(
      false
    );
  } finally {
    log.mockRestore();
  }
});

it.each(["missing", "tampered", "wrong-key"])(
  "rejects %s signatures before rendering",
  async (kind) => {
    const url = new URL(
      socialImageUrl(
        "Uses",
        "/uses/",
        kind === "wrong-key" ? "cd".repeat(64) : secret
      )
    );

    if (kind === "missing") url.searchParams.delete("sig");

    if (kind === "tampered") url.searchParams.set("title", "Forged title");

    const renderer = vi.fn(async () => new Uint8Array());
    const handler = createSocialCardHandler(secret, renderer);

    const context = createContext({
      defaultLocale: "en",
      request: new Request(url),
    });

    const response = await handler(context);

    expect(response.status).toBe(403);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Netlify-CDN-Cache-Control")).toBe("no-store");
    expect(renderer).not.toHaveBeenCalled();
  }
);
