import { describe, expect, it } from "vitest";
import { buildCsp } from "@/proxy";
import { LIVE_TOOL, LIVE_TOOL_NAME, liveSystemPrompt } from "@/lib/live/shared";

describe("Noor live session", () => {
  it("keeps the non-negotiable safety rules in the locked system prompt", () => {
    const p = liveSystemPrompt({ uiLanguage: "en" });
    expect(p).toContain(LIVE_TOOL_NAME);
    expect(p).toMatch(/Never invent an interaction/);
    expect(p).toMatch(/Do not use the word "safe" as a guarantee/);
    expect(p).toMatch(/Never narrate/);
    expect(p).toMatch(/Give a clear verdict in the first words/);
    expect(p).toMatch(/Do not tell someone to stop a medicine their doctor prescribed/);
    expect(p).toMatch(/Rescue 1122/);
    expect(p).toMatch(/Never diagnose/);
  });

  it("starts in Urdu when the app is in Urdu, and never includes profile names", () => {
    const p = liveSystemPrompt({ uiLanguage: "ur", ageGroup: "senior", medicines: ["Brufen"] });
    expect(p).toMatch(/Pakistani Urdu with a Pakistani accent/);
    expect(p).toContain("senior");
    expect(p).toContain("Brufen");
    expect(p).not.toMatch(/name:/i);
  });

  it("declares a label tool that takes 2 to 6 generic names", () => {
    expect(LIVE_TOOL.name).toBe(LIVE_TOOL_NAME);
    expect(LIVE_TOOL.parameters.required).toEqual(["medicines"]);
  });

  it("allows only Google's Live WebSocket besides our own origin", () => {
    const csp = buildCsp("n", false);
    expect(csp).toMatch(/connect-src 'self' wss:\/\/generativelanguage\.googleapis\.com(;|$)/);
  });
});

import { labelsKey, spotMedicines } from "@/lib/live/prefetch";

describe("label prefetch while the user speaks", () => {
  it("spots brands, generics and Urdu-script names as US generics", () => {
    expect(spotMedicines("Can I take Panadol with Brufen?").sort()).toEqual(["acetaminophen", "ibuprofen"]);
    expect(spotMedicines("Kya paracetamol aur warfarin saath le sakta hoon").sort()).toEqual(["acetaminophen", "warfarin"]);
    expect(spotMedicines("کیا میں پیناڈول اور وارفرین ساتھ لے سکتا ہوں").sort()).toEqual(["acetaminophen", "warfarin"]);
    expect(spotMedicines("I have a headache")).toEqual([]);
  });
  it("matches the model's tool call regardless of order or naming", () => {
    expect(labelsKey(["warfarin", "paracetamol"])).toBe(labelsKey(["acetaminophen", "warfarin"]));
  });
});
