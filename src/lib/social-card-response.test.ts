import { readFile } from "node:fs/promises";
import { createContext } from "astro/middleware";
import { expect, it, vi } from "vitest";
import { createSocialCardHandler } from "./social-card-response";
import { renderSocialCard } from "./social-card";
import { setPageCacheKey } from "../utils/cache-key";

it("returns the bundled PNG on failure and permits a subsequent render to recover", async () => {
  const failure = new Error("Renderer unavailable");
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  let fail = true;

  const handler = createSocialCardHandler(async (title, section) => {
    if (fail) throw failure;

    return renderSocialCard(title, section);
  });

  const context = createContext({
    defaultLocale: "en",
    request: new Request(
      "https://www.nickyt.co/og.png?title=Uses&section=Uses&v=1"
    ),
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
    expect(response.headers.get("Netlify-Vary")).toBe("query=title|section|v");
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
