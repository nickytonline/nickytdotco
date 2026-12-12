import { test, expect } from "@playwright/test";

test.describe("theme switcher", () => {
  test("opens a fan menu, selects themes, and persists", async ({ page }) => {
    // Seed once via evaluate after load so reload is not reset by addInitScript.
    await page.goto("/");
    await page.evaluate(() => localStorage.setItem("theme", "light"));
    await page.reload();

    const html = page.locator("html");
    const trigger = page.getByRole("button", { name: /Color theme:/i });
    const menu = page.getByRole("radiogroup", { name: "Color theme options" });

    await expect(html).not.toHaveClass(/dark|windows95/);
    await expect(trigger).toHaveAttribute("aria-expanded", "false");

    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(menu).toBeVisible();

    const light = menu.getByRole("radio", { name: "Light" });
    const dark = menu.getByRole("radio", { name: "Dark" });
    const windows95 = menu.getByRole("radio", { name: "Windows 95" });

    await expect(light).toHaveAttribute("aria-checked", "true");

    await dark.click();
    await expect(html).toHaveClass(/dark/);
    await expect(html).not.toHaveClass(/windows95/);
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe(
      "dark"
    );

    await trigger.click();
    await windows95.click();
    await expect(html).toHaveClass(/windows95/);
    await expect(html).not.toHaveClass(/dark/);
    expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe(
      "windows95"
    );

    // Persists across a full reload.
    await page.reload();
    await expect(html).toHaveClass(/windows95/);
    await expect(html).not.toHaveClass(/dark/);

    await page.getByRole("button", { name: /Color theme:/i }).click();
    await expect(
      page
        .getByRole("radiogroup", { name: "Color theme options" })
        .getByRole("radio", { name: "Windows 95" })
    ).toHaveAttribute("aria-checked", "true");

    await page
      .getByRole("radiogroup", { name: "Color theme options" })
      .getByRole("radio", { name: "Light" })
      .click();
    await expect(html).not.toHaveClass(/dark|windows95/);
    expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe(
      "light"
    );
  });

  test("persists across client-side navigation", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => localStorage.setItem("theme", "light"));
    await page.reload();

    const html = page.locator("html");
    await page.getByRole("button", { name: /Color theme:/i }).click();
    await page
      .getByRole("radiogroup", { name: "Color theme options" })
      .getByRole("radio", { name: "Windows 95" })
      .click();
    await expect(html).toHaveClass(/windows95/);

    await page
      .getByRole("navigation", { name: "main navigation" })
      .getByRole("link", { name: "About" })
      .click();
    await expect(page).toHaveURL(/\/about\/?$/);

    await expect(html).toHaveClass(/windows95/);
    await expect(html).not.toHaveClass(/dark/);
  });

  test("opens below on desktop and mobile", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => localStorage.setItem("theme", "light"));
    await page.reload();

    const root = page.locator("[data-theme-switcher]");
    const trigger = page.getByRole("button", { name: /Color theme:/i });

    await page.setViewportSize({ width: 1280, height: 800 });
    await trigger.click();
    await expect(root).toHaveAttribute("data-open", "true");
    await expect(root).toHaveAttribute("data-direction", "down");
    await trigger.click();

    await page.setViewportSize({ width: 390, height: 844 });
    await trigger.click();
    await expect(root).toHaveAttribute("data-open", "true");
    await expect(root).toHaveAttribute("data-direction", "down");
  });
});

test("Windows 95 keeps the maximized status bar just above the taskbar at the end of the page", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("theme", "windows95"));
  await page.setViewportSize({ width: 1024, height: 1340 });
  await page.goto("/socials/");
  await page.getByRole("button", { name: "Maximize" }).click();

  const footer = page.locator("[data-site-footer]");
  const taskbar = page.locator("[data-win-taskbar]");
  const checkStatusBar = async () => {
    const status = await footer.boundingBox();
    const bar = await taskbar.boundingBox();
    // Only the 3px window bevel separates the status bar from the taskbar.
    const gap = bar!.y - (status!.y + status!.height);
    expect(Math.abs(gap - 3)).toBeLessThan(1);
  };

  await checkStatusBar();
  await page.setViewportSize({ width: 375, height: 640 });
  await expect(footer).not.toBeInViewport();
  await page.evaluate(() =>
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: "instant",
    })
  );
  await checkStatusBar();
});

test("Windows 95 keeps the theme menu inside the window when commands wrap", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("theme", "windows95"));
  await page.goto("/socials/");
  const trigger = page.getByRole("button", { name: /Color theme:/i });
  const menu = page.getByRole("radiogroup", { name: "Color theme options" });
  const siteWindow = page.locator("[data-site-window]");

  for (const width of [320, 520, 580]) {
    await page.setViewportSize({ width, height: 800 });
    await trigger.click();
    await expect(menu).toBeVisible();
    const frame = await siteWindow.boundingBox();
    const options = await menu.boundingBox();
    expect(options!.x).toBeGreaterThanOrEqual(frame!.x);
    expect(options!.x + options!.width).toBeLessThanOrEqual(
      frame!.x + frame!.width
    );
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  }
});

test("Windows 95 keeps compact caption faces with larger click targets", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("theme", "windows95"));
  await page.reload();
  const buttons = page.locator(".win-caption-button");
  await expect(buttons).toHaveCount(3);
  for (const button of await buttons.all()) {
    await expect(button).toHaveCSS("width", "24px");
    await expect(button).toHaveCSS("height", "24px");
    expect(
      await button.evaluate((el) => {
        const face = getComputedStyle(el, "::before");
        return [face.width, face.height];
      })
    ).toEqual(["22px", "18px"]);
  }
  await buttons.nth(1).click({ position: { x: 22, y: 2 } });
  await expect(page.locator("html")).toHaveAttribute(
    "data-win-state",
    "maximized"
  );
  await buttons.nth(1).click();
  await expect(page.locator("html")).not.toHaveAttribute(
    "data-win-state",
    "maximized"
  );
});
