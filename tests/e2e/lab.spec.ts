import { expect, open, test, unexpected } from "./fixtures";

test("lab: engine finds enzyme collisions and potassium-digoxin toxicity, with a live trace", async ({ page, consoleErrors }) => {
  await open(page, "/lab");
  await expect(page.getByTestId("lab-status")).toHaveText("3 risks found");
  await expect(page.locator('[data-rule="cypInhibition"]').first()).toContainText("Amiodarone blocks liver enzyme CYP2C9");
  await expect(page.locator('[data-rule="potassiumLowDigoxin"]')).toHaveAttribute("data-severity", "severe");
  await expect(page.getByTestId("engine-console")).toContainText("done · 3 findings");
  expect(unexpected(consoleErrors)).toEqual([]);
});

test("lab: presets, adding a food, and Ramadan mode move doses to Iftar", async ({ page }) => {
  await open(page, "/lab");
  await page.getByRole("button", { name: "Diabetic in Ramadan" }).click();
  await expect(page.locator('[data-rule="hypoglycaemia"]')).toBeVisible();
  await page.getByTestId("ramadan-toggle").check();
  await expect(page.getByTestId("dose-list")).toContainText("with Iftar meal");
  await expect(page.getByText("Glimepiride moved to Iftar")).toBeVisible();

  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByTestId("lab-status")).toHaveText("Waiting for input");
  for (const name of ["Coumadin", "Disprin"]) {
    await page.getByTestId("lab-input").fill(name);
    await page.getByTestId("lab-input").press("Enter");
  }
  await expect(page.locator('[data-rule="bleeding"]')).toHaveAttribute("data-severity", "severe");
});

test("evidence: benchmark runs in the browser and shows honest metrics", async ({ page }) => {
  await open(page, "/evidence");
  await expect(page.getByTestId("metric-ev.sens")).toHaveText("97%");
  await expect(page.getByTestId("metric-ev.kappa")).toHaveText("0.85");
  await expect(page.getByTestId("ev-cases").locator("tbody tr")).toHaveCount(42);
});

test("home: live system status and trace from real self-test", async ({ page }) => {
  await open(page, "/");
  await expect(page.getByTestId("system-status")).toHaveText("Online");
  await expect(page.getByTestId("system-trace")).toContainText("selftest sens 97%");
  await page.getByTestId("row-lab").click();
  await expect(page).toHaveURL(/\/lab/);
});
