import { test, expect, type Page } from "@playwright/test";
import { expectBrowserLocalTime } from "./test-utils";

test.describe("home page", () => {
  test("renders the hero with a heading and headshot", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "I build things. Sometimes they have four legs.",
      })
    ).toBeVisible();

    await expect(
      page.getByRole("img", {
        name: "Nick Taylor at a desk in a 1980s-style lab with a Commodore 64",
      })
    ).toBeVisible();
  });

  test("pairs the web experiment and work project before Start here", async ({
    page,
  }) => {
    await page.goto("/");
    const featured = page.getByRole("region", { name: "Featured projects" });
    await expect(
      featured.getByRole("link", { name: /Furniture Lab.*Assemble the table/ })
    ).toHaveAttribute("href", "https://notikea.netlify.app");
    await expect(
      featured.getByRole("link", { name: /Pomerium Quest.*View on GitHub/ })
    ).toHaveAttribute("href", "https://github.com/nickytonline/pomerium-quest");
    await expect(featured.locator('a[target="_blank"]')).toHaveCount(0);

    const headings = page.getByRole("main").getByRole("heading", { level: 2 });
    expect((await headings.allTextContents()).slice(0, 3)).toEqual([
      "Furniture Lab",
      "Pomerium Quest",
      "Start here",
    ]);
  });

  test("links to @nickytonline socials from the intro", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("main").getByRole("link", { name: "@nickytonline" })
    ).toHaveAttribute("href", "/socials/");
  });

  test("renders a curated Start here section with at least one content type", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", { level: 2, name: "Start here" })
    ).toBeVisible();

    const subheadings = page.getByRole("heading", {
      level: 3,
      name: /Talks|Hands-On Tutorials|Writing/,
    });
    await expect(subheadings.first()).toBeVisible();
    await expect(
      page.getByRole("main").getByRole("link", { name: "MCP", exact: true })
    ).toHaveAttribute("href", "/mcp/");
  });

  test("balances conference, web, tutorial and writing picks in Start here", async ({
    page,
  }) => {
    await page.goto("/");

    const startHere = page
      .getByRole("heading", { level: 2, name: "Start here" })
      .locator("xpath=ancestor::section");

    await expect(
      startHere.getByRole("heading", {
        level: 3,
        name: "Open PRs, don't merge them: Fine-grained authorization for hosted MCP servers",
      })
    ).toBeVisible();
    await expect(
      startHere.getByRole("heading", {
        level: 3,
        name: "Authorization After OAuth: Controlling Tools on Hosted MCP Servers You Don't Own",
      })
    ).toBeVisible();
    await expect(
      startHere.getByRole("heading", {
        level: 3,
        name: "Bring Your Stream Overlays to Life with Web Tech",
      })
    ).toHaveCount(0);
    await expect(
      startHere.getByRole("heading", {
        level: 3,
        name: "Securing MCP Servers and MCP Apps with Pomerium",
      })
    ).toBeVisible();

    const groups = [
      { name: "Talks", href: /^\/talks\//, max: 2 },
      { name: "Hands-On Tutorials", href: /^https:\/\//, max: 1 },
      { name: "Writing", href: /^\/blog\//, max: 1 },
    ] as const;

    const present: string[] = [];

    for (const group of groups) {
      const heading = startHere.getByRole("heading", {
        level: 3,
        name: group.name,
        exact: true,
      });
      if ((await heading.count()) === 0) continue;

      present.push(group.name);
      const cards = heading.locator("xpath=..").getByRole("article");
      await expect(cards.first()).toBeVisible();
      expect(await cards.count()).toBeLessThanOrEqual(group.max);

      for (const card of await cards.all()) {
        await expect(card.getByRole("heading", { level: 3 })).toHaveText(/\S/);
        await expect(card.getByRole("link")).toHaveAttribute(
          "href",
          group.href
        );
      }
    }

    expect(present.length).toBeGreaterThan(0);
  });

  test("promotes speaking and newsletter CTAs in the hero", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(
      page.getByRole("link", { name: "Speaking & guest appearances" })
    ).toHaveAttribute("href", "/speaking/");
    await expect(
      page.getByRole("link", { name: "Get one dev tip a week" })
    ).toHaveAttribute(
      "href",
      /onetipaweek\.com\/?\?utm_source=nickytco&utm_medium=homepage-hero/i
    );
  });

  test("renders upcoming events or a capped Latest fallback", async ({
    page,
  }) => {
    await page.goto("/");

    const upcomingHeading = page.getByRole("heading", {
      level: 2,
      name: "Upcoming Events",
    });
    const latestHeading = page.getByRole("heading", {
      level: 2,
      name: "Latest",
    });

    await expect(upcomingHeading.or(latestHeading)).toHaveCount(1);

    const sectionHeading = (await upcomingHeading.count())
      ? upcomingHeading
      : latestHeading;
    await expect(sectionHeading).toBeVisible();

    const section = sectionHeading.locator("xpath=ancestor::section");
    const contentItems = section.locator("article, .stream-card");
    await expect(contentItems.first()).toBeVisible();

    if (await latestHeading.count()) {
      expect(await contentItems.count()).toBeLessThanOrEqual(4);
    }
  });

  test("orders upcoming events by date across event types", async ({
    page,
  }) => {
    await page.goto("/");

    const upcomingHeading = page.getByRole("heading", {
      level: 2,
      name: "Upcoming Events",
    });

    if (!(await upcomingHeading.count())) return;

    const section = upcomingHeading.locator("xpath=ancestor::section");
    const timestamps = await section
      .locator("[data-upcoming-event]")
      .evaluateAll((events) =>
        events.map((event) =>
          Number(event.getAttribute("data-event-timestamp"))
        )
      );

    expect(timestamps).toEqual([...timestamps].sort((a, b) => a - b));
  });

  test("localizes stream times in the browser", async ({ page, request }) => {
    const response = await request.get("/");
    expect(response.ok()).toBeTruthy();
    expect(response.headers()["timezone"]).toBeUndefined();

    await page.goto("/");
    const times = page.locator("time[data-local-datetime]");
    if ((await times.count()) === 0) return;

    await expectBrowserLocalTime(times.first());
  });

  test("embeds Person JSON-LD structured data", async ({ page }) => {
    await page.goto("/");
    const scripts = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    const person = scripts
      .map((text) => JSON.parse(text))
      .find((data) => data["@type"] === "Person");
    expect(person).toBeTruthy();
    expect(person.name).toBe("Nick Taylor");
  });

  test("promotes the newsletter after homepage content", async ({ page }) => {
    await page.goto("/");

    const newsletter = page.getByRole("heading", { name: "Newsletter" });
    await expect(newsletter).toBeAttached();
    const newsletterSection = page.locator(
      'section[aria-labelledby="newsletter-heading"]'
    );
    await expect(newsletterSection).toContainText(
      "One developer tip a week. Short & valuable. That's it!"
    );
    await expect(
      newsletterSection.getByRole("link", { name: "Subscribe", exact: true })
    ).toHaveAttribute(
      "href",
      /onetipaweek\.com\/?\?utm_source=nickytco&utm_medium=homepage/i
    );
  });
});

test.describe("home page featured writing cover", () => {
  async function featuredWritingCard(page: Page) {
    await page.goto("/");

    const startHere = page
      .getByRole("heading", { level: 2, name: "Start here" })
      .locator("xpath=ancestor::section");

    const writingHeading = startHere.getByRole("heading", {
      level: 3,
      name: "Writing",
      exact: true,
    });
    await expect(writingHeading).toBeVisible();

    return writingHeading.locator("xpath=..").getByRole("article").first();
  }

  test("shows the featured writing cover on a mobile viewport", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const writingCard = await featuredWritingCard(page);
    const cover = writingCard.locator(".card-thumbnail");

    await expect(cover).toBeVisible();
    await expect(cover.locator("img")).toBeVisible();

    const tutorialCover = page
      .getByRole("heading", {
        level: 3,
        name: "Securing MCP Servers and MCP Apps with Pomerium",
      })
      .locator("xpath=ancestor::article")
      .locator(".card-thumbnail");
    await expect(tutorialCover).toBeVisible();

    const coverBox = await cover.boundingBox();
    const titleBox = await writingCard
      .getByRole("heading", { level: 3 })
      .boundingBox();
    const tutorialBox = await tutorialCover.boundingBox();
    expect(coverBox).not.toBeNull();
    expect(titleBox).not.toBeNull();
    expect(tutorialBox).not.toBeNull();
    expect(coverBox!.y + coverBox!.height).toBeLessThanOrEqual(titleBox!.y + 1);
    expect(Math.abs(coverBox!.width - tutorialBox!.width)).toBeLessThan(2);
    expect(coverBox!.width / coverBox!.height).toBeGreaterThan(1.7);
    expect(coverBox!.width / coverBox!.height).toBeLessThan(1.85);
  });

  test("keeps the featured writing cover visible on desktop", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const writingCard = await featuredWritingCard(page);
    const cover = writingCard.locator(".card-thumbnail");

    await expect(cover).toBeVisible();
    await expect(cover.locator("img")).toBeVisible();

    const coverBox = await cover.boundingBox();
    const titleBox = await writingCard
      .getByRole("heading", { level: 3 })
      .boundingBox();
    expect(coverBox).not.toBeNull();
    expect(titleBox).not.toBeNull();
    expect(coverBox!.x + coverBox!.width).toBeLessThanOrEqual(titleBox!.x + 1);
  });
});

test.describe("home page mobile CTAs", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("hero CTAs are full-width and clickable across the row", async ({
    page,
  }) => {
    await page.goto("/");

    const speakingLink = page.getByRole("link", {
      name: "Speaking & guest appearances",
    });
    const box = await speakingLink.boundingBox();
    expect(box).not.toBeNull();

    await speakingLink.click({ position: { x: 8, y: box!.height / 2 } });

    await expect(page).toHaveURL(/\/speaking\/?$/);
    await expect(
      page.getByRole("main").getByRole("heading", { level: 1 })
    ).toBeVisible();
  });
});
