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

test("home: four tools, each with its own colour", async ({ page }) => {
  await open(page, "/");
  for (const id of ["row-noor", "row-medicines", "row-lab", "row-voice"]) await expect(page.getByTestId(id)).toBeVisible();
  await expect(page.getByTestId("system-trace")).toHaveCount(0);
  const fills = await Promise.all(["row-noor", "row-medicines", "row-lab", "row-voice"].map((id) => page.getByTestId(id).evaluate((el) => getComputedStyle(el).backgroundImage)));
  expect(new Set(fills).size).toBe(4);
  // Command palette (Ctrl+K) jumps anywhere.
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog").getByRole("textbox").fill("lab");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/lab/);
});

test("tapping the logo opens the project sheet with the team and numbers", async ({ page }) => {
  await open(page, "/");
  await page.getByTestId("about-button").click();
  const sheet = page.getByTestId("about-sheet");
  await expect(sheet).toContainText("MediVox AI");
  await expect(sheet).toContainText("Muhammad Nabil");
  await expect(sheet).toContainText("F23CSC009");
  await expect(sheet).toContainText("BodyParts3D");
});

test("bottom navigation hides while reading and returns when scrolling up", async ({ page }) => {
  await open(page, "/lab");
  const dock = page.getByRole("navigation", { name: "Main" }).first();
  const opacity = () => dock.evaluate((el) => Number(getComputedStyle(el).opacity));
  await expect.poll(opacity).toBeGreaterThan(0.9);
  await page.mouse.move(600, 300);
  await page.mouse.wheel(0, 1600);
  await expect.poll(opacity).toBeLessThan(0.1);
  await page.mouse.wheel(0, -500);
  await expect.poll(opacity).toBeGreaterThan(0.9);
});
