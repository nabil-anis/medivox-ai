import type { Page } from "@playwright/test";
import { expect, open, test, unexpected } from "./fixtures";

async function startAgent(page: Page) {
  await open(page, "/assistant");
  await page.getByTestId("agent-agree").click();
}

async function say(page: Page, text: string) {
  await page.getByLabel("Type a message to Noor").fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
}

test("Noor checks two medicines from Roman Urdu text, grounded in openFDA, and saves the result", async ({ page, consoleErrors }) => {
  await startAgent(page);
  await page.getByTestId("agent-example").first().click(); // "Panadol aur Brufen ek saath le sakti hoon?"
  const reply = page.getByTestId("agent-reply").last();
  await expect(reply.getByTestId("agent-reply-text")).toContainText("MOCK_UR", { timeout: 20_000 });
  // Replies in Urdu (the language spoken), right to left.
  await expect(reply.getByTestId("agent-reply-text")).toHaveAttribute("dir", "rtl");
  // The safety layer removed the model's "safe" claim.
  await expect(reply.getByTestId("agent-reply-text")).not.toContainText("safe");
  // Next steps always include a pharmacist or doctor after a check.
  await expect(reply).toContainText(/pharmacist|فارماسسٹ/);
  // The grounded result card is shown and saved to the profile.
  await expect(reply.getByTestId("medicine-result")).toBeVisible();
  await expect(page.getByTestId("toast")).toContainText("Saved to Me's medicine checks.");
  await reply.getByText("What Noor did").click();
  await expect(reply).toContainText("Checked official drug labels");
  await page.goto("/medicines");
  await expect(page.getByTestId("medicine-result")).toHaveCount(1);
  expect(unexpected(consoleErrors)).toEqual([]);
});

test("asks a follow-up only when needed, then remembers the first medicine", async ({ page }) => {
  await startAgent(page);
  await say(page, "Warfarin ke saath kya lena theek hai, I want to check");
  const first = page.getByTestId("agent-reply").last();
  await expect(first.getByTestId("agent-followup")).toContainText(/second medicine|دوسری دوا/, { timeout: 20_000 });
  await say(page, "Panadol");
  const second = page.getByTestId("agent-reply").last();
  await expect(second.getByTestId("agent-reply-text")).toContainText(/(acetaminophen\+warfarin|warfarin\+acetaminophen):interaction_found:moderate/, { timeout: 20_000 });
  await expect(second.getByTestId("agent-followup")).toHaveCount(0);
  // Memory survives a reload (this tab only).
  await page.reload();
  await expect(page.getByTestId("agent-reply")).toHaveCount(2);
});

test("answers in Arabic when asked, right to left", async ({ page }) => {
  await startAgent(page);
  await say(page, "Panadol aur warfarin ke baare mein Arabic mein batao");
  const text = page.getByTestId("agent-reply").last().getByTestId("agent-reply-text");
  await expect(text).toContainText("MOCK_AR", { timeout: 20_000 });
  await expect(text).toHaveAttribute("lang", "ar");
  await expect(text).toHaveAttribute("dir", "rtl");
});

test("compares alternatives against what the user takes", async ({ page }) => {
  await startAgent(page);
  await say(page, "I take warfarin. Is Panadol or Brufen better for a headache?");
  const cmp = page.getByTestId("agent-comparison");
  await expect(cmp).toBeVisible({ timeout: 20_000 });
  await expect(cmp).toContainText("Fewest label interactions: Panadol");
  await expect(cmp).toContainText("Price and availability are not known");
});

test("detects an emergency in Roman Urdu and escalates first", async ({ page }) => {
  await startAgent(page);
  await say(page, "mujhe seene mein dard hai");
  const em = page.getByTestId("agent-emergency");
  await expect(em).toBeVisible({ timeout: 20_000 });
  await expect(em.getByRole("link", { name: "Call Rescue 1122" })).toHaveAttribute("href", "tel:1122");
});

test("voice in, voice out: microphone clip is understood and the reply is spoken", async ({ page }) => {
  // Synthetic speech: 1.5 s of voice, then silence so end-of-speech is detected automatically.
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext();
      await ctx.resume();
      const dest = ctx.createMediaStreamDestination();
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = 180;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.setValueAtTime(0.3, ctx.currentTime + 0.3);
      gain.gain.setValueAtTime(0, ctx.currentTime + 1.8);
      osc.connect(gain).connect(dest);
      osc.start();
      return dest.stream;
    };
  });
  const requests: { audio?: unknown; speak?: boolean }[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/agent")) requests.push(JSON.parse(r.postData() ?? "{}"));
  });
  const responses: { audio: unknown }[] = [];
  page.on("response", async (r) => {
    if (r.url().endsWith("/api/agent")) responses.push(await r.json());
  });
  await startAgent(page);
  await page.getByTestId("agent-mic").click();
  await expect(page.getByTestId("agent-phase")).toContainText("Listening");
  // Sends automatically after the speaker stops.
  await expect(page.getByTestId("agent-user").last()).toContainText("Panadol aur warfarin ek saath le sakta hoon?", { timeout: 20_000 });
  await expect(page.getByTestId("agent-reply").last().getByTestId("medicine-result")).toBeVisible();
  expect(requests[0]!.audio).toBeTruthy();
  expect(requests[0]!.speak).toBe(true);
  // Gemini text-to-speech audio came back (played in the page).
  expect(responses[0]!.audio).toBeTruthy();
});

test("agent API needs a key and validates input", async ({ request }) => {
  const noKey = await request.post("http://127.0.0.1:3101/api/agent", { data: { text: "Panadol aur Brufen?" } });
  expect(noKey.status()).toBe(503);
  const both = await request.post("/api/agent", { data: { text: "x", audio: { mimeType: "audio/wav", data: "A".repeat(200) } } });
  expect(both.status()).toBe(400);
});
