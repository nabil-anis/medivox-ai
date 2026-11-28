// Checks that the Gemini key value, or code that reads it, did not end up in the browser bundle.
// (The name GEMINI_API_KEY itself may appear in setup help text, which is fine.)
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const dir = ".next/static";
if (!existsSync(dir)) {
  console.error("Run `npm run build` first.");
  process.exit(1);
}

const secrets = ["process.env.GEMINI_API_KEY", 'env["GEMINI_API_KEY"]'];
const envKey = process.env.GEMINI_API_KEY || readEnvLocal();
if (envKey) secrets.push(envKey);

function readEnvLocal() {
  try {
    const m = /^GEMINI_API_KEY=(.+)$/m.exec(readFileSync(".env.local", "utf8"));
    return m?.[1]?.trim() || "";
  } catch {
    return "";
  }
}

function walk(d) {
  return readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

let bad = 0;
const files = walk(dir);
for (const file of files) {
  const text = readFileSync(file, "utf8");
  for (const s of secrets) {
    if (s && text.includes(s)) {
      console.error(`Found ${s === envKey ? "the API key value" : `code reading the key (${s})`} in ${file}`);
      bad++;
    }
  }
}
if (bad) process.exit(1);
console.log(`OK: checked ${files.length} client files; no Gemini key${envKey ? " value" : ""} or key access found.${envKey ? "" : " (No key set, so only code access was checked.)"}`);
