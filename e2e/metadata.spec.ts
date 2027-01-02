import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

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

for (const { path, title, section } of [
  {
    path: "/",
    title: "Software engineer. Developer advocate. Open source builder.",
    section: "Nick Taylor",
  },
  {
    path: "/about/",
    title: "About Nick Taylor (@nickytonline)",
    section: "About",
  },
  {
    path: "/projects/",
    title: "Open source projects and web experiments",
    section: "Projects",
  },
  {
    path: "/blog/",
    title: "Blog on web development, AI and developer tools",
    section: "Blog",
  },
  {
    path: "/mcp/",
    title: "Model Context Protocol (MCP) tutorials, servers and apps",
    section: "MCP",
  },
  {
    path: "/speaking/",
    title: "Book Nick Taylor for a talk or guest appearance",
    section: "Speaking",
  },
  {
    path: "/watch/",
    title: "Livestreams, demos and conference talks",
    section: "Watch",
  },
  {
    path: tutorial,
    title:
      "Build Your First (or Next) MCP Server with the TypeScript MCP Template",
    section: "Blog",
  },
  {
    path: talk,
    title: "Bring Your Stream Overlays to Life with Web Tech",
    section: "Talks",
  },
  { path: video, title: "How People AI Vol. 4", section: "Watch" },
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

    // The generated card wins over CMS SEO images, covers and thumbnails.
    const ogImage = page.locator('meta[property="og:image"]');
    const twitterImage = page.locator('meta[name="twitter:image"]');
    await expect(ogImage).toHaveCount(1);
    await expect(twitterImage).toHaveCount(1);
    await expect(ogImage).toHaveAttribute(
      "content",
      /^https:\/\/www\.nickyt\.co\/og\.png\?/
    );
    const imageUrl = (await ogImage.getAttribute("content"))!;
    const parameters = new URL(imageUrl).searchParams;
    expect(parameters.get("title")).toBe(title);
    expect(parameters.get("section")).toBe(section);
    expect(parameters.get("sig")).toMatch(/^[a-f\d]{128}$/);
    await expect(twitterImage).toHaveAttribute("content", imageUrl);
    await expect(
      page.locator('meta[property="og:image:width"]')
    ).toHaveAttribute("content", "1200");
    await expect(
      page.locator('meta[property="og:image:height"]')
    ).toHaveAttribute("content", "630");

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
      expect(data.find((item) => item["@type"] === "BlogPosting")?.image).toBe(
        imageUrl
      );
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

test("the generated card endpoint serves a PNG from the production bundle", async ({
  request,
  page,
}) => {
  await page.goto("/about/", { waitUntil: "domcontentloaded" });
  const card = new URL(
    (await page.locator('meta[property="og:image"]').getAttribute("content"))!
  );
  const response = await request.get(card.pathname + card.search);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("image/png");
  const png = await response.body();
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  expect(png.readUInt32BE(16)).toBe(1200);
  expect(png.readUInt32BE(20)).toBe(630);

  // A broken renderer must not make this test pass by returning the fallback.
  const fallback = await readFile(
    new URL("../src/assets/social-card-fallback.png", import.meta.url)
  );
  expect(png.equals(fallback)).toBe(false);

  // A warm valid card must not let unsigned/modified requests bypass validation.
  card.searchParams.delete("sig");
  const unsigned = await request.get(card.pathname + card.search);
  expect(unsigned.status()).toBe(403);
  expect(unsigned.headers()["cache-control"]).toContain("no-store");
});
