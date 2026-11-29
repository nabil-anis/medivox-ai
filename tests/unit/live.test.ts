import { describe, expect, it } from "vitest";
import { buildCsp } from "@/proxy";
import { liveSystemPrompt } from "@/lib/live/shared";

describe("Noor live session (Ta'eed-style direct voice call)", () => {
  it("speaks Urdu first with a Pakistani accent, and treats Hindi-script transcripts as Urdu", () => {
    const p = liveSystemPrompt({ uiLanguage: "en" });
    expect(p).toMatch(/Speak Urdu \(اردو\) for all your responses/);
    expect(p).toMatch(/Pakistani accent/);
    expect(p).toMatch(/Hindi \(Devanagari\)/);
    expect(p).toMatch(/Only switch language if the user clearly asks/);
  });

  it("answers directly with a verdict and never narrates lookups", () => {
    const p = liveSystemPrompt({ uiLanguage: "ur" });
    expect(p).toMatch(/Give the verdict first/);
    expect(p).toMatch(/Never say "one moment", "let me check"/);
    expect(p).not.toMatch(/tool/i);
  });

  it("keeps the safety rules", () => {
    const p = liveSystemPrompt({ uiLanguage: "en" });
    expect(p).toMatch(/Never promise a combination is "safe"/);
    expect(p).toMatch(/Never tell someone to stop a medicine their doctor prescribed/);
    expect(p).toMatch(/Rescue 1122/);
    expect(p).toMatch(/Never diagnose/);
  });

  it("personalises without names", () => {
    const p = liveSystemPrompt({ uiLanguage: "ur", ageGroup: "senior", medicines: ["Brufen"] });
    expect(p).toContain("senior");
    expect(p).toContain("Brufen");
  });

  it("allows only Google's Live WebSocket besides our own origin", () => {
    expect(buildCsp("n", false)).toMatch(/connect-src 'self' wss:\/\/generativelanguage\.googleapis\.com(;|$)/);
  });
});
