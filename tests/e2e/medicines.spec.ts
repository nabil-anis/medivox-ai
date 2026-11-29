import { addMedicines, expect, open, runCheck, test, TINY_PNG, unexpected } from "./fixtures";

test("full check: confirmation, Mild/Moderate/Severe, quote verification, food notes, no 'safe'", async ({ page, consoleErrors }) => {
  await open(page, "/medicines");
  await addMedicines(page, ["Panadol", "Coumadin", "Amoxil", "Xyzzyplex"]);
  await expect(page.getByTestId("medicine-chip")).toHaveCount(4);
  await page.getByTestId("find-ingredients").click();
  const rows = page.getByTestId("confirm-row");
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(0).getByText("acetaminophen")).toBeVisible();
  await expect(rows.nth(3).getByTestId("unknown-medicine")).toBeVisible();
  await expect(page.getByTestId("confirm-ingredients")).toBeDisabled();
  await rows.nth(3).getByRole("button", { name: /Remove Xyzzyplex/ }).click();
  await page.getByTestId("confirm-ingredients").click();

  const result = page.getByTestId("medicine-result").first();
  await expect(result).toBeVisible({ timeout: 20_000 });
  await expect(result.getByTestId("pair-card")).toHaveCount(3);
  await expect(result.locator('[data-severity="moderate"]').first()).toContainText("Overall: Moderate");

  const found = result.locator('[data-status="interaction_found"]');
  await expect(found).toHaveCount(1);
  await expect(found).toContainText("Severity (AI estimate): Moderate");
  await found.getByRole("button", { name: "Show details" }).click();
  await expect(found).toContainText("may increase the INR and the risk of bleeding");
  await expect(found.getByRole("link", { name: /openFDA drug label/ }).first()).toBeVisible();

  const insufficient = result.locator('[data-status="insufficient_data"]');
  await expect(insufficient).toContainText("could not be found word for word");
  await expect(result.locator('[data-status="none_found_in_labels"]')).toContainText("This does not mean there is none.");

  // Food notes: the verified alcohol note is kept, the invented one is dropped.
  await expect(result.getByTestId("food-note")).toHaveCount(1);
  await expect(result.getByTestId("food-note")).toContainText("alcoholic drinks");
  expect((await result.innerText()).match(/\bsafe\b/i)).toBeNull();

  // Saved to the profile's history (reload keeps it).
  await page.reload();
  await expect(page.getByRole("heading", { name: "Earlier checks" })).toBeVisible();
  await expect(page.getByTestId("medicine-result")).toHaveCount(1);
  expect(unexpected(consoleErrors)).toEqual([]);
});

test("pharmacist card: generated image with questions only, share and download", async ({ page }) => {
  await open(page, "/medicines");
  const result = await runCheck(page, ["Panadol", "Coumadin"]);
  await result.getByTestId("share-card-button").click();
  const preview = page.getByTestId("share-preview");
  await expect(preview).toBeVisible({ timeout: 15_000 });
  const alt = (await preview.getAttribute("alt")) ?? "";
  expect(alt).toContain("Should my INR be checked more often?");
  expect(alt).not.toContain("Stop taking");
  expect(alt).toContain("Highest label risk: Moderate");
  const download = page.waitForEvent("download");
  await page.getByTestId("share-download").click();
  expect((await download).suggestedFilename()).toMatch(/^medivox-pharmacist-card-.*\.png$/);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("share-dialog")).toHaveCount(0);
});

test("add medicines from a photo (Gemini vision)", async ({ page }) => {
  await open(page, "/medicines");
  await page.getByTestId("photo-input").setInputFiles({ name: "pack.png", mimeType: "image/png", buffer: TINY_PNG });
  await expect(page.getByTestId("medicine-chip")).toHaveCount(2);
  await page.getByTestId("find-ingredients").click();
  await expect(page.getByTestId("confirm-row").nth(1).getByText("warfarin")).toBeVisible();
});

test("a medicine with no openFDA label gives insufficient data, not a guess", async ({ page }) => {
  await open(page, "/medicines");
  await addMedicines(page, ["Coumadin", "Xyzzyplex"]);
  await page.getByTestId("find-ingredients").click();
  const row = page.getByTestId("confirm-row").nth(1);
  await row.getByPlaceholder("Add ingredient").fill("unobtainium");
  await row.getByPlaceholder("Add ingredient").press("Enter");
  await page.getByTestId("confirm-ingredients").click();
  const card = page.getByTestId("pair-card");
  await expect(card).toHaveAttribute("data-status", "insufficient_data", { timeout: 20_000 });
  await expect(card).toContainText("No openFDA label");
});

test("friendly message when identifying fails", async ({ page }) => {
  await page.route("**/api/identify", (route) => route.abort("failed"));
  await open(page, "/medicines");
  await addMedicines(page, ["Panadol", "Coumadin"]);
  await page.getByTestId("find-ingredients").click();
  // A network failure falls back to on-device guesses that the user must confirm.
  await expect(page.getByText(/ingredients were guessed on this device/)).toBeVisible();
  await expect(page.getByTestId("confirm-row").first().getByText("acetaminophen")).toBeVisible();
});

test("rejects images that are not what they claim", async ({ request }) => {
  const res = await request.post("/api/identify", { data: { image: { mimeType: "image/png", data: Buffer.from("<svg>" + "x".repeat(200)).toString("base64") } } });
  expect(res.status()).toBe(400);
});

test("foods and herbs with no FDA label get a clearly marked answer from Gemini's pharmacist knowledge", async ({ request }) => {
  const res = await request.post("/api/check", {
    data: { medicines: [{ name: "Warfarin", ingredients: ["warfarin"] }, { name: "Karela juice", ingredients: ["karela juice"] }] },
  });
  expect(res.ok()).toBeTruthy();
  const pair = (await res.json()).pairs[0];
  expect(pair.basis).toBe("ai");
  expect(pair.status).toBe("interaction_found");
  expect(pair.explanation).toContain("MOCK_AI_PAIR");
  expect(pair.source).toContain("no FDA label for karela juice");
});
