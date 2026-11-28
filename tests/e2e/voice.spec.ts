import { deniedMicrophone, expect, fakeMicrophone, open, test, unexpected } from "./fixtures";

test("full Voice Screening flow: consent, 10 s recording, on-device measures, explanation, saved", async ({ page, consoleErrors }) => {
  test.setTimeout(90_000);
  await fakeMicrophone(page);
  const bodies: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/explain-voice")) bodies.push(r.postData() ?? "");
  });
  await open(page, "/voice");
  const card = page.getByTestId("voice-check");
  await expect(card.getByText(/never uploaded/)).toBeVisible();
  await page.getByTestId("voice-agree").click();
  await card.getByLabel(/Anything you want to mention/).fill("Just testing");
  await page.getByTestId("start-recording").click();
  await expect(page.getByTestId("live-waveform")).toBeVisible();
  await expect(page.getByText('Now say a steady "aaah"')).toBeVisible({ timeout: 5000 });

  const result = page.getByTestId("voice-result").first();
  await expect(result).toBeVisible({ timeout: 30_000 });
  await expect(result.getByText("MOCK_VOICE_SUMMARY")).toBeVisible();
  // Server replaced the AI's made-up value with the measured one (~150 Hz).
  await expect(result.getByText(/999 Hz/)).toHaveCount(0);
  const pitch = parseFloat(await result.locator("dd").first().innerText());
  expect(Math.abs(pitch - 150)).toBeLessThan(3);
  await expect(result.getByTestId("quality-badge")).toHaveText(/Recording quality: (good|fair)/);
  await expect(result.getByText(/see a doctor/)).toBeVisible();
  await expect(result.getByRole("img", { name: /Spectrum of your voice/ })).toBeVisible();

  // Only numbers and the note were sent: no audio.
  expect(bodies).toHaveLength(1);
  const sent = JSON.parse(bodies[0]!);
  expect(Object.keys(sent).sort()).toEqual(["features", "language", "quality", "userNote"]);
  expect(bodies[0]!.length).toBeLessThan(2000);

  await expect(page.getByText("Trends appear after 3 sessions. 1 so far.")).toBeVisible();
  expect(unexpected(consoleErrors)).toEqual([]);
});

test("sample voice works without a microphone", async ({ page }) => {
  await open(page, "/voice");
  await page.getByTestId("voice-agree").click();
  await page.getByTestId("try-sample-voice").click();
  const result = page.getByTestId("voice-result").first();
  await expect(result).toBeVisible({ timeout: 30_000 });
  await expect(result.getByText("Sample", { exact: true })).toBeVisible();
});

test("quality check rejects a silent recording and says how to fix it", async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext();
      await ctx.resume();
      return ctx.createMediaStreamDestination().stream;
    };
  });
  await open(page, "/voice");
  await page.getByTestId("voice-agree").click();
  await page.getByTestId("start-recording").click();
  const rejected = page.getByTestId("quality-rejected");
  await expect(rejected).toBeVisible({ timeout: 30_000 });
  await expect(rejected.getByText("We could not hear any sound")).toBeVisible();
});

test("friendly message when microphone permission is denied", async ({ page }) => {
  await deniedMicrophone(page);
  await open(page, "/voice");
  await page.getByTestId("voice-agree").click();
  await page.getByTestId("start-recording").click();
  await expect(page.getByTestId("mic-error")).toContainText("Microphone access was blocked");
});

test("server never accepts audio", async ({ request }) => {
  const res = await request.post("/api/explain-voice", { data: { features: {}, quality: "good", audioWavBase64: "UklGRg==" } });
  expect(res.status()).toBe(400);
});
