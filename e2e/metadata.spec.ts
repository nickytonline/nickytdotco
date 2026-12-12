import { expect, test } from "@playwright/test";

// Inspect what crawlers and readers receive before any client-side scripts run.
test.use({ javaScriptEnabled: false });

const origin = "https://www.nickyt.co";
const person = {
  "@type": "Person",
  "@id": origin + "/#person",
  name: "Nick Taylor",
  url: origin + "/about/",
};

const tutorial =
  "/blog/build-your-first-or-next-mcp-server-with-the-typescript-mcp-template/";
const talk =
  "/talks/bring-your-stream-overlays-to-life-with-web-tech-pixelpalooza-2025/";
const video = "/videos/how-people-ai-vol-4-multiple-guests/";

for (const path of [
  "/",
  "/about/",
  "/projects/",
  "/blog/",
  "/mcp/",
  "/speaking/",
  "/watch/",
  tutorial,
  talk,
  video,
]) {
  test(`publishes consistent metadata without JavaScript on ${path}`, async ({
    page,
  }) => {
    const response = await page.goto(path + "?utm_source=test", {
      waitUntil: "domcontentloaded",
    });
    expect(response?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page).toHaveTitle(/Nick Taylor/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /\S/
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      origin + path
    );
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      "content",
      origin + path
    );

    const blocks = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    const data = blocks.map((text) => JSON.parse(text));
    for (const item of data) {
      expect(item["@context"]).toBe("https://schema.org");
      if (item["@type"] === "BreadcrumbList") {
        expect(item.itemListElement.length).toBeGreaterThanOrEqual(2);
      }
    }

    if (path === "/")
      expect(data).toContainEqual(expect.objectContaining(person));
    if (path === "/about/") {
      expect(
        data.find((item) => item["@type"] === "ProfilePage")?.mainEntity
      ).toMatchObject(person);
    }
    if (path === tutorial) {
      await expect(page.locator('article a[rel="author"]')).toHaveAttribute(
        "href",
        "/about/"
      );
      expect(
        data.find((item) => item["@type"] === "BlogPosting")?.author
      ).toMatchObject(person);
    }
    if (path === talk) {
      const event = data.find((item) => item["@type"] === "Event");
      expect(event?.performer).toMatchObject(person);
      expect(event).not.toHaveProperty("eventStatus");
    }
    if (path === video) {
      expect(
        data.find((item) => item["@type"] === "VideoObject")?.author
      ).toMatchObject(person);
    }
    if (path === "/projects/") {
      const items = data.find((item) => item["@type"] === "CollectionPage")
        ?.mainEntity.itemListElement;
      const names = await page.locator("main article h2 a").allTextContents();
      expect(names.length).toBeGreaterThan(0);
      expect(items.map((item: { name: string }) => item.name)).toEqual(
        names.map((name) => name.trim())
      );
    }
  });
}
