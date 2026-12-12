import { expect, test } from "@playwright/test";

for (const archive of ["blog", "talks"]) {
  test(`${archive} year links navigate to the matching section and back`, async ({
    page,
  }) => {
    await page.goto(`/${archive}/`);
    const picker = page.getByRole("navigation", { name: "Jump to year" });
    const years = picker.getByRole("link", { name: /^\d{4}$/ });
    const headings = page.getByRole("heading", { level: 2, name: /^\d{4}$/ });
    await expect(years.first()).toBeVisible();
    await expect(years).toHaveCount(await headings.count());
    const year = (await years.last().innerText()).trim();
    await years.last().press("Enter");
    await expect(page).toHaveURL(new RegExp(`#year-${year}$`));
    const section = page.getByRole("region", { name: year, exact: true });
    await expect(
      section.getByRole("heading", { name: year, exact: true })
    ).toBeInViewport();
    await section
      .getByRole("link", { name: /back to year picker/i })
      .press("Enter");
    await expect(picker).toBeInViewport();
  });
}
