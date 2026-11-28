import type { Lang } from "@/lib/i18n";

export type Pipeline = "overview" | "voice" | "medicine";

type T = { en: string; ur: string };

export interface Step {
  title: T;
  /** Two short lines in simple words. */
  caption: [T, T];
  /** Camera position and look-at target for this step. */
  camera: [number, number, number];
  target: [number, number, number];
}

export const OVERVIEW_STEPS: Step[] = [
  {
    title: { en: "Input", ur: "ان پٹ" },
    caption: [
      { en: "You type or photograph medicines, or say \"aaah\" for 10 seconds.", ur: "آپ دواؤں کے نام لکھتے یا تصویر لیتے ہیں، یا 10 سیکنڈ تک \"آآآ\" کہتے ہیں۔" },
      { en: "Everything starts on your own phone or computer.", ur: "سب کچھ آپ کے اپنے فون یا کمپیوٹر سے شروع ہوتا ہے۔" },
    ],
    camera: [-4.5, 1.4, 6],
    target: [-4.5, 0.5, 0],
  },
  {
    title: { en: "On-device analysis", ur: "ڈیوائس پر جانچ" },
    caption: [
      { en: "Your voice is measured right on the device: pitch, jitter, shimmer, harmonics.", ur: "آپ کی آواز ڈیوائس پر ہی ناپی جاتی ہے: پچ، جِٹر، شِمر، ہارمونکس۔" },
      { en: "The audio never leaves your device. Only numbers move on.", ur: "آواز کبھی آپ کی ڈیوائس سے باہر نہیں جاتی۔ صرف اعداد آگے جاتے ہیں۔" },
    ],
    camera: [-1.5, 1.4, 6],
    target: [-1.5, 0.5, 0],
  },
  {
    title: { en: "Gemini explains", ur: "جیمنائی وضاحت کرتا ہے" },
    caption: [
      { en: "Gemini reads the numbers, or official openFDA label text, and explains them.", ur: "جیمنائی اعداد یا openFDA کے سرکاری لیبل کا متن پڑھ کر وضاحت کرتا ہے۔" },
      { en: "Our server checks every answer: quotes must match the label, and no diagnosis is allowed.", ur: "ہمارا سرور ہر جواب جانچتا ہے: اقتباس لیبل سے ملنا چاہیے، اور تشخیص کی اجازت نہیں۔" },
    ],
    camera: [1.5, 1.4, 6],
    target: [1.5, 0.5, 0],
  },
  {
    title: { en: "Your report", ur: "آپ کی رپورٹ" },
    caption: [
      { en: "You get a clear result card, with sources, read-aloud and a pharmacist card to share.", ur: "آپ کو ماخذ کے ساتھ واضح نتیجہ کارڈ، پڑھ کر سنانے کی سہولت اور فارماسسٹ کارڈ ملتا ہے۔" },
      { en: "It is saved only on your device, in your family profile.", ur: "یہ صرف آپ کی ڈیوائس پر، آپ کے خاندانی پروفائل میں محفوظ ہوتا ہے۔" },
    ],
    camera: [4.5, 1.4, 6],
    target: [4.5, 0.5, 0],
  },
];

export const VOICE_STEPS: Step[] = [
  {
    title: { en: "Vocal folds vibrate", ur: "صوتی تہیں تھرتھراتی ہیں" },
    caption: [
      { en: "When you say \"aaah\", two small folds in your throat open and close very fast.", ur: "جب آپ \"آآآ\" کہتے ہیں تو گلے کی دو چھوٹی تہیں بہت تیزی سے کھلتی اور بند ہوتی ہیں۔" },
      { en: "Each open-and-close is one cycle; about 100 to 250 cycles happen every second.", ur: "ہر بار کھلنا اور بند ہونا ایک چکر ہے؛ ہر سیکنڈ میں تقریباً 100 سے 250 چکر ہوتے ہیں۔" },
    ],
    camera: [-5.2, 1.2, 5.5],
    target: [-5.2, 0.6, 0],
  },
  {
    title: { en: "Sound travels to the microphone", ur: "آواز مائیکروفون تک جاتی ہے" },
    caption: [
      { en: "The vibration pushes air, making sound waves that spread out from your mouth.", ur: "یہ تھرتھراہٹ ہوا کو دھکیلتی ہے اور منہ سے آواز کی لہریں پھیلتی ہیں۔" },
      { en: "The microphone turns those waves into numbers: thousands of samples per second.", ur: "مائیکروفون ان لہروں کو اعداد میں بدلتا ہے: ہر سیکنڈ میں ہزاروں نمونے۔" },
    ],
    camera: [-2.6, 1.2, 6.5],
    target: [-2.8, 0.6, 0],
  },
  {
    title: { en: "Waveform becomes frequency bars", ur: "لہر فریکوئنسی بارز میں بدلتی ہے" },
    caption: [
      { en: "The app cuts the waveform into short pieces and finds the repeating pattern.", ur: "ایپ لہر کو چھوٹے ٹکڑوں میں کاٹ کر دہرایا جانے والا نمونہ تلاش کرتی ہے۔" },
      { en: "A Fourier transform (FFT) shows how strong each frequency, or harmonic, is.", ur: "فوریئر ٹرانسفارم (FFT) دکھاتا ہے کہ ہر فریکوئنسی یا ہارمونک کتنی مضبوط ہے۔" },
    ],
    camera: [0.6, 1.2, 6],
    target: [0.6, 0.6, 0],
  },
  {
    title: { en: "Jitter and shimmer", ur: "جِٹر اور شِمر" },
    caption: [
      { en: "Jitter is a tiny wobble in the timing of each cycle; shimmer is a wobble in its loudness.", ur: "جِٹر ہر چکر کے وقت میں معمولی لرزش ہے؛ شِمر اس کی بلندی میں لرزش ہے۔" },
      { en: "Use the slider to add more wobble, then press Play sound to hear the difference.", ur: "سلائیڈر سے لرزش بڑھائیں، پھر فرق سننے کے لیے آواز چلائیں دبائیں۔" },
    ],
    camera: [0.6, 1.4, 5],
    target: [0.6, 1.1, 0],
  },
  {
    title: { en: "Numbers flow to the AI", ur: "اعداد AI تک جاتے ہیں" },
    caption: [
      { en: "Only the measured numbers are sent to the AI. Your audio is never uploaded.", ur: "صرف ناپے گئے اعداد AI کو بھیجے جاتے ہیں۔ آپ کی آواز کبھی اپ لوڈ نہیں ہوتی۔" },
      { en: "The AI explains what the numbers mean in plain words. It does not diagnose.", ur: "AI آسان الفاظ میں اعداد کا مطلب بتاتا ہے۔ یہ تشخیص نہیں کرتا۔" },
    ],
    camera: [3.8, 1.2, 6],
    target: [3.8, 0.6, 0],
  },
  {
    title: { en: "Result card", ur: "نتیجہ کارڈ" },
    caption: [
      { en: "You see your measurements, a simple explanation and next steps, plus trends over time.", ur: "آپ اپنی پیمائش، آسان وضاحت، اگلے قدم اور وقت کے ساتھ رجحان دیکھتے ہیں۔" },
      { en: "It is a wellness screen, not medical advice. It stays in your browser.", ur: "یہ عمومی جانچ ہے، طبی مشورہ نہیں۔ یہ آپ کے براؤزر میں ہی رہتا ہے۔" },
    ],
    camera: [5.6, 1.2, 5.5],
    target: [6, 0.8, 0],
  },
];

export const MEDICINE_STEPS: Step[] = [
  {
    title: { en: "Two medicines", ur: "دو دوائیں" },
    caption: [
      { en: "You type or photograph the medicines you take, by brand or generic name.", ur: "آپ اپنی دواؤں کے برانڈ یا جنرک نام لکھتے یا ان کی تصویر لیتے ہیں۔" },
      { en: "Here we use two example medicines: Panadol and Coumadin.", ur: "یہاں ہم دو مثالی دوائیں لیتے ہیں: Panadol اور Coumadin۔" },
    ],
    camera: [-3.5, 1, 6],
    target: [-3.5, 0, 0],
  },
  {
    title: { en: "Names become ingredients", ur: "ناموں سے اجزاء" },
    caption: [
      { en: "The AI finds the active ingredient in each brand: acetaminophen and warfarin.", ur: "AI ہر برانڈ کا فعال جزو تلاش کرتا ہے: acetaminophen اور warfarin۔" },
      { en: "You confirm or edit them, because some local brand names are not known.", ur: "آپ ان کی تصدیق یا ترمیم کرتے ہیں، کیونکہ کچھ مقامی برانڈ نام معلوم نہیں ہوتے۔" },
    ],
    camera: [-3.5, 1.2, 5],
    target: [-3.5, 0.4, 0],
  },
  {
    title: { en: "Official labels are fetched", ur: "سرکاری لیبل لائے جاتے ہیں" },
    caption: [
      { en: "For each ingredient the app downloads the official US drug label from openFDA.", ur: "ہر جزو کے لیے ایپ openFDA سے سرکاری امریکی دوا لیبل لاتی ہے۔" },
      { en: "It keeps the interaction, contraindication and warning sections.", ur: "اس میں سے تعامل، ممانعت اور انتباہ کے حصے رکھے جاتے ہیں۔" },
    ],
    camera: [0, 2.6, 7],
    target: [0, 1.6, 0],
  },
  {
    title: { en: "The AI compares the labels", ur: "AI لیبلز کا موازنہ کرتا ہے" },
    caption: [
      { en: "The AI reads only that label text and rates any interaction Mild, Moderate or Severe.", ur: "AI صرف لیبل کا متن پڑھتا ہے اور کسی تعامل کو ہلکی، درمیانی یا شدید قرار دیتا ہے۔" },
      { en: "It must copy an exact quote; the server checks that the quote is really there.", ur: "اسے لفظ بہ لفظ اقتباس دینا ہوتا ہے؛ سرور جانچتا ہے کہ اقتباس واقعی موجود ہے۔" },
    ],
    camera: [0, 0.8, 6],
    target: [0, 0, 0],
  },
  {
    title: { en: "The result link", ur: "نتیجے کا ربط" },
    caption: [
      { en: "A coloured link shows the result, always with words too: orange means the label mentions an interaction.", ur: "رنگین ربط نتیجہ دکھاتا ہے، ہمیشہ الفاظ کے ساتھ: نارنجی کا مطلب ہے کہ لیبل میں تعامل کا ذکر ہے۔" },
      { en: "\"None found\" does not prove there is none. Always ask a pharmacist.", ur: "\"کچھ نہیں ملا\" کا مطلب یہ نہیں کہ کوئی تعامل نہیں۔ ہمیشہ فارماسسٹ سے پوچھیں۔" },
    ],
    camera: [0, 1.5, 8],
    target: [0, 0, 0],
  },
];

export const STEPS: Record<Pipeline, Step[]> = { overview: OVERVIEW_STEPS, voice: VOICE_STEPS, medicine: MEDICINE_STEPS };

export interface ObjectInfo {
  id: string;
  name: T;
  text: T;
}

export const OBJECT_INFO: Record<string, ObjectInfo> = {
  input: { id: "input", name: { en: "Input", ur: "ان پٹ" }, text: { en: "Typed names, a photo of medicine packets, or a 10-second \"aaah\" from your microphone.", ur: "لکھے ہوئے نام، دواؤں کے پیکٹ کی تصویر، یا مائیکروفون سے 10 سیکنڈ کا \"آآآ\"۔" } },
  device: { id: "device", name: { en: "On-device analysis", ur: "ڈیوائس پر جانچ" }, text: { en: "Voice measurements are computed in your browser (Web Audio API, in a background worker). The audio is not uploaded.", ur: "آواز کی پیمائش آپ کے براؤزر میں ہوتی ہے (Web Audio API، پس منظر میں)۔ آواز اپ لوڈ نہیں ہوتی۔" } },
  report: { id: "report", name: { en: "Report", ur: "رپورٹ" }, text: { en: "Result cards with sources, read-aloud, trends, a pharmacist card to share and a printable PDF report.", ur: "ماخذ کے ساتھ نتیجہ کارڈ، پڑھ کر سنانا، رجحان، شیئر کرنے کے لیے فارماسسٹ کارڈ اور پرنٹ ہونے والی PDF رپورٹ۔" } },
  head: { id: "head", name: { en: "Head and throat", ur: "سر اور گلا" }, text: { en: "The voice starts in the larynx (voice box) in your throat. Air from the lungs makes the vocal folds vibrate.", ur: "آواز گلے میں موجود حنجرہ (وائس باکس) سے شروع ہوتی ہے۔ پھیپھڑوں کی ہوا صوتی تہوں کو تھرتھراتی ہے۔" } },
  folds: { id: "folds", name: { en: "Vocal folds", ur: "صوتی تہیں" }, text: { en: "Two small bands of tissue. Their vibration rate is your pitch (F0). Small cycle-to-cycle changes are measured as jitter and shimmer.", ur: "ٹشو کی دو چھوٹی پٹیاں۔ ان کی تھرتھراہٹ کی رفتار آپ کی پچ (F0) ہے۔ چکر بہ چکر چھوٹی تبدیلیاں جِٹر اور شِمر کے طور پر ناپی جاتی ہیں۔" } },
  waves: { id: "waves", name: { en: "Sound waves", ur: "آواز کی لہریں" }, text: { en: "Pressure waves in the air. A steady \"aaah\" makes a repeating pattern that is easy to measure.", ur: "ہوا میں دباؤ کی لہریں۔ یکساں \"آآآ\" ایک دہرایا جانے والا نمونہ بناتا ہے جسے ناپنا آسان ہے۔" } },
  mic: { id: "mic", name: { en: "Microphone", ur: "مائیکروفون" }, text: { en: "Records about 48,000 samples per second. MediVox turns off echo cancellation, noise suppression and auto gain so they do not change the measurements.", ur: "ہر سیکنڈ میں تقریباً 48,000 نمونے ریکارڈ کرتا ہے۔ میڈی ووکس ایکو، شور کم کرنے اور خودکار والیوم کو بند کرتا ہے تاکہ پیمائش نہ بدلے۔" } },
  waveform: { id: "waveform", name: { en: "Waveform", ur: "لہر کی شکل" }, text: { en: "The recorded signal over time. The app finds each cycle's peak to measure timing (jitter) and height (shimmer).", ur: "وقت کے ساتھ ریکارڈ شدہ سگنل۔ ایپ ہر چکر کی چوٹی تلاش کر کے وقت (جِٹر) اور اونچائی (شِمر) ناپتی ہے۔" } },
  bars: { id: "bars", name: { en: "Frequency bars", ur: "فریکوئنسی بارز" }, text: { en: "The spectrum from a Fourier transform. Peaks appear at whole-number multiples of your pitch, called harmonics.", ur: "فوریئر ٹرانسفارم سے بننے والا سپیکٹرم۔ چوٹیاں آپ کی پچ کے پورے گنا پر آتی ہیں، جنہیں ہارمونکس کہتے ہیں۔" } },
  ai: { id: "ai", name: { en: "AI node (Gemini)", ur: "AI (جیمنائی)" }, text: { en: "Google Gemini receives numbers or label text and returns a plain-language explanation in a fixed format that the server checks.", ur: "گوگل جیمنائی اعداد یا لیبل کا متن لے کر ایک طے شدہ شکل میں آسان وضاحت دیتا ہے جسے سرور جانچتا ہے۔" } },
  card: { id: "card", name: { en: "Result card", ur: "نتیجہ کارڈ" }, text: { en: "Shows your measurements with rough reference values, the explanation, suggested next steps and a disclaimer.", ur: "آپ کی پیمائش اندازاً حوالہ اقدار کے ساتھ، وضاحت، اگلے قدم اور اعلانِ دستبرداری دکھاتا ہے۔" } },
  pillA: { id: "pillA", name: { en: "Panadol (example)", ur: "Panadol (مثال)" }, text: { en: "A brand name. Its active ingredient is paracetamol, which openFDA calls acetaminophen.", ur: "ایک برانڈ نام۔ اس کا فعال جزو paracetamol ہے، جسے openFDA میں acetaminophen کہتے ہیں۔" } },
  pillB: { id: "pillB", name: { en: "Coumadin (example)", ur: "Coumadin (مثال)" }, text: { en: "A brand name. Its active ingredient is warfarin, a blood thinner.", ur: "ایک برانڈ نام۔ اس کا فعال جزو warfarin ہے، جو خون پتلا کرنے والی دوا ہے۔" } },
  database: { id: "database", name: { en: "openFDA database", ur: "openFDA ڈیٹا بیس" }, text: { en: "The US Food and Drug Administration's public database of official drug labels.", ur: "امریکی فوڈ اینڈ ڈرگ ایڈمنسٹریشن کا سرکاری دوا لیبلز کا عوامی ڈیٹا بیس۔" } },
  docs: { id: "docs", name: { en: "Label documents", ur: "لیبل دستاویزات" }, text: { en: "The interaction, contraindication, warning and boxed warning sections of each official label.", ur: "ہر سرکاری لیبل کے تعامل، ممانعت، انتباہ اور خصوصی انتباہ کے حصے۔" } },
  link: { id: "link", name: { en: "Result link", ur: "نتیجے کا ربط" }, text: { en: "Orange with words: the labels mention an interaction (with a checked quote). Grey: none found in these labels. Yellow: not enough data.", ur: "الفاظ کے ساتھ نارنجی: لیبلز میں تعامل کا ذکر ہے (جانچے گئے اقتباس کے ساتھ)۔ سرمئی: ان لیبلز میں کچھ نہیں ملا۔ پیلا: ناکافی معلومات۔" } },
};

export const OBJECTS: Record<Pipeline, readonly string[]> = {
  overview: ["input", "device", "ai", "report"],
  voice: ["head", "folds", "waves", "mic", "waveform", "bars", "ai", "card"],
  medicine: ["pillA", "pillB", "database", "docs", "ai", "link"],
};

/** A text label pinned to a 3D position, drawn as a DOM element over the canvas. */
export interface LabelSpec {
  id: string;
  position: [number, number, number];
  text: string;
  sub?: string;
  tone?: "plain" | "badge";
}

export function labelsFor(pipeline: Pipeline, step: number, lang: Lang): LabelSpec[] {
  const L = (en: string, ur: string) => (lang === "ur" ? ur : en);
  if (pipeline === "overview") {
    return OVERVIEW_STEPS.map((s, i) => ({ id: `o-${i}`, position: [-4.5 + i * 3, -0.75, 0] as [number, number, number], text: s.title[lang], tone: i === step ? "badge" : "plain" }));
  }
  if (pipeline === "voice") {
    const out: LabelSpec[] = [
      { id: "v-mic", position: [-2.2, -0.45, 0], text: L("Microphone", "مائیکروفون") },
      { id: "v-ai", position: [3.8, -0.6, 0], text: L("AI (Gemini)", "AI (جیمنائی)") },
    ];
    if (step >= 5) out.push({ id: "v-card", position: [6.1, -0.7, 0], text: L("Result card", "نتیجہ کارڈ") });
    return out;
  }
  const resolved = step >= 1;
  const out: LabelSpec[] = [
    { id: "m-a", position: [-3.4, -1.65, 0], text: "Panadol", sub: resolved ? "→ acetaminophen" : undefined },
    { id: "m-b", position: [3.4, -1.65, 0], text: "Coumadin", sub: resolved ? "→ warfarin" : undefined },
    { id: "m-db", position: [0, 3.35, 0], text: L("openFDA labels", "openFDA لیبل") },
    { id: "m-ai", position: [0, -0.85, 0], text: L("AI (Gemini)", "AI (جیمنائی)") },
  ];
  if (step >= 4) out.push({ id: "m-link", position: [0, -1.65, 0], text: L("⚠ Moderate: interaction mentioned in label (example)", "⚠ درمیانی: لیبل میں تعامل کا ذکر (مثال)"), tone: "badge" });
  return out;
}
