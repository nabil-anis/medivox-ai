import { readFile } from "node:fs/promises";
import { expect, open, runCheck, test } from "./fixtures";

test("family profiles keep data apart; delete has undo; export and import work", async ({ page }) => {
  await open(page, "/medicines");
  await runCheck(page, ["Panadol", "Coumadin"]);
  await expect(page.getByTestId("medicine-result")).toHaveCount(1);

  // Add a second profile; it becomes active and has no checks.
  await page.goto("/profiles");
  await page.getByTestId("add-profile").click();
  const form = page.getByTestId("profile-form");
  await form.getByLabel("Name").fill("Ammi");
  await form.getByLabel(/Older adult/).check();
  await form.getByLabel("Usual medicines").fill("Brufen");
  await form.getByLabel("Usual medicines").press("Enter");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("profile-switcher").first()).toHaveAccessibleName(new RegExp("Ammi"));
  await page.goto("/medicines");
  await expect(page.getByText("No checks yet for Ammi.")).toBeVisible();
  await expect(page.getByText("Usual medicines for Ammi:")).toBeVisible();

  // Switch back with the quick switcher.
  await page.getByTestId("profile-switcher").first().click();
  await page.getByRole("menuitemradio", { name: /Me/ }).click();
  await expect(page.getByTestId("medicine-result")).toHaveCount(1);

  // Export one profile.
  await page.goto("/profiles");
  const card = page.getByTestId("profile-card").filter({ hasText: "Ammi" });
  const dl = page.waitForEvent("download");
  await card.getByRole("button", { name: "Export" }).click();
  const file = await (await dl).path();
  const exported = JSON.parse(await readFile(file!, "utf8"));
  expect(exported.app).toBe("medivox");
  expect(exported.profiles.map((p: { name: string }) => p.name)).toEqual(["Ammi"]);

  // Delete with undo.
  await card.getByRole("button", { name: /Delete/ }).click();
  await expect(page.getByTestId("profile-card")).toHaveCount(1);
  await page.getByTestId("toast").getByRole("button", { name: "Undo" }).click();
  await expect(page.getByTestId("profile-card")).toHaveCount(2);

  // Import the exported file (adds a copy).
  await page.goto("/settings");
  await page.getByTestId("import-input").setInputFiles(file!);
  await expect(page.getByTestId("toast")).toContainText("Imported 1 profile(s).");
  await page.goto("/profiles");
  await expect(page.getByTestId("profile-card")).toHaveCount(3);
});

test("delete all my data, and encryption with a passphrase", async ({ page }) => {
  await open(page, "/settings");
  await page.getByLabel("Passphrase (at least 8 characters)").fill("correct horse");
  await page.getByLabel("Repeat passphrase").fill("correct horse");
  await page.getByRole("button", { name: "Turn on encryption" }).click();
  await expect(page.getByText("Data is encrypted on this device.").first()).toBeVisible();
  const stored = await page.evaluate(() => localStorage.getItem("medivox.data.v1"));
  expect(stored).toContain("medivoxEncrypted");
  expect(stored).not.toContain("profiles");

  await page.reload();
  await expect(page.getByText("Your data is locked")).toBeVisible();
  await page.getByLabel("Passphrase (at least 8 characters)").fill("wrong one!");
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(page.getByText("That passphrase did not work.")).toBeVisible();
  await page.getByLabel("Passphrase (at least 8 characters)").fill("correct horse");
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();

  page.once("dialog", (d) => void d.accept());
  await page.getByTestId("delete-all").click();
  await expect(page.getByTestId("toast")).toContainText("All data deleted.");
  const after = await page.evaluate(() => localStorage.getItem("medivox.data.v1"));
  expect(after).not.toContain("medivoxEncrypted");
});
