"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";
import { ShieldIcon } from "../ui/icons";

const CONTENT = {
  en: [
    {
      h: "What stays on your device",
      p: [
        "Profiles, medicines, voice measurements, results, chats and settings are saved only in this browser (local storage). There is no account and no server database.",
        "Your voice recording is analysed on your device and is never uploaded. Only the measured numbers (and an optional note you type) are sent for an explanation.",
        "You can export your data as a JSON file, encrypt it on this device with a passphrase, or delete everything at any time in Settings.",
      ],
    },
    {
      h: "What is sent, and to whom",
      p: [
        "Google Gemini (through our server): medicine names or a photo of packets (to read the names), confirmed ingredients and official label text (to compare them), voice measurement numbers, and chat messages. Photos are not stored. Google's own terms apply to the Gemini API.",
        "Noor, the voice assistant: when you use its microphone, the short voice clip goes to Google Gemini only to understand what you said. It is not stored or logged. Noor's memory of the conversation stays in your browser tab. Your profile's age group and usual medicines are used only if you allow it; your name is never sent.",
        "openFDA (US Food and Drug Administration): only generic ingredient names, to fetch official drug labels.",
        "Our server does not log audio, photos, medicine lists or chats. It keeps a short-lived count of requests per network address to prevent abuse.",
      ],
    },
    {
      h: "No tracking",
      p: [
        "There are no analytics, advertising or third-party trackers. The only cookie stores your language choice so pages open in the right language.",
        "Read-aloud uses your device's built-in speech, so no audio is sent anywhere.",
      ],
    },
    {
      h: "Medical disclaimer",
      p: [
        "MediVox AI is an educational screening tool made for a university Software Engineering project. It is not a medical device, does not diagnose any disease, and is not medical advice.",
        "Interaction results come only from official US drug labels (openFDA), which are not a complete interaction database. \"No interaction found\" does not mean a combination is harmless. Severity is an AI estimate.",
        "Voice measurements are not clinically validated and change with the microphone and room.",
        "Never start, stop or change a medicine because of this app. Always consult a doctor or pharmacist. In an emergency, call Rescue 1122 (Pakistan) or your local emergency number.",
      ],
    },
  ],
  ur: [
    {
      h: "آپ کی ڈیوائس پر کیا رہتا ہے",
      p: [
        "پروفائل، دوائیں، آواز کی پیمائش، نتائج، گفتگو اور ترتیبات صرف اسی براؤزر (لوکل اسٹوریج) میں محفوظ ہوتی ہیں۔ نہ کوئی اکاؤنٹ ہے نہ سرور پر ڈیٹا بیس۔",
        "آپ کی آواز کی ریکارڈنگ کی جانچ آپ کی ڈیوائس پر ہوتی ہے اور یہ کبھی اپ لوڈ نہیں ہوتی۔ وضاحت کے لیے صرف ناپے گئے اعداد (اور آپ کا اختیاری نوٹ) بھیجے جاتے ہیں۔",
        "آپ ترتیبات میں کسی بھی وقت اپنا ڈیٹا JSON فائل میں ایکسپورٹ کر سکتے ہیں، پاس فریز سے خفیہ کر سکتے ہیں، یا سب کچھ حذف کر سکتے ہیں۔",
      ],
    },
    {
      h: "کیا بھیجا جاتا ہے، اور کس کو",
      p: [
        "گوگل جیمنائی (ہمارے سرور کے ذریعے): دواؤں کے نام یا پیکٹ کی تصویر (نام پڑھنے کے لیے)، تصدیق شدہ اجزاء اور سرکاری لیبل کا متن (موازنے کے لیے)، آواز کی پیمائش کے اعداد، اور گفتگو کے پیغامات۔ تصاویر محفوظ نہیں کی جاتیں۔ جیمنائی API پر گوگل کی اپنی شرائط لاگو ہوتی ہیں۔",
        "نور، آواز اسسٹنٹ: جب آپ اس کا مائیکروفون استعمال کرتے ہیں تو آواز کا مختصر کلپ صرف یہ سمجھنے کے لیے گوگل جیمنائی کو جاتا ہے کہ آپ نے کیا کہا۔ یہ محفوظ یا لاگ نہیں ہوتا۔ گفتگو کی یادداشت آپ کے براؤزر ٹیب میں رہتی ہے۔ آپ کے پروفائل کا عمر گروپ اور معمول کی دوائیں صرف آپ کی اجازت سے استعمال ہوتی ہیں؛ آپ کا نام کبھی نہیں بھیجا جاتا۔",
        "openFDA (امریکی فوڈ اینڈ ڈرگ ایڈمنسٹریشن): صرف جنرک اجزاء کے نام، سرکاری دوا لیبل حاصل کرنے کے لیے۔",
        "ہمارا سرور آواز، تصاویر، دواؤں کی فہرست یا گفتگو کو لاگ نہیں کرتا۔ غلط استعمال روکنے کے لیے ہر نیٹ ورک ایڈریس کی درخواستوں کی مختصر مدت کی گنتی رکھی جاتی ہے۔",
      ],
    },
    {
      h: "کوئی ٹریکنگ نہیں",
      p: [
        "کوئی اینالیٹکس، اشتہار یا تھرڈ پارٹی ٹریکر نہیں۔ واحد کوکی آپ کی زبان کا انتخاب محفوظ کرتی ہے تاکہ صفحات درست زبان میں کھلیں۔",
        "پڑھ کر سنانا آپ کی ڈیوائس کی اپنی آواز استعمال کرتا ہے، اس لیے کوئی آڈیو کہیں نہیں بھیجا جاتا۔",
      ],
    },
    {
      h: "طبی اعلانِ دستبرداری",
      p: [
        "میڈی ووکس AI ایک یونیورسٹی سافٹ ویئر انجینئرنگ پراجیکٹ کے لیے بنایا گیا تعلیمی جانچ کا ٹول ہے۔ یہ طبی آلہ نہیں، کسی بیماری کی تشخیص نہیں کرتا، اور طبی مشورہ نہیں ہے۔",
        "تعامل کے نتائج صرف سرکاری امریکی دوا لیبلز (openFDA) سے آتے ہیں، جو تعامل کا مکمل ذخیرہ نہیں۔ \"کوئی تعامل نہیں ملا\" کا مطلب یہ نہیں کہ دوائیں ایک ساتھ بے ضرر ہیں۔ شدت AI کا اندازہ ہے۔",
        "آواز کی پیمائش طبی طور پر تصدیق شدہ نہیں اور مائیکروفون اور کمرے کے ساتھ بدل جاتی ہے۔",
        "اس ایپ کی وجہ سے کبھی کوئی دوا شروع، بند یا تبدیل نہ کریں۔ ہمیشہ ڈاکٹر یا فارماسسٹ سے مشورہ کریں۔ ہنگامی صورت میں ریسکیو 1122 (پاکستان) یا اپنا مقامی ایمرجنسی نمبر ملائیں۔",
      ],
    },
  ],
} as const;

export function PrivacyPage() {
  const { t, lang } = useI18n();
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <article className="mx-auto w-full max-w-[760px] px-4 py-6 sm:px-6">
        <h1 className="flex items-center gap-2 font-serif text-3xl font-medium tracking-tight">
          <ShieldIcon size={26} className="text-accent-ink" /> {t("privacy.title")}
        </h1>
        <p className="mt-2 text-muted">{t("app.disclaimer")}</p>
        {CONTENT[lang].map((s) => (
          <section key={s.h} className="mt-6">
            <h2 className="font-serif text-xl font-semibold">{s.h}</h2>
            {s.p.map((para) => (
              <p key={para} className="mt-2 leading-relaxed">
                {para}
              </p>
            ))}
          </section>
        ))}
      </article>
    </div>
  );
}
