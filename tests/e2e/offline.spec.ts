import { addMedicines, expect, open, test } from "./fixtures";

test("offline: checks are queued with on-device guesses and run when the connection returns", async ({ page, context }) => {
  await open(page, "/medicines");
  await context.setOffline(true);
  await expect(page.getByTestId("offline-banner")).toBeVisible();
  await addMedicines(page, ["Panadol", "Coumadin"]);
  await page.getByTestId("find-ingredients").click();
  await expect(page.getByText(/ingredients were guessed on this device/)).toBeVisible();
  await page.getByTestId("confirm-ingredients").click();
  const card = page.getByTestId("medicine-result").first();
  await expect(card).toHaveAttribute("data-pending", "true");
  await expect(card).toContainText("This needs internet");

  await context.setOffline(false);
  await expect(page.getByTestId("medicine-result").first().getByTestId("pair-card")).toHaveCount(1, { timeout: 20_000 });
  await expect(page.getByTestId("medicine-result").first()).toContainText("Severity (AI estimate): Moderate");
});

test("offline: voice is measured on the device and explained later", async ({ page, context }) => {
  await open(page, "/voice");
  await context.setOffline(true);
  await page.getByTestId("voice-agree").click();
  await page.getByTestId("try-sample-voice").click();
  await expect(page.getByTestId("voice-queued")).toBeVisible({ timeout: 30_000 });
  await page.getByTestId("show-measurements").click();
  await expect(page.getByTestId("voice-result").first()).toContainText("Waiting for internet");
  await context.setOffline(false);
  await expect(page.getByTestId("voice-result").first()).toContainText("MOCK_VOICE_SUMMARY", { timeout: 20_000 });
});

test("the app shell opens offline after the first visit (service worker)", async ({ page, context }) => {
  await page.goto("/?notour");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // Wait until the worker controls the page and has cached the shell.
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 20_000 }).toBe(true);
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).length), { timeout: 20_000 }).toBeGreaterThan(0);
  await context.setOffline(true);
  await page.goto("/voice");
  await expect(page.getByTestId("voice-check")).toBeVisible();
  await expect(page.getByTestId("offline-banner")).toBeVisible();
  await context.setOffline(false);
});
