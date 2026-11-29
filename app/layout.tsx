import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter, Noto_Naskh_Arabic, Noto_Sans_Arabic } from "next/font/google";
import { cookies, headers } from "next/headers";
import { Providers } from "@/components/Providers";
import { dirFor, isLang, LANG_COOKIE } from "@/lib/i18n";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const display = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"], display: "swap", axes: ["opsz", "wdth"] });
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
    { media: "(prefers-color-scheme: light)", color: "#F3F0EA" },
    { media: "(prefers-color-scheme: dark)", color: "#080B17" },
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
    <html lang={lang} dir={dirFor(lang)} className={`${inter.variable} ${display.variable} ${arabicSans.variable} ${naskh.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="h-full overflow-hidden bg-bg text-text">
        {/* Slowly drifting light behind the glass (decorative; pauses with reduced motion). */}
        <div className="ambient no-print" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>
        <Providers initialLang={lang}>{children}</Providers>
      </body>
    </html>
  );
}
