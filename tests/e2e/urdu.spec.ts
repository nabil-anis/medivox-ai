import { expect, open, runCheck, test, unexpected } from "./fixtures";

test("switching to Urdu gives a right-to-left layout, Urdu text and AI answers in Urdu", async ({ page, consoleErrors }) => {
  await open(page, "/");
  await page.getByRole("button", { name: "Switch language to Urdu" }).first().click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "ur");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("کسی بھی دو دواؤں کے بارے میں پوچھیں۔");
  await expect(page.getByTestId("footer")).toHaveText("تعلیمی ٹول، طبی مشورہ نہیں۔");

  // The server renders Urdu directly on the next load (cookie), so there is no flash of English.
  const html = await (await page.request.get("/medicines")).text();
  expect(html).toMatch(/<html[^>]*lang="ur"[^>]*dir="rtl"/);

  await page.goto("/medicines");
  const result = await runCheck(page, ["Panadol", "Coumadin"]);
  await expect(result).toContainText("MOCK_UR", { timeout: 20_000 });
  await expect(result).toContainText("شدت (AI کا اندازہ): درمیانی");
  expect(unexpected(consoleErrors)).toEqual([]);
});

test("Urdu read-aloud shows a clear message when the device has no Urdu voice", async ({ page }) => {
  await page.context().addCookies([{ name: "medivox-lang", value: "ur", url: "http://127.0.0.1:3100" }]);
  await page.addInitScript(() => {
    // Simulate a device with only an English voice.
    Object.defineProperty(window.speechSynthesis, "getVoices", { value: () => [{ lang: "en-US", name: "English", default: true, localService: true, voiceURI: "en" }] });
  });
  await open(page, "/voice");
  await page.getByTestId("voice-agree").click();
  await page.getByTestId("try-sample-voice").click();
  await page.getByTestId("voice-result").first().getByRole("button", { name: "یہ نتیجہ بلند آواز میں سنیں" }).click();
  await expect(page.getByTestId("listen-note")).toContainText("اردو آواز موجود نہیں");
});
