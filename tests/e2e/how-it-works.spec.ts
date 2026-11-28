import { expect, open, test, unexpected } from "./fixtures";

test("3D page: overview, voice and medicine pipelines, controls and explanations", async ({ page, consoleErrors }) => {
  await open(page, "/how-it-works");
  const caption = page.getByTestId("step-caption");
  await expect(caption).toContainText("Step 1 of 4");
  await expect(caption).toContainText("Input");
  await expect(page.getByTestId("three-canvas").or(page.getByTestId("fallback-steps"))).toBeVisible();
  await page.getByRole("button", { name: "Next step", exact: true }).click();
  await expect(caption).toContainText("On-device analysis");
  await page.getByRole("button", { name: "Report", exact: true }).click();
  await expect(page.getByTestId("object-info")).toContainText("pharmacist card");

  await page.getByRole("tab", { name: "Voice pipeline" }).click();
  await expect(caption).toContainText("Step 1 of 6");
  await page.getByRole("button", { name: /Step 5: Numbers flow/ }).click();
  await expect(caption).toContainText("never uploaded");
  await page.getByLabel("Wobble amount").fill("0.8");
  await expect(caption).toContainText("Jitter and shimmer");
  await page.getByRole("button", { name: "Vocal folds", exact: true }).click();
  await expect(page.getByTestId("object-info")).toContainText("Their vibration rate is your pitch");

  await page.getByRole("tab", { name: "Medicine pipeline" }).click();
  await expect(caption).toContainText("Step 1 of 5");
  await page.getByRole("button", { name: "Play" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.getByRole("button", { name: "Pause" }).click();
  expect(unexpected(consoleErrors)).toEqual([]);
});

test("shows the 2D step list when WebGL is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    // @ts-expect-error simplified override for the test
    HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
      if (type === "webgl" || type === "webgl2" || type === "experimental-webgl") return null;
      return orig.call(this, type, ...rest);
    };
  });
  await open(page, "/how-it-works");
  await expect(page.getByTestId("fallback-steps")).toContainText("3D is not available");
  await page.getByRole("button", { name: "Next step", exact: true }).click();
  await expect(page.getByTestId("step-caption")).toContainText("Step 2 of 4");
});
