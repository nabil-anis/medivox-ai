/**
 * Pure operations on the app data. Every function returns a new object, which
 * keeps React updates simple and makes the logic easy to unit-test.
 */
import type { AgeGroup, AppData, Conversation, ExportFile, MedicineCheck, Profile, QueueItem, Settings, VoiceSession } from "./schema";

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function newProfile(name: string, ageGroup: AgeGroup = "adult", now = Date.now()): Profile {
  return { id: newId(), name: name.trim().slice(0, 40) || "Me", ageGroup, medicines: [], voiceSessions: [], checks: [], conversations: [], createdAt: now };
}

export function createDefaultData(defaultName = "Me"): AppData {
  const p = newProfile(defaultName);
  return { app: "medivox", version: 1, profiles: [p], activeProfileId: p.id, settings: { trendAlerts: true, speechRate: 1, tourDone: false, agentConsent: false }, queue: [] };
}

export function activeProfile(d: AppData): Profile {
  return d.profiles.find((p) => p.id === d.activeProfileId) ?? d.profiles[0]!;
}

function mapProfile(d: AppData, profileId: string, fn: (p: Profile) => Profile): AppData {
  return { ...d, profiles: d.profiles.map((p) => (p.id === profileId ? fn(p) : p)) };
}

export function addProfile(d: AppData, p: Profile, makeActive = true): AppData {
  return { ...d, profiles: [...d.profiles, p], activeProfileId: makeActive ? p.id : d.activeProfileId };
}

export function updateProfile(d: AppData, id: string, patch: Partial<Pick<Profile, "name" | "ageGroup" | "medicines">>): AppData {
  return mapProfile(d, id, (p) => ({ ...p, ...patch }));
}

/** Removes a profile and its queued requests. The last profile cannot be removed. */
export function deleteProfile(d: AppData, id: string): AppData {
  if (d.profiles.length <= 1) return d;
  const profiles = d.profiles.filter((p) => p.id !== id);
  return {
    ...d,
    profiles,
    activeProfileId: d.activeProfileId === id ? profiles[0]!.id : d.activeProfileId,
    queue: d.queue.filter((q) => q.profileId !== id),
  };
}

/** Put a deleted profile back where it was (for Undo). */
export function restoreProfile(d: AppData, p: Profile, index: number, wasActive: boolean): AppData {
  if (d.profiles.some((x) => x.id === p.id)) return d;
  const profiles = [...d.profiles];
  profiles.splice(Math.min(index, profiles.length), 0, p);
  return { ...d, profiles, activeProfileId: wasActive ? p.id : d.activeProfileId };
}

export function setActiveProfile(d: AppData, id: string): AppData {
  return d.profiles.some((p) => p.id === id) ? { ...d, activeProfileId: id } : d;
}

export function upsertConversation(d: AppData, profileId: string, conv: Conversation): AppData {
  return mapProfile(d, profileId, (p) => {
    const rest = p.conversations.filter((c) => c.id !== conv.id);
    return { ...p, conversations: [conv, ...rest].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 100) };
  });
}

export function deleteConversation(d: AppData, profileId: string, convId: string): AppData {
  return mapProfile(d, profileId, (p) => ({ ...p, conversations: p.conversations.filter((c) => c.id !== convId) }));
}

export function addVoiceSession(d: AppData, profileId: string, s: VoiceSession): AppData {
  return mapProfile(d, profileId, (p) => ({ ...p, voiceSessions: [...p.voiceSessions, s].sort((a, b) => a.createdAt - b.createdAt).slice(-500) }));
}

export function updateVoiceSession(d: AppData, profileId: string, id: string, patch: Partial<VoiceSession>): AppData {
  return mapProfile(d, profileId, (p) => ({ ...p, voiceSessions: p.voiceSessions.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
}

export function deleteVoiceSession(d: AppData, profileId: string, id: string): AppData {
  return {
    ...mapProfile(d, profileId, (p) => ({ ...p, voiceSessions: p.voiceSessions.filter((s) => s.id !== id) })),
    queue: d.queue.filter((q) => q.refId !== id),
  };
}

export function addCheck(d: AppData, profileId: string, c: MedicineCheck): AppData {
  return mapProfile(d, profileId, (p) => ({ ...p, checks: [c, ...p.checks].slice(0, 500) }));
}

export function updateCheck(d: AppData, profileId: string, id: string, patch: Partial<MedicineCheck>): AppData {
  return mapProfile(d, profileId, (p) => ({ ...p, checks: p.checks.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
}

export function deleteCheck(d: AppData, profileId: string, id: string): AppData {
  return {
    ...mapProfile(d, profileId, (p) => ({ ...p, checks: p.checks.filter((c) => c.id !== id) })),
    queue: d.queue.filter((q) => q.refId !== id),
  };
}

export function enqueue(d: AppData, item: QueueItem): AppData {
  return { ...d, queue: [...d.queue.filter((q) => q.refId !== item.refId), item] };
}

export function dequeue(d: AppData, refId: string): AppData {
  return { ...d, queue: d.queue.filter((q) => q.refId !== refId) };
}

export function updateSettings(d: AppData, patch: Partial<Settings>): AppData {
  return { ...d, settings: { ...d.settings, ...patch } };
}

export function exportProfiles(d: AppData, ids?: string[], now = Date.now()): ExportFile {
  const profiles = ids ? d.profiles.filter((p) => ids.includes(p.id)) : d.profiles;
  return { app: "medivox", version: 1, exportedAt: now, profiles };
}

/**
 * Adds imported profiles next to the existing ones. Imported profiles get new
 * ids, so importing the same file twice never overwrites anything.
 */
export function importProfiles(d: AppData, file: ExportFile, maxProfiles = 12): { data: AppData; added: number } {
  const room = Math.max(0, maxProfiles - d.profiles.length);
  const incoming = file.profiles.slice(0, room).map((p) => ({ ...p, id: newId() }));
  return { data: { ...d, profiles: [...d.profiles, ...incoming] }, added: incoming.length };
}
