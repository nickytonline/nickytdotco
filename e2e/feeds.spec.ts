import { test, expect } from "@playwright/test";

test.describe("machine-readable endpoints", () => {
  test("feed.xml is a valid RSS feed", async ({ request }) => {
    const response = await request.get("/feed.xml");
    expect(response.ok()).toBeTruthy();
    expect(response.headers()["content-type"]).toContain("xml");

    const body = await response.text();
    expect(body).toContain("<rss");
    expect(body).toContain("<item>");
  });

  test("stream-schedule-feed.xml responds successfully", async ({
    request,
  }) => {
    const response = await request.get("/stream-schedule-feed.xml");
    expect(response.ok()).toBeTruthy();
    expect(response.headers()["content-type"]).toContain("xml");
  });

  test("sitemap-index.xml and sitemap-0.xml are reachable", async ({
    request,
  }) => {
    const index = await request.get("/sitemap-index.xml");
    expect(index.ok()).toBeTruthy();
    expect(await index.text()).toContain("<sitemapindex");

    const sitemap = await request.get("/sitemap-0.xml");
    expect(sitemap.ok()).toBeTruthy();
    expect(await sitemap.text()).toContain("<urlset");
  });

  // EmDash renders these. Its URLs only end in a slash because of
  // withTrailingSlashUrls in astro.config.mjs, and a collection is only listed
  // while SEO is turned on for it in the admin.
  for (const { collection, path } of [
    { collection: "posts", path: "blog" },
    { collection: "talks", path: "talks" },
    { collection: "guests", path: "guests" },
    { collection: "livestreams", path: "videos" },
  ]) {
    test(`the ${collection} sitemap lists pages with a trailing slash`, async ({
      request,
    }) => {
      const index = await request.get("/sitemap-index.xml");
      expect(await index.text()).toContain(
        `https://www.nickyt.co/sitemap-${collection}.xml`
      );

      const sitemap = await request.get(`/sitemap-${collection}.xml`);
      expect(sitemap.ok()).toBeTruthy();
      expect(sitemap.headers()["content-type"]).toContain("xml");

      // Deploy previews list their own host.
      const paths = [
        ...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g),
      ].map((match) => new URL(match[1]).pathname);

      expect(paths.length).toBeGreaterThan(0);
      expect(
        paths.filter(
          (pathname) => !new RegExp(`^/${path}/[^/]+/$`).test(pathname)
        )
      ).toEqual([]);

      // Guests have no page that lists them all.
      if (collection === "guests") return;

      const listing = await request.get(`/${path}/`);
      expect(listing.ok()).toBeTruthy();

      const linked = [
        ...(await listing.text()).matchAll(
          new RegExp(`href="(/${path}/[a-z0-9-]+)/?"`, "g")
        ),
      ].map((match) => `${match[1]}/`);

      expect(new Set(paths)).toEqual(new Set(linked));
    });
  }

  for (const { from, to } of [
    { from: "/talks-sitemap.xml", to: "/sitemap-talks.xml" },
    { from: "/videos-sitemap.xml", to: "/sitemap-livestreams.xml" },
  ]) {
    test(`${from} redirects to ${to}`, async ({ request }) => {
      const response = await request.get(from, { maxRedirects: 0 });

      expect(response.status()).toBe(301);
      expect(
        new URL(response.headers()["location"], "https://x").pathname
      ).toBe(to);
    });
  }

  test("sitemap.xml redirects to the sitemap index", async ({ request }) => {
    const response = await request.get("/sitemap.xml", { maxRedirects: 0 });

    expect(response.status()).toBe(301);
    expect(response.headers()["location"]).toMatch(/\/sitemap-index\.xml$/);
  });

  test("robots.txt allows public crawling, disallows EmDash auth/admin, and references the sitemap", async ({
    request,
  }) => {
    const response = await request.get("/robots.txt");
    expect(response.ok()).toBeTruthy();
    const body = await response.text();
    expect(body).toContain("User-agent: *");
    expect(body).toContain("Allow: /");
    expect(body).toContain("Disallow: /_emdash/api/auth/");
    expect(body).toContain("Disallow: /_emdash/admin/");
    expect(body).toContain("Disallow: /admin");
    expect(body).not.toContain("Disallow: /_emdash/\n");
    expect(body).toContain("Sitemap:");
  });

  test("llms.txt is reachable and describes the site", async ({ request }) => {
    const response = await request.get("/llms.txt");
    expect(response.ok()).toBeTruthy();
    const body = await response.text();
    expect(body).toContain("Nick Taylor (@nickytonline)");
    expect(body).toContain("[Projects](https://www.nickyt.co/projects/)");
    expect(body).toContain("[Speaking](https://www.nickyt.co/speaking/)");
    expect(body).toContain(
      "[Livestream archive](https://www.nickyt.co/videos/)"
    );
  });
});
