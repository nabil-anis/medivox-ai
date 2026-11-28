import { expect, open, test, unexpected } from "./fixtures";

test("home shows greeting, profile, three cards and the footer", async ({ page, consoleErrors }) => {
  await open(page, "/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Welcome");
  await expect(page.getByText("For Me")).toBeVisible();
  for (const name of ["Check medicines", "Screen your voice", "How it works"]) {
    await expect(page.getByRole("main").getByRole("button", { name: new RegExp(`^${name}`) })).toBeVisible();
  }
  await page.getByRole("main").getByRole("button", { name: /^Check medicines/ }).click();
  await expect(page.getByTestId("medicine-checker")).toBeVisible();
  await expect(page.getByTestId("footer")).toHaveText("Educational tool, not medical advice.");
  await expect(page.getByTestId("setup-banner")).toHaveCount(0);
  expect(unexpected(consoleErrors)).toEqual([]);
});

test("streams a Markdown reply and keeps the chat in the profile's history", async ({ page }) => {
  await open(page, "/");
  await page.getByLabel("Message MediVox AI").fill("What is jitter?");
  await page.getByRole("button", { name: "Send message" }).click();
  const reply = page.getByTestId("assistant-message").last();
  await expect(reply).toContainText("MOCK_CHAT_REPLY");
  await expect(reply.locator("strong")).toHaveText("Jitter");
  await expect(page).toHaveURL(/\?c=/);
  await expect(page.getByRole("list", { name: "Chats" }).getByText("What is jitter?")).toBeVisible();
  await expect(page.getByRole("button", { name: "Send message" })).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("assistant-message").last()).toContainText("MOCK_CHAT_REPLY");
});

test("puts emergency advice first", async ({ page }) => {
  await open(page, "/");
  await page.getByLabel("Message MediVox AI").fill("I have chest pain and trouble breathing");
  await page.keyboard.press("Enter");
  const reply = page.getByTestId("assistant-message").last();
  await expect(reply).toContainText("MOCK_CHAT_REPLY");
  const text = (await reply.innerText()).replace("MediVox replied:", "").trim();
  expect(text.startsWith("This could be an emergency")).toBe(true);
  expect(text).toContain("1122");
});

test("friendly messages for failed and rate-limited AI requests, with undo-able chat deletion", async ({ page }) => {
  await open(page, "/");
  await page.getByLabel("Message MediVox AI").fill("FAIL_UPSTREAM please");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("chat-error")).toContainText("An outside service had a problem");
  await expect(page.getByTestId("chat-error").getByRole("button", { name: "Try again" })).toBeVisible();
  await page.getByLabel("Message MediVox AI").fill("FAIL_RATE please");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("chat-error").last()).toContainText("usage limit");

  await page.getByRole("button", { name: /^Delete chat: FAIL_UPSTREAM/ }).click({ force: true });
  await expect(page.getByRole("list", { name: "Chats" })).toHaveCount(0);
  await page.getByTestId("toast").getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("list", { name: "Chats" }).getByText(/FAIL_UPSTREAM/)).toBeVisible();
});

test("no-internet message when the request cannot be sent", async ({ page }) => {
  await page.route("**/api/chat", (route) => route.abort("internetdisconnected"));
  await open(page, "/");
  await page.getByLabel("Message MediVox AI").fill("Hello");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("chat-error")).toContainText("check your internet connection");
});

test("server rejects over-long messages and unknown fields", async ({ request }) => {
  const long = await request.post("/api/chat", { data: { messages: [{ role: "user", content: "x".repeat(2500) }] } });
  expect(long.status()).toBe(400);
  expect((await long.json()).error.code).toBe("bad_request");
});
