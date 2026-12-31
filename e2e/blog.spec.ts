import { test, expect, type Page } from "@playwright/test";
import { escapeRegExp } from "./test-utils";

async function firstBlogPostLink(page: Page) {
  await page.goto("/blog");
  const link = page.locator('main a[href^="/blog/"]').first();
  await expect(link).toBeVisible();
  return link;
}

test.describe("blog archive", () => {
  test("lists posts grouped by year with a total count", async ({ page }) => {
    await page.goto("/blog");

    await expect(
      page.getByRole("heading", { level: 1, name: "Blog" })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Blog Posts Archive" })
    ).toBeVisible();

    // Year headings are h2s rendered by BlogArchiveYear.
    const yearHeadings = page.locator("main h2").filter({ hasText: /^\d{4}$/ });
    await expect(yearHeadings.first()).toHaveText(/^\d{4}$/);

    const postLinks = page.locator('main a[href^="/blog/"]');
    await expect(postLinks.first()).toBeVisible();
  });

  test("browse by tag link goes to the blog tag listing", async ({ page }) => {
    await page.goto("/blog");
    await page.getByRole("link", { name: "Browse by tag" }).click();
    await expect(page).toHaveURL(/\/tags\/blog\/?$/);
  });

  test("navigating to a post shows title, breadcrumb, and content", async ({
    page,
  }) => {
    const link = await firstBlogPostLink(page);
    const href = await link.getAttribute("href");
    await link.click();

    await expect(page).toHaveURL(new RegExp(`${escapeRegExp(href!)}/?$`));
    await expect(
      page.getByRole("main").getByRole("heading", { level: 1 })
    ).toBeVisible();

    const breadcrumb = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(
      breadcrumb.getByRole("link", { name: "Blog" })
    ).toHaveAttribute("href", "/blog/");

    await expect(page.getByRole("article")).toBeVisible();
  });
});

test.describe("blog post table of contents", () => {
  test("clicking a TOC link navigates to its heading", async ({ page }) => {
    await page.goto(
      "/blog/how-i-used-claude-code-to-speed-up-my-shell-startup-by-95percent"
    );

    const toc = page.getByRole("navigation", { name: "Table of Contents" });
    const tocLink = toc.getByRole("link", { name: "The Problem", exact: true });

    await expect(tocLink).toHaveAttribute("href", "#the-problem");
    await tocLink.click();

    await expect(page).toHaveURL(/#the-problem$/);
    await expect(
      page.getByRole("heading", { level: 2, name: "The Problem", exact: true })
    ).toBeInViewport();
  });
});

test("a single post photo opens on its own and restores keyboard focus", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(
    "/blog/i-built-an-agentic-video-editor-without-reading-the-code/"
  );
  const photo = page
    .getByRole("article")
    .getByRole("link", { name: /^Enlarge image/ })
    .first();

  await expect(photo.locator("img")).toHaveAttribute("srcset", /320w/);
  await photo.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Enlarged image" });

  await expect(dialog).toBeFocused();
  await expect(
    dialog.getByRole("button", { name: /Next|Previous/ })
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(photo).toBeFocused();
});

test("wide code examples scroll by keyboard on narrow screens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto(
    "/blog/how-i-used-claude-code-to-speed-up-my-shell-startup-by-95percent/"
  );
  const block = page.locator("pre[data-code-block][tabindex='0']").first();
  await expect(block).toBeVisible();
  await block.press("ArrowRight");
  await expect
    .poll(() => block.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true);
});
