import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against a production build (`npm run build` first) with
 * Gemini and openFDA replaced by a local mock server. Two app servers start:
 * one configured with a (fake) key and one with no key, to test the setup message.
 */
const MOCK = "http://127.0.0.1:4010";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 12_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:3100",
    trace: "off",
    launchOptions: { args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] },
  },
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"] }, testIgnore: /mobile\.spec\.ts/ },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: [
    { command: "node tests/e2e/mock-server.mjs", url: `${MOCK}/health`, reuseExistingServer: false },
    {
      command: "npx next start -p 3100 -H 127.0.0.1",
      url: "http://127.0.0.1:3100/api/health",
      reuseExistingServer: false,
      env: { GEMINI_API_KEY: "e2e-fake-key-not-real", GEMINI_MODEL: "mock-model", GEMINI_BASE_URL: MOCK, OPENFDA_BASE_URL: MOCK, RATE_LIMIT_SCALE: "50", GEMINI_TTS_MODEL: "mock-tts" },
    },
    {
      command: "npx next start -p 3101 -H 127.0.0.1",
      url: "http://127.0.0.1:3101/api/health",
      reuseExistingServer: false,
      env: { GEMINI_API_KEY: "", GEMINI_MODEL: "", OPENFDA_BASE_URL: MOCK },
    },
  ],
});
