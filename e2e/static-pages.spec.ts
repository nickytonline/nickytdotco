import { test, expect } from "@playwright/test";

test.describe("about page", () => {
  test("renders bio content and a book-me-to-speak link", async ({ page }) => {
    await page.goto("/about");

    await expect(
      page.getByRole("heading", { level: 1, name: "About" })
    ).toBeVisible();
    await expect(
      page.getByRole("img", {
        name: "Nick Taylor at a desk in a 1980s-style lab with a Commodore 64",
      })
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Speaking inquiries" })
    ).toHaveAttribute("href", /^mailto:nick@nickyt\.co/);
  });
});

test.describe("shared metadata", () => {
  test("uses the brand name for Open Graph site metadata", async ({ page }) => {
    await page.goto("/mcp");

    await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute(
      "content",
      "Nick Taylor"
    );
  });
});

test.describe("projects page", () => {
  test("lists curated projects with links to GitHub", async ({ page }) => {
    await page.goto("/projects");

    await expect(
      page.getByRole("heading", { level: 1, name: "Projects" })
    ).toBeVisible();

    const cards = page.locator("main article");
    await expect(cards).toHaveCount(6);
    await expect(cards.locator('svg[aria-hidden="true"]')).toHaveCount(6);
    await expect(
      cards.getByRole("link", { name: "How I built it" })
    ).toHaveAttribute(
      "href",
      "/blog/i-built-an-agentic-video-editor-without-reading-the-code/"
    );
    await expect(
      cards.getByRole("link", { name: "Assemble the table" })
    ).toHaveAttribute("href", "https://notikea.netlify.app");
    await expect(page.locator('main a[target="_blank"]')).toHaveCount(0);

    await expect(
      page.getByRole("link", { name: "More on GitHub" })
    ).toHaveAttribute("href", "https://github.com/nickytonline");
    await expect(
      page.locator(
        'main article a[href="https://github.com/nickytonline/clawcut"]'
      )
    ).toBeVisible();
    await expect(
      page.locator(
        'main article a[href="https://github.com/nickytonline/mcp-blood-template"]'
      )
    ).toBeVisible();
    await expect(
      page.locator(
        'main article a[href="https://github.com/nickytonline/pomerium-quest"]'
      )
    ).toBeVisible();
    await expect(
      page.locator(
        'main article a[href="https://github.com/nickytonline/marp-kit"]'
      )
    ).toBeVisible();
    await expect(
      page.locator(
        'main article a[href="https://github.com/nickytonline/ptun"]'
      )
    ).toBeVisible();
    await expect(
      page.locator(
        'main article a[href="https://github.com/nickytonline/furniture-lab"]'
      )
    ).toBeVisible();
    await expect(
      page.locator(
        'main article a[href="https://github.com/nickytonline/mcp-typescript-template"]'
      )
    ).toHaveCount(0);
    await expect(
      page.locator(
        'main article a[href="https://github.com/pomerium/mcp-app-typescript-template"]'
      )
    ).toHaveCount(0);
  });
});

test.describe("MCP topic hub", () => {
  test("connects MCP learning, projects, and talks", async ({ page }) => {
    await page.goto("/mcp");

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Model Context Protocol (MCP)",
      })
    ).toBeVisible();
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      /^https:\/\/www\.nickyt\.co\/og\.png\?v=2&title=.+&section=MCP&sig=[a-f\d]{128}$/
    );
    await expect(
      page.getByRole("heading", { level: 2, name: "Learn" })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Build" })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Watch" })
    ).toBeVisible();
    const watchSection = page.locator('section[aria-label="Watch"]');
    // Curated livestreams are hardcoded on the page; talk cards rotate as
    // content changes, so only assert shape + durable curation rules.
    await expect(
      watchSection.getByText("Livestream", { exact: true })
    ).toHaveCount(4);
    await expect(
      watchSection.locator('a[href^="https://www.youtube.com/watch"]')
    ).toHaveCount(4);

    const talkLinks = watchSection.locator(
      'a[href^="/talks/"]:not([href="/talks/"])'
    );
    const talkCount = await talkLinks.count();
    expect(talkCount).toBeGreaterThanOrEqual(1);
    expect(talkCount).toBeLessThanOrEqual(5);
    await expect(watchSection.getByText("Talk", { exact: true })).toHaveCount(
      talkCount
    );
    await expect(
      watchSection.locator(
        'a[href="/talks/agentic-access-oauth-gets-you-in-zero-trust-keeps-you-safe/"]'
      )
    ).toBeVisible();
    await expect(
      watchSection.locator(
        'a[href="/talks/agentic-access-oauth-gets-you-in-zero-trust-keeps-you-safe-blackhat-usa-2025/"]'
      )
    ).toHaveCount(0);

    await expect(
      page.getByRole("link", { name: "Browse all MCP-tagged content" })
    ).toHaveAttribute("href", "/tags/mcp/");
    await expect(
      page.getByRole("link", { name: "See all projects" })
    ).toHaveAttribute("href", "/projects/");
    await expect(
      page.getByRole("link", { name: "Browse talk archive" })
    ).toHaveAttribute("href", "/talks/");
    await expect(
      page.getByRole("link", { name: "Browse video archive" })
    ).toHaveAttribute("href", "/videos/");
    await expect(
      page.locator(
        'section[aria-label="Build"] a[href="https://github.com/pomerium/mcp-app-typescript-template"]'
      )
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Build an MCP server in TypeScript" })
    ).toHaveAttribute(
      "href",
      "/blog/build-your-first-or-next-mcp-server-with-the-typescript-mcp-template/"
    );
    await expect(page.getByText("Writing", { exact: true })).toHaveCount(2);
    await expect(page.getByText("Course", { exact: true })).toHaveCount(1);
    await expect(
      page.locator(
        'a[href="https://labs.iximiuz.com/courses/securing-mcp-servers-and-mcp-apps-with-pomerium-2d28fcaa"]'
      )
    ).toBeVisible();
    const learnSection = page.locator('section[aria-label="Learn"]');
    await expect(
      learnSection.locator("article").first().locator('a[href*="iximiuz.com"]')
    ).toBeVisible();
    await expect(learnSection.locator("img")).toHaveCount(3);
    await expect(learnSection.locator('img[src*="iximiuz.com"]')).toHaveCount(
      1
    );

    await page.goto("/tags/mcp");
    await expect(
      page.getByRole("link", { name: "Explore the MCP hub" })
    ).toHaveAttribute("href", "/mcp/");
  });
});

test.describe("Zero Trust security hub", () => {
  test("connects security learning, writing, talks, and external work", async ({
    page,
  }) => {
    await page.goto("/zero-trust-security");

    await expect(
      page.getByRole("heading", { level: 1, name: "Zero Trust Security" })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Learn" })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Writing elsewhere" })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Talks" })
    ).toBeVisible();
    await expect(
      page.locator(
        'a[href="https://labs.iximiuz.com/courses/securing-mcp-servers-and-mcp-apps-with-pomerium-2d28fcaa"]'
      )
    ).toHaveCount(0);
    await expect(
      page.locator(
        'a[href="https://thenewstack.io/the-model-context-protocol-security-reality-check/"]'
      )
    ).toBeVisible();
    await expect(
      page.locator(
        'a[href="https://thenewstack.io/2-8-million-reasons-why-you-cant-trust-your-vpn/"]'
      )
    ).toBeVisible();
  });
});

test.describe("newsletter page", () => {
  test("renders the subscribe CTA and newsletter RSS feed", async ({
    page,
  }) => {
    await page.goto("/newsletter");

    await expect(
      page.getByRole("heading", { level: 1, name: "Newsletter" })
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Subscribe to One Tip a Week" })
    ).toHaveAttribute("href", /onetipaweek\.com/i);
    await expect(
      page.getByRole("link", { name: "RSS feed for One Tip a Week" })
    ).toHaveAttribute("href", "https://onetipaweek.com/rss");
    await expect(
      page.locator('link[rel="alternate"][title="One Tip a Week RSS"]')
    ).toHaveAttribute("href", "https://onetipaweek.com/rss");
  });
});

test.describe("uses page", () => {
  test("renders the gear/tooling breakdown", async ({ page }) => {
    await page.goto("/uses");

    await expect(
      page.getByRole("heading", { level: 1, name: "Uses" })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Editor" })
    ).toBeVisible();
  });
});

test.describe("socials page", () => {
  test("links out to each social profile", async ({ page }) => {
    await page.goto("/socials");

    await expect(
      page.getByRole("heading", { level: 1, name: "Socials" })
    ).toBeVisible();

    await expect(page.getByRole("link", { name: /GitHub/ })).toHaveAttribute(
      "href",
      "https://github.com/nickytonline"
    );
    await expect(page.getByRole("link", { name: /YouTube/ })).toHaveAttribute(
      "href",
      "https://youtube.com/@nickytonline"
    );
  });
});

for (const section of ["blog", "tags", "videos", "guests"]) {
  test(`missing ${section} content returns the custom 404 page`, async ({
    request,
  }) => {
    const response = await request.get(
      `/${section}/missing-page-for-e2e-test/`
    );
    expect(response.status()).toBe(404);
    expect(await response.text()).toContain("404 - not found");
  });
}
