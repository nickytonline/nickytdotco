import { test, expect } from "@playwright/test";

const NAV_LINKS: Array<{ name: string; href: string }> = [
  { name: "Projects", href: "/projects/" },
  { name: "Blog", href: "/blog/" },
  { name: "Watch", href: "/watch/" },
  { name: "Speaking", href: "/speaking/" },
  { name: "Newsletter", href: "/newsletter/" },
  { name: "About", href: "/about/" },
];

test.describe("primary navigation", () => {
  test("header exposes a landmark nav with all top-level links", async ({
    page,
  }) => {
    await page.goto("/");

    const nav = page
      .getByRole("navigation", { name: "main navigation" })
      .filter({ visible: true });
    await expect(nav).toBeVisible();
    await expect(nav.locator("li")).toHaveText(
      NAV_LINKS.map(({ name }) => name)
    );

    for (const link of NAV_LINKS) {
      await expect(
        nav.getByRole("link", { name: link.name, exact: true })
      ).toHaveAttribute("href", link.href);
    }
  });

  test("clicking each nav link navigates to the right page with an h1", async ({
    page,
  }) => {
    await page.goto("/");
    const nav = page
      .getByRole("navigation", { name: "main navigation" })
      .filter({ visible: true });

    for (const link of NAV_LINKS) {
      await nav.getByRole("link", { name: link.name, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${link.href}/?$`));
      await expect(
        page.getByRole("main").getByRole("heading", { level: 1 })
      ).toBeVisible();
      await page.goBack();
    }
  });

  test("current page is marked with aria-current", async ({ page }) => {
    await page.goto("/blog");
    const nav = page.getByRole("navigation", { name: "main navigation" });
    await expect(nav.getByRole("link", { name: "Blog" })).toHaveAttribute(
      "aria-current",
      "page"
    );
  });

  for (const [route, section] of [
    ["/talks/", "Speaking"],
    ["/videos/", "Watch"],
  ]) {
    test(`marks ${section} as the active section on ${route}`, async ({
      page,
    }) => {
      await page.goto(route);
      const nav = page.getByRole("navigation", { name: "main navigation" });
      await expect(nav.getByRole("link", { name: section })).toHaveAttribute(
        "aria-current",
        "location"
      );
    });
  }

  test("logo links back to the home page", async ({ page }) => {
    await page.goto("/about");
    await page
      .getByRole("banner")
      .getByRole("link", { name: "nickyt.co", exact: true })
      .click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("RSS link points to the feed", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("link", { name: "Subscribe via RSS Feed" })
    ).toHaveAttribute("href", "/feed.xml");
  });

  for (const theme of ["light", "dark"]) {
    test(`RSS, search and theme share icon sizes and keyboard focus in ${theme} mode`, async ({
      page,
    }) => {
      await page.addInitScript(
        (value) => localStorage.setItem("theme", value),
        theme
      );
      await page.goto("/socials/");
      const rss = page.getByRole("link", { name: "Subscribe via RSS Feed" });
      const search = page.getByRole("button", { name: "Search site" });
      const picker = page.getByRole("button", { name: /Color theme:/i });

      for (const width of [375, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        for (const control of [rss, search, picker]) {
          await expect(control).toHaveCSS("width", "36px");
          await expect(control).toHaveCSS("height", "36px");
          await expect(control.locator("svg:visible")).toHaveCSS(
            "width",
            "20px"
          );
        }
        await expect(picker).toHaveCSS("border-width", "0px");
        await expect(picker).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      }

      await search.focus();
      await page.keyboard.press("Shift+Tab");
      await expect(rss).toBeFocused();
      await expect(rss).toHaveCSS("outline-style", "solid");
      const outline = await rss.evaluate((el) => getComputedStyle(el).outline);

      for (const button of [search, picker]) {
        await page.keyboard.press("Tab");
        await expect(button).toBeFocused();
        await expect(button).toHaveCSS("outline", outline);
      }
      await page.keyboard.press("Enter");
      await expect(
        page.getByRole("radiogroup", { name: "Color theme options" })
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(picker).toBeFocused();
      await expect(picker).toHaveCSS("outline", outline);
    });
  }

  test("footer exposes secondary links and copyright", async ({ page }) => {
    await page.goto("/");
    const footer = page.locator("footer");
    await expect(footer).toContainText("Nick Taylor");
    await expect(footer.getByRole("link", { name: "Socials" })).toHaveAttribute(
      "href",
      "/socials/"
    );
    await expect(footer.getByRole("link", { name: "RSS" })).toHaveAttribute(
      "href",
      "/feed.xml"
    );
    await expect(footer.getByRole("link", { name: "Contact" })).toHaveAttribute(
      "href",
      "mailto:nick@nickyt.co"
    );
    await expect(footer.getByRole("link", { name: "Uses" })).toHaveAttribute(
      "href",
      "/uses/"
    );
  });

  test("skip link moves focus to main content", async ({ page }) => {
    await page.goto("/");
    const skip = page.getByRole("link", { name: "Skip to main content" });
    await expect(skip).not.toBeInViewport();
    await page.keyboard.press("Tab");
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);
    await expect(page.getByRole("main")).toBeFocused();
  });
});

test.describe("mobile navigation", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("menu links navigate from a phone-sized viewport", async ({ page }) => {
    await page.goto("/");

    const menu = page.locator("[data-mobile-menu]");
    await menu.locator("summary").click();

    const watchLink = menu.getByRole("link", { name: "Watch", exact: true });
    await watchLink.click();

    await expect(page).toHaveURL(/\/watch\/?$/);
    await expect(
      page
        .getByRole("main")
        .getByRole("heading", { name: "Watch", exact: true })
    ).toBeVisible();
  });

  test("menu links are clickable across the full tile width", async ({
    page,
  }) => {
    await page.goto("/");

    const menu = page.locator("[data-mobile-menu]");
    await menu.locator("summary").click();

    const blogLink = menu.getByRole("link", { name: "Blog", exact: true });
    const box = await blogLink.boundingBox();
    expect(box).not.toBeNull();

    await page.mouse.click(box!.x + 8, box!.y + box!.height / 2);

    await expect(page).toHaveURL(/\/blog\/?$/);
    await expect(
      page.getByRole("main").getByRole("heading", { level: 1 })
    ).toBeVisible();
  });

  for (const theme of ["light", "dark"]) {
    test(`menu highlights the whole link on hover and keyboard focus in ${theme} mode`, async ({
      page,
    }) => {
      await page.addInitScript(
        (value) => localStorage.setItem("theme", value),
        theme
      );
      await page.goto("/projects/");
      const menu = page.locator("[data-mobile-menu]");
      await menu.locator("summary").press("Enter");
      const projects = menu.getByRole("link", { name: "Projects" });
      const watch = menu.getByRole("link", { name: "Watch" });
      const ink = await page
        .locator("body")
        .evaluate((el) => getComputedStyle(el).color);

      await expect(projects).toHaveAttribute("aria-current", "page");
      await expect(projects).toHaveCSS("text-decoration-line", "none");
      await page.keyboard.press("Tab");
      await expect(projects).toBeFocused();
      await expect(projects).toHaveCSS("background-color", ink);
      await expect(projects).toHaveCSS("outline-style", "solid");
      await expect(projects).toHaveCSS("text-decoration-line", "none");
      await watch.hover();
      await expect(watch).toHaveCSS("background-color", ink);
      await expect(watch).toHaveCSS("text-decoration-line", "none");
    });
  }

  test("menu uses two columns until enlarged text needs a single column", async ({
    page,
  }) => {
    await page.goto("/");
    const menu = page.locator("[data-mobile-menu]");
    await menu.locator("summary").click();
    const newsletter = menu.getByRole("link", { name: "Newsletter" });
    const about = menu.getByRole("link", { name: "About" });
    const before = await newsletter.boundingBox();
    expect(before!.height).toBeGreaterThanOrEqual(44);
    expect((await about.boundingBox())!.y).toBe(before!.y);

    await page.locator("html").evaluate((el) => {
      el.style.fontSize = "150%";
    });
    const after = await newsletter.boundingBox();
    expect((await about.boundingBox())!.y).toBeGreaterThanOrEqual(
      after!.y + after!.height
    );
    expect(after!.width).toBeGreaterThan(before!.width);
  });

  test("menu closes when clicking outside it", async ({ page }) => {
    await page.goto("/");

    const menu = page.locator("[data-mobile-menu]");
    await menu.locator("summary").click();
    await expect(menu).toHaveAttribute("open", "");

    await page.getByRole("main").click({ position: { x: 10, y: 10 } });

    await expect(menu).not.toHaveAttribute("open", "");
  });
});

test.describe("404 handling", () => {
  test("unknown routes render the not-found page", async ({ page }) => {
    const response = await page.goto("/this-page-definitely-does-not-exist");
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { level: 1, name: "404 - not found" })
    ).toBeVisible();
  });
});
