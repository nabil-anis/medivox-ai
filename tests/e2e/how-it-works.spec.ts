import { expect, open, test, unexpected } from "./fixtures";

test("architecture page explains the three layers (replaces the 3D model)", async ({ page, consoleErrors }) => {
  await open(page, "/how-it-works");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("How MediVox is built.");
  const arch = page.getByTestId("architecture");
  for (const layer of ["On your device", "MediVox server", "External services"]) await expect(arch).toContainText(layer);
  await expect(arch).toContainText("Pharmacology engine");
  expect(unexpected(consoleErrors)).toEqual([]);
});
