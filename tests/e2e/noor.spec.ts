import { expect, test, unexpected } from "./fixtures";

// Noor's real-time voice call against a mock Gemini Live server (fake microphone).
test("Noor live: hears the question, checks the FDA labels, answers aloud with captions", async ({ page, consoleErrors }) => {
  await page.goto("/assistant?notour");
  await page.getByTestId("noor-start").click();
  await expect(page.getByTestId("noor-end")).toBeVisible();
  // The fake microphone streams audio; the mock "hears" a question after a few chunks.
  const captions = page.getByTestId("noor-captions");
  await expect(captions).toContainText("Can I take Panadol with warfarin?");
  await expect(captions).toContainText("MOCK_NOOR_REPLY");
  await expect(captions).toContainText("acetaminophen can raise your INR on warfarin");
  await expect(captions).not.toContainText("checking");
  // The label quotes come straight from openFDA (mock), not from the model.
  const labels = page.getByTestId("noor-labels");
  await expect(labels).toContainText("Panadol + warfarin");
  await expect(labels).toContainText("Acetaminophen, especially at doses above 2 g per day");
  await page.getByTestId("noor-end").click();
  await expect(page.getByTestId("noor-start")).toBeVisible();
  expect(unexpected(consoleErrors)).toEqual([]);
});

test("Noor live: typed emergency shows call buttons at once", async ({ page }) => {
  await page.goto("/assistant?notour");
  await page.getByTestId("noor-start").click();
  await expect(page.getByTestId("noor-end")).toBeVisible();
  await page.getByRole("button", { name: "Type instead" }).click();
  await page.getByTestId("noor-text").fill("I have chest pain after my medicine");
  await page.getByRole("button", { name: "Send" }).click();
  const alert = page.getByTestId("noor-emergency");
  await expect(alert).toBeVisible();
  await expect(alert.getByRole("link", { name: "Call Rescue 1122" })).toHaveAttribute("href", "tel:1122");
  await expect(page.getByTestId("noor-captions")).toContainText("Please call Rescue 1122 now.");
});

test("Noor is the home page hero and the other tools are one tap away", async ({ page }) => {
  await page.goto("/?notour");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Ask about any two medicines.");
  await expect(page.getByTestId("noor-start")).toBeVisible();
  await page.getByTestId("row-medicines").click();
  await expect(page).toHaveURL(/\/medicines/);
  await expect(page.getByTestId("medicine-checker")).toBeVisible();
  await expect(page.getByTestId("footer")).toHaveText("Educational tool, not medical advice.");
});

test("Noor live: if the latency settings are rejected, the call reconnects without them", async ({ page, request }) => {
  await request.post("http://127.0.0.1:4010/mock/reject-tuning?on=1");
  try {
    await page.goto("/assistant?notour");
    await page.getByTestId("noor-start").click();
    await expect(page.getByTestId("noor-captions")).toContainText("MOCK_NOOR_REPLY", { timeout: 20_000 });
    await expect(page.getByTestId("noor-status")).not.toContainText("call ended");
  } finally {
    await request.post("http://127.0.0.1:4010/mock/reject-tuning?on=0");
  }
});
