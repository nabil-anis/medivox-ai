import type { Metadata, Viewport } from "next";
import { Fraunces, JetBrains_Mono, Noto_Naskh_Arabic, Noto_Sans_Arabic, Plus_Jakarta_Sans } from "next/font/google";
import { cookies, headers } from "next/headers";
import { Providers } from "@/components/Providers";
import { dirFor, isLang, LANG_COOKIE } from "@/lib/i18n";
import "./globals.css";

// Text: Plus Jakarta Sans. Display: Fraunces (variable optical size and "soft" axis for sculpted headlines).
const inter = Plus_Jakarta_Sans({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const newsreader = Fraunces({ variable: "--font-newsreader", subsets: ["latin"], display: "swap", style: ["normal", "italic"], axes: ["opsz", "SOFT"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"], display: "swap", weight: ["400", "500"] });
// Urdu fonts: only downloaded when Urdu (or Arabic) text is actually shown.
const arabicSans = Noto_Sans_Arabic({ variable: "--font-arabic-sans", subsets: ["arabic"], weight: ["400", "500", "600"], display: "swap", preload: false });
const naskh = Noto_Naskh_Arabic({ variable: "--font-naskh", subsets: ["arabic"], weight: ["400", "600"], display: "swap", preload: false });

export const metadata: Metadata = {
  title: { default: "MediVox AI", template: "%s · MediVox AI" },
  description: "Private, bilingual (English/Urdu) health screening: medicine interaction checks from official labels and on-device voice screening. Educational tool, not medical advice.",
  applicationName: "MediVox AI",
  appleWebApp: { capable: true, title: "MediVox", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F1EEE6" },
    { media: "(prefers-color-scheme: dark)", color: "#12110E" },
  ],
};

// Sets the theme before first paint so there is no flash of the wrong colours.
const themeScript = `(function(){try{var t=localStorage.getItem('medivox.theme');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='light'}})();`;

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // The proxy sets a fresh nonce per request for the Content Security Policy.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const cookieLang = (await cookies()).get(LANG_COOKIE)?.value;
  const lang = isLang(cookieLang) ? cookieLang : "en";
  return (
    <html lang={lang} dir={dirFor(lang)} className={`${inter.variable} ${newsreader.variable} ${jetbrains.variable} ${arabicSans.variable} ${naskh.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full text-text">
        <Providers initialLang={lang}>{children}</Providers>
      </body>
    </html>
  );
}
