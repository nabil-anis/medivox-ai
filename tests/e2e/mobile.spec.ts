import { expect, open, test, unexpected } from "./fixtures";

for (const lang of ["en", "ur"] as const) {
  test(`mobile (${lang}): full-screen menu, 44 px targets and no horizontal scroll`, async ({ page, consoleErrors }) => {
    await page.context().addCookies([{ name: "medivox-lang", value: lang, url: "http://127.0.0.1:3100" }]);
    await page.setViewportSize({ width: 360, height: 740 });
    await open(page, "/");
    // iOS-style tab bar at the bottom; "More" opens the searchable sheet.
    await page.getByRole("button", { name: lang === "en" ? "Open menu" : "مینو کھولیں" }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
    await page.getByRole("navigation").last().locator('a[href="/medicines"]').click();
    await expect(page.getByTestId("medicine-checker")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    // Spec: touch targets of at least 44 px.
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("main button, main a, nav button, nav a, header button, header a, input, textarea")]
        .filter((el) => el.offsetParent !== null && !el.classList.contains("sr-only"))
        .map((el) => ({ el: `${el.tagName} ${el.getAttribute("aria-label") ?? el.textContent?.trim().slice(0, 30)}`, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.height < 44 && r.width < 44 ? true : r.height < 43.5)
        .map(({ el, r }) => `${el} ${Math.round(r.width)}x${Math.round(r.height)}`),
    );
    expect(small).toEqual([]);
    expect(unexpected(consoleErrors)).toEqual([]);
  });
}

test("mobile: the lab fits the screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, "/lab");
  await page.getByRole("button", { name: "Elderly heart patient" }).click();
  await expect(page.getByTestId("lab-status")).toHaveText("3 risks found");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const lang of ["en", "ur"] as const) {
  test(`mobile (${lang}): Noor assistant fits the screen`, async ({ page }) => {
    await page.context().addCookies([{ name: "medivox-lang", value: lang, url: "http://127.0.0.1:3100" }]);
    await page.setViewportSize({ width: 360, height: 740 });
    await open(page, "/assistant");
    await page.getByTestId("noor-start").click();
    await expect(page.getByTestId("noor-captions")).toContainText("MOCK_NOOR_REPLY", { timeout: 20_000 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const box = await page.getByTestId("noor-end").boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  });
}
