/**
 * Languages the voice agent can reply in. The UI itself is English or Urdu;
 * replies can be in any of these, on request ("Arabic mein batao").
 */
export interface ReplyLanguage {
  code: string;
  /** Name in English and in the language itself. */
  name: string;
  native: string;
  /** BCP-47 tag used for speech synthesis. */
  speech: string;
  rtl: boolean;
}

export const REPLY_LANGUAGES: ReplyLanguage[] = [
  { code: "ur", name: "Urdu", native: "اردو", speech: "ur-PK", rtl: true },
  { code: "en", name: "English", native: "English", speech: "en-GB", rtl: false },
  { code: "ar", name: "Arabic", native: "العربية", speech: "ar-SA", rtl: true },
  { code: "pa", name: "Punjabi", native: "پنجابی", speech: "pa-PK", rtl: true },
  { code: "sd", name: "Sindhi", native: "سنڌي", speech: "sd-PK", rtl: true },
  { code: "ps", name: "Pashto", native: "پښتو", speech: "ps-AF", rtl: true },
  { code: "fa", name: "Persian", native: "فارسی", speech: "fa-IR", rtl: true },
  { code: "hi", name: "Hindi", native: "हिन्दी", speech: "hi-IN", rtl: false },
  { code: "bn", name: "Bengali", native: "বাংলা", speech: "bn-BD", rtl: false },
  { code: "tr", name: "Turkish", native: "Türkçe", speech: "tr-TR", rtl: false },
  { code: "ms", name: "Malay", native: "Bahasa Melayu", speech: "ms-MY", rtl: false },
  { code: "id", name: "Indonesian", native: "Bahasa Indonesia", speech: "id-ID", rtl: false },
  { code: "fr", name: "French", native: "Français", speech: "fr-FR", rtl: false },
  { code: "es", name: "Spanish", native: "Español", speech: "es-ES", rtl: false },
  { code: "de", name: "German", native: "Deutsch", speech: "de-DE", rtl: false },
  { code: "zh", name: "Chinese", native: "中文", speech: "zh-CN", rtl: false },
];

export const LANGUAGE_CODES = REPLY_LANGUAGES.map((l) => l.code) as [string, ...string[]];

export function languageInfo(code: string | undefined): ReplyLanguage {
  return REPLY_LANGUAGES.find((l) => l.code === code) ?? REPLY_LANGUAGES[1]!;
}

export function isReplyLanguage(code: unknown): code is string {
  return typeof code === "string" && LANGUAGE_CODES.includes(code);
}
