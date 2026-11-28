import { test as base, expect, type Page } from "@playwright/test";

/** Fails a test if the page logs a console error or throws. */
export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: async ({ page }, provide) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(err.message));
    await provide(errors);
  },
});

export { expect };

/** Ignore errors the test causes on purpose (failed requests return 4xx/5xx, or the network is cut). */
export function unexpected(errors: string[]): string[] {
  return errors.filter((e) => !/Failed to load resource|net::ERR_/.test(e));
}

/** Open a page without the first-visit tour (the opt-out is remembered for the session). */
export async function open(page: Page, path: string) {
  await page.goto(path + (path.includes("?") ? "&" : "?") + "notour");
}

/** Replace the microphone with a synthetic voice: silence for 1 s, then a 150 Hz voice-like tone, plus a little hiss. */
export async function fakeMicrophone(page: Page) {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext();
      await ctx.resume();
      const dest = ctx.createMediaStreamDestination();
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = 150;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1200;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.setValueAtTime(0.25, ctx.currentTime + 1.0);
      osc.connect(lp).connect(gain).connect(dest);
      osc.start();
      const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.0015;
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuf;
      noise.loop = true;
      noise.connect(dest);
      noise.start();
      return dest.stream;
    };
  });
}

export async function deniedMicrophone(page: Page) {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Permission denied", "NotAllowedError");
    };
  });
}

export async function addMedicines(page: Page, names: string[]) {
  const input = page.locator("#medicine-input");
  for (const name of names) {
    await input.fill(name);
    await input.press("Enter");
  }
}

/** Run a full medicine check from the Medicines page and wait for the result card. */
export async function runCheck(page: Page, names: string[]) {
  await addMedicines(page, names);
  await page.getByTestId("find-ingredients").click();
  await page.getByTestId("confirm-row").first().waitFor();
  await page.getByTestId("confirm-ingredients").click();
  return page.getByTestId("medicine-result").first();
}

/** A 1×1 PNG, enough for the browser to decode and resize. */
export const TINY_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
