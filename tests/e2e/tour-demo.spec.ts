import { expect, open, test, unexpected } from "./fixtures";

test("guided tour never covers the page by itself; it opens on request from Settings or the footer", async ({ page, consoleErrors }) => {
  await page.goto("/");
  await expect(page.getByTestId("noor-start")).toBeVisible();
  await expect(page.getByTestId("tour")).toHaveCount(0);
  await page.getByRole("button", { name: "Take the tour" }).click();
  const tour = page.getByTestId("tour");
  await expect(tour).toContainText("Welcome to MediVox AI");
  for (let i = 0; i < 6; i++) await page.getByTestId("tour-next").click();
  await expect(tour).toContainText("Your data, your control");
  await page.getByTestId("tour-next").click();
  await expect(tour).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("tour")).toHaveCount(0);
  await page.goto("/settings");
  await page.getByTestId("replay-tour").click();
  await expect(page.getByTestId("tour")).toContainText("Step 1 of 7");
  await page.getByRole("button", { name: "Skip tour" }).click();
  expect(unexpected(consoleErrors)).toEqual([]);
});

test("demo mode adds a clearly marked sample profile with a trend alert", async ({ page }) => {
  await open(page, "/settings");
  await page.getByTestId("demo-add").click();
  await expect(page.getByTestId("profile-switcher").first()).toHaveAccessibleName(new RegExp("Sample: Ayesha"));
  await page.goto("/");
  await expect(page.getByTestId("trend-alert")).toContainText("Your jitter has moved away");
  await expect(page.getByTestId("trend-alert")).toContainText("This is not a diagnosis");
  await page.goto("/medicines");
  await expect(page.getByText("Sample result for demonstration. Not a real label lookup.")).toBeVisible();
  await expect(page.getByTestId("severe-support")).toBeVisible();
  await page.goto("/voice");
  await expect(page.getByTestId("trend-chart-jitter")).toBeVisible();

  // Trend alerts can be switched off.
  await page.goto("/settings");
  await page.getByTestId("trend-alerts").click();
  await page.goto("/");
  await expect(page.getByTestId("trend-alert")).toHaveCount(0);
});
