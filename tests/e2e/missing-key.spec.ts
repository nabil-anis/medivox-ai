import { expect, test } from "./fixtures";

const NO_KEY = "http://127.0.0.1:3101";

test("clear message instead of crashing when the API key is missing", async ({ page }) => {
  await page.goto(`${NO_KEY}/assistant?notour`);
  await page.getByTestId("noor-start").click();
  await expect(page.getByTestId("noor-status")).toContainText("Noor is not available right now");
  await expect(page.getByTestId("noor-start")).toBeVisible();
  // On-device features still work without a key.
  await page.goto(`${NO_KEY}/voice`);
  await page.getByTestId("voice-agree").click();
  await page.getByTestId("try-sample-voice").click();
  await expect(page.getByTestId("voice-error")).toContainText("not set up yet", { timeout: 30_000 });
  await page.getByTestId("show-measurements").click();
  await expect(page.getByTestId("voice-result").first()).toContainText("Measurements only");
});

test("API routes return missing_key, and rate limiting kicks in", async ({ request }) => {
  const res = await request.post(`${NO_KEY}/api/identify`, { data: { names: ["Panadol", "Coumadin"] } });
  expect(res.status()).toBe(503);
  expect((await res.json()).error.code).toBe("missing_key");
  expect(await (await request.get(`${NO_KEY}/api/health`)).json()).toEqual({ configured: false });
  const body = { medicines: [{ name: "A", ingredients: ["aspirin"] }, { name: "B", ingredients: ["warfarin"] }] };
  const codes: number[] = [];
  for (let i = 0; i < 8; i++) codes.push((await request.post(`${NO_KEY}/api/check`, { data: body })).status());
  expect(codes).toContain(429);
});
