"use client";

import { useSyncExternalStore } from "react";
import { decrypt, encrypt, isEnvelope, newKey, type KeyMaterial } from "./crypto";
import { activeProfile, createDefaultData } from "./ops";
import { appDataSchema, type AppData, type Profile } from "./schema";

/**
 * The single client-side store. Data lives in memory and is written to
 * localStorage (plain JSON, or an AES-GCM envelope when encryption is on).
 */
export const STORAGE_KEY = "medivox.data.v1";

export type StoreState =
  | { status: "loading" }
  | { status: "locked" }
  | { status: "ready"; data: AppData; encrypted: boolean; saveError: boolean };

let state: StoreState = { status: "loading" };
let km: KeyMaterial | null = null;
let saveChain: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();

function emit(next: StoreState) {
  state = next;
  listeners.forEach((l) => l());
}

function readRaw(): unknown {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

function parseData(raw: unknown, defaultName: string): AppData {
  const parsed = appDataSchema.safeParse(raw);
  if (parsed.success) {
    const d = parsed.data;
    return d.profiles.some((p) => p.id === d.activeProfileId) ? d : { ...d, activeProfileId: d.profiles[0]!.id };
  }
  return createDefaultData(defaultName);
}

/** Load once on the client. defaultName is the translated name for the first profile. */
export function initStore(defaultName: string) {
  if (state.status !== "loading") return;
  const raw = readRaw();
  if (isEnvelope(raw)) {
    emit({ status: "locked" });
    return;
  }
  const data = parseData(raw, defaultName);
  emit({ status: "ready", data, encrypted: false, saveError: false });
  if (!raw) persist(data);
}

function persist(data: AppData) {
  const key = km;
  saveChain = saveChain.then(async () => {
    try {
      const json = JSON.stringify(data);
      localStorage.setItem(STORAGE_KEY, key ? JSON.stringify(await encrypt(json, key)) : json);
      if (state.status === "ready" && state.saveError) emit({ ...state, saveError: false });
    } catch {
      // Storage full or blocked: keep working in memory and tell the user.
      if (state.status === "ready" && !state.saveError) emit({ ...state, saveError: true });
    }
  });
}

export function update(fn: (d: AppData) => AppData) {
  if (state.status !== "ready") return;
  const data = fn(state.data);
  if (data === state.data) return;
  emit({ ...state, data });
  persist(data);
}

export function getData(): AppData | null {
  return state.status === "ready" ? state.data : null;
}

export async function unlock(passphrase: string): Promise<boolean> {
  const raw = readRaw();
  if (!isEnvelope(raw)) return false;
  try {
    const { plain, km: material } = await decrypt(raw, passphrase);
    km = material;
    emit({ status: "ready", data: parseData(JSON.parse(plain), "Me"), encrypted: true, saveError: false });
    return true;
  } catch {
    return false;
  }
}

export async function enableEncryption(passphrase: string) {
  if (state.status !== "ready") return;
  km = await newKey(passphrase);
  emit({ ...state, encrypted: true });
  persist(state.data);
  await saveChain;
}

export async function disableEncryption() {
  if (state.status !== "ready") return;
  km = null;
  emit({ ...state, encrypted: false });
  persist(state.data);
  await saveChain;
}

/** Deletes everything this app stored on the device and starts fresh. */
export function deleteAllData(defaultName: string) {
  km = null;
  try {
    localStorage.removeItem(STORAGE_KEY);
    // Legacy key from the earlier VitaCheck build.
    localStorage.removeItem("vitacheck.history.v1");
  } catch {
    // ignore
  }
  if ("caches" in window) {
    void caches.keys().then((keys) => keys.filter((k) => k.startsWith("medivox-data")).forEach((k) => void caches.delete(k)));
  }
  const data = createDefaultData(defaultName);
  emit({ status: "ready", data, encrypted: false, saveError: false });
  persist(data);
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

const serverState: StoreState = { status: "loading" };

export function useStore(): StoreState {
  return useSyncExternalStore(subscribe, () => state, () => serverState);
}

/**
 * Until local data has loaded (and on the server), components get a neutral
 * placeholder, so pages can render real content immediately. Nothing is saved
 * while the placeholder is showing (update() ignores calls until ready).
 */
export const PLACEHOLDER_ID = "placeholder";
const PLACEHOLDER: AppData = (() => {
  const d = createDefaultData("");
  const p = { ...d.profiles[0]!, id: PLACEHOLDER_ID, createdAt: 0 };
  return { ...d, profiles: [p], activeProfileId: PLACEHOLDER_ID, settings: { ...d.settings, tourDone: true } };
})();

export function useData(): AppData {
  const s = useStore();
  return s.status === "ready" ? s.data : PLACEHOLDER;
}

export function useStoreReady(): boolean {
  return useStore().status === "ready";
}

export function useActiveProfile(): Profile {
  return activeProfile(useData());
}

/** For tests only. */
export function __resetStoreForTests() {
  state = { status: "loading" };
  km = null;
}
