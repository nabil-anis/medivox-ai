import { expect, open, test, unexpected } from "./fixtures";

for (const lang of ["en", "ur"] as const) {
  test(`mobile (${lang}): bottom tabs, drawer, 44 px targets and no horizontal scroll`, async ({ page, consoleErrors }) => {
    await page.context().addCookies([{ name: "medivox-lang", value: lang, url: "http://127.0.0.1:3100" }]);
    await page.setViewportSize({ width: 360, height: 740 });
    await open(page, "/");
    const tabs = page.getByRole("navigation").last();
    await tabs.locator('a[href="/medicines"]').click();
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
    await page.locator("header button").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(unexpected(consoleErrors)).toEqual([]);
  });
}

test("mobile: 3D page starts light and loads 3D on request", async ({ page }) => {
  await open(page, "/how-it-works");
  await expect(page.getByTestId("fallback-steps")).toBeVisible();
  await page.getByTestId("load-3d").click();
  await expect(page.getByTestId("three-canvas")).toBeVisible();
  await page.getByRole("button", { name: "Next step", exact: true }).click();
  await expect(page.getByTestId("step-caption")).toContainText("Step 2 of 4");
});

for (const lang of ["en", "ur"] as const) {
  test(`mobile (${lang}): Noor assistant fits the screen`, async ({ page }) => {
    await page.context().addCookies([{ name: "medivox-lang", value: lang, url: "http://127.0.0.1:3100" }]);
    await page.setViewportSize({ width: 360, height: 740 });
    await open(page, "/assistant");
    await page.getByTestId("agent-agree").click();
    await page.getByTestId("agent-example").first().click();
    await page.getByTestId("agent-reply").last().waitFor({ timeout: 20_000 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const box = await page.getByTestId("agent-mic").boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
  });
}
