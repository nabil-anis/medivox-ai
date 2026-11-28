/**
 * Optional at-rest encryption for local data (Web Crypto).
 * Key: PBKDF2-SHA-256 (310,000 iterations) from a passphrase; cipher: AES-GCM 256.
 */
export interface Envelope {
  medivoxEncrypted: 1;
  salt: string;
  iv: string;
  data: string;
}

const ITERATIONS = 310_000;

function toB64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function isEnvelope(v: unknown): v is Envelope {
  return !!v && typeof v === "object" && (v as Envelope).medivoxEncrypted === 1;
}

export async function deriveKey(passphrase: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export interface KeyMaterial {
  key: CryptoKey;
  salt: Uint8Array<ArrayBuffer>;
}

export async function newKey(passphrase: string): Promise<KeyMaterial> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { key: await deriveKey(passphrase, salt), salt };
}

export async function encrypt(plain: string, km: KeyMaterial): Promise<Envelope> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, km.key, new TextEncoder().encode(plain));
  return { medivoxEncrypted: 1, salt: toB64(km.salt), iv: toB64(iv), data: toB64(new Uint8Array(data)) };
}

/** Throws if the passphrase is wrong (AES-GCM authentication fails). */
export async function decrypt(env: Envelope, passphrase: string): Promise<{ plain: string; km: KeyMaterial }> {
  const salt = fromB64(env.salt);
  const key = await deriveKey(passphrase, salt);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(env.iv) }, key, fromB64(env.data));
  return { plain: new TextDecoder().decode(plain), km: { key, salt } };
}
