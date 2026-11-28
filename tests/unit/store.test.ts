import { describe, expect, it } from "vitest";
import { makeDemoProfile } from "@/lib/demo";
import { decrypt, encrypt, isEnvelope, newKey } from "@/lib/store/crypto";
import {
  activeProfile,
  addCheck,
  addProfile,
  addVoiceSession,
  createDefaultData,
  deleteCheck,
  deleteProfile,
  dequeue,
  enqueue,
  exportProfiles,
  importProfiles,
  newProfile,
  restoreProfile,
  setActiveProfile,
  updateProfile,
} from "@/lib/store/ops";
import { appDataSchema, exportFileSchema } from "@/lib/store/schema";

describe("profiles", () => {
  it("creates valid default data with one active profile", () => {
    const d = createDefaultData("Me");
    expect(appDataSchema.safeParse(d).success).toBe(true);
    expect(activeProfile(d).name).toBe("Me");
  });

  it("keeps each profile's data apart", () => {
    let d = createDefaultData("Me");
    const mum = newProfile("Mum", "older");
    d = addProfile(d, mum, false);
    d = addCheck(d, mum.id, { id: "c1", createdAt: 1, medicines: [], result: null, language: "en" });
    expect(d.profiles.find((p) => p.id === mum.id)!.checks).toHaveLength(1);
    expect(activeProfile(d).checks).toHaveLength(0);
  });

  it("switches, edits and never deletes the last profile", () => {
    let d = createDefaultData("Me");
    const only = d.profiles[0]!;
    expect(deleteProfile(d, only.id)).toBe(d);
    const kid = newProfile("Ali", "child");
    d = addProfile(d, kid);
    expect(d.activeProfileId).toBe(kid.id);
    d = setActiveProfile(d, only.id);
    d = updateProfile(d, kid.id, { medicines: ["Calpol"] });
    expect(d.profiles[1]!.medicines).toEqual(["Calpol"]);
  });

  it("deleting the active profile switches to another, and undo restores it in place", () => {
    let d = createDefaultData("Me");
    const a = newProfile("A");
    d = addProfile(d, a); // active
    d = enqueue(d, { id: "q", profileId: a.id, kind: "check", refId: "x", createdAt: 1 });
    const after = deleteProfile(d, a.id);
    expect(after.profiles).toHaveLength(1);
    expect(after.activeProfileId).toBe(d.profiles[0]!.id);
    expect(after.queue).toHaveLength(0);
    const restored = restoreProfile(after, a, 1, true);
    expect(restored.profiles.map((p) => p.id)).toEqual(d.profiles.map((p) => p.id));
    expect(restored.activeProfileId).toBe(a.id);
  });

  it("removing a record also removes its queued request", () => {
    let d = createDefaultData("Me");
    const pid = d.profiles[0]!.id;
    d = addCheck(d, pid, { id: "c1", createdAt: 1, medicines: [], result: null, pending: true, language: "en" });
    d = enqueue(d, { id: "q1", profileId: pid, kind: "check", refId: "c1", createdAt: 1 });
    expect(deleteCheck(d, pid, "c1").queue).toHaveLength(0);
    expect(dequeue(d, "c1").queue).toHaveLength(0);
  });

  it("orders voice sessions by time", () => {
    let d = createDefaultData("Me");
    const pid = d.profiles[0]!.id;
    const demo = makeDemoProfile("en", 10 ** 12);
    const [s1, s2] = demo.voiceSessions;
    d = addVoiceSession(d, pid, s2!);
    d = addVoiceSession(d, pid, s1!);
    expect(activeProfile(d).voiceSessions.map((s) => s.id)).toEqual([s1!.id, s2!.id]);
  });
});

describe("export and import", () => {
  it("round-trips through JSON and gives imported profiles new ids", () => {
    let d = createDefaultData("Me");
    d = addProfile(d, makeDemoProfile("ur"), false);
    const file = JSON.parse(JSON.stringify(exportProfiles(d)));
    const parsed = exportFileSchema.parse(file);
    const { data, added } = importProfiles(createDefaultData("Me"), parsed);
    expect(added).toBe(2);
    expect(data.profiles).toHaveLength(3);
    const ids = data.profiles.map((p) => p.id);
    expect(new Set(ids).size).toBe(3);
    expect(ids).not.toContain(d.profiles[1]!.id);
  });

  it("exports a single profile", () => {
    let d = createDefaultData("Me");
    const p = newProfile("Dad");
    d = addProfile(d, p);
    expect(exportProfiles(d, [p.id]).profiles.map((x) => x.name)).toEqual(["Dad"]);
  });

  it("rejects files that are not MediVox exports", () => {
    expect(exportFileSchema.safeParse({ app: "other", version: 1, exportedAt: 1, profiles: [] }).success).toBe(false);
    expect(exportFileSchema.safeParse({ app: "medivox", version: 1, exportedAt: 1, profiles: [{ name: "<script>" }] }).success).toBe(false);
  });

  it("never exceeds the profile limit when importing", () => {
    let d = createDefaultData("Me");
    for (let i = 0; i < 11; i++) d = addProfile(d, newProfile(`P${i}`), false);
    const file = exportProfiles(d);
    expect(importProfiles(d, file).added).toBe(0);
  });

  it("the demo profile is valid and clearly marked as sample data", () => {
    for (const lang of ["en", "ur"] as const) {
      const demo = makeDemoProfile(lang);
      expect(demo.demo).toBe(true);
      expect(demo.voiceSessions.every((s) => s.sample)).toBe(true);
      expect(demo.checks.every((c) => c.sample)).toBe(true);
      expect(appDataSchema.safeParse({ ...createDefaultData("Me"), profiles: [demo], activeProfileId: demo.id }).success).toBe(true);
    }
  });
});

describe("encryption (Web Crypto)", () => {
  it("encrypts, decrypts with the right passphrase and fails with a wrong one", async () => {
    const km = await newKey("correct horse battery");
    const env = await encrypt(JSON.stringify({ hello: "سلام" }), km);
    expect(isEnvelope(env)).toBe(true);
    expect(env.data).not.toContain("hello");
    const { plain } = await decrypt(env, "correct horse battery");
    expect(JSON.parse(plain)).toEqual({ hello: "سلام" });
    await expect(decrypt(env, "wrong passphrase")).rejects.toBeTruthy();
  });
});
