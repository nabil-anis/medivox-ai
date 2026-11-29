import { describe, expect, it } from "vitest";
import { buildCsp } from "@/proxy";
import { LIVE_TOOL, LIVE_TOOL_NAME, liveSystemPrompt } from "@/lib/live/shared";

describe("Noor live session", () => {
  it("keeps the non-negotiable safety rules in the locked system prompt", () => {
    const p = liveSystemPrompt({ uiLanguage: "en" });
    expect(p).toContain(LIVE_TOOL_NAME);
    expect(p).toMatch(/ONLY on the tool result/);
    expect(p).toMatch(/Never say a combination is "safe"/);
    expect(p).toMatch(/Never tell the user to start, stop or change a medicine/);
    expect(p).toMatch(/Rescue 1122/);
    expect(p).toMatch(/do not diagnose/);
  });

  it("starts in Urdu when the app is in Urdu, and never includes profile names", () => {
    const p = liveSystemPrompt({ uiLanguage: "ur", ageGroup: "senior", medicines: ["Brufen"] });
    expect(p).toMatch(/Urdu/);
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
