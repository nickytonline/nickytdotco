import { test, expect } from "@playwright/test";
import { escapeRegExp } from "./test-utils";

test.describe("tags", () => {
  test("web development combines posts and talks while keeping old links usable", async ({
    page,
    request,
  }) => {
    const legacy = await request.get("/tags/webdev/blog/", { maxRedirects: 0 });
    expect(legacy.status()).toBe(301);
    expect(new URL(legacy.headers().location, legacy.url()).pathname).toBe(
      "/tags/webdevelopment/blog/"
    );

    await page.goto("/tags/webdevelopment/");
    const main = page.getByRole("main");
    await expect(
      main.getByRole("link", { name: "Blog Posts", exact: true })
    ).toHaveAttribute("href", "/tags/webdevelopment/blog/");
    await expect(
      main.getByRole("link", { name: "Talks", exact: true })
    ).toHaveAttribute("href", "/tags/webdevelopment/talks/");
  });

  test("topic indexes keep readers in the selected archive", async ({
    page,
  }) => {
    for (const kind of ["blog", "talks"]) {
      await page.goto(`/tags/${kind}/`);
      const links = page.locator("main .topic-link");
      await expect(links.first()).toBeVisible();
      const paths = await links.evaluateAll((items) =>
        items.map((item) => item.getAttribute("href"))
      );
      expect(paths.every((path) => path?.endsWith(`/${kind}/`))).toBe(true);
    }
  });

  test("tags index shows curated and expandable all-tags sections", async ({
    page,
  }) => {
    await page.goto("/tags");

    await expect(
      page.getByRole("heading", { level: 1, name: "Tags" })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Curated topics" })
    ).toBeVisible();
    await page.locator("main summary").click();
    await expect(
      page.getByRole("heading", { level: 2, name: "All Tags" })
    ).toBeVisible();

    await expect(page.getByRole("link", { name: "All Tags" })).toHaveAttribute(
      "aria-current",
      "page"
    );
  });

  test("switching to the Blog Posts filter goes to /tags/blog", async ({
    page,
  }) => {
    await page.goto("/tags");
    await page.getByRole("link", { name: "Blog Posts", exact: true }).click();
    await expect(page).toHaveURL(/\/tags\/blog\/?$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Blog Post Tags" })
    ).toBeVisible();
  });

  test("switching to the Talks filter goes to /tags/talks", async ({
    page,
  }) => {
    await page.goto("/tags");
    await page.getByRole("link", { name: "Talks", exact: true }).click();
    await expect(page).toHaveURL(/\/tags\/talks\/?$/);
  });

  test("clicking a tag shows matching content with a breadcrumb", async ({
    page,
  }) => {
    await page.goto("/tags");
    const tagLink = page.locator('main a[href^="/tags/"]:visible').last();
    await expect(tagLink).toBeVisible();
    const href = await tagLink.getAttribute("href");
    await tagLink.click();

    await expect(page).toHaveURL(new RegExp(`${escapeRegExp(href!)}/?$`));

    const breadcrumb = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(
      breadcrumb.getByRole("link", { name: "Tags" })
    ).toHaveAttribute("href", "/tags/");
    await expect(
      page.getByRole("main").getByRole("heading", { level: 1 })
    ).toContainText("Content tagged with");
  });
});
