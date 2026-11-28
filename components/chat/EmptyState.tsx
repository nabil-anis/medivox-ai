"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";
import { useActiveProfile, useData } from "@/lib/store/store";
import { detectTrends } from "@/lib/trends";
import { TrendAlertNote } from "../voice/TrendPanel";
import Link from "next/link";
import { CubeIcon, MicIcon, PillIcon, SparkIcon } from "../ui/icons";
import { LogoMark } from "../ui/Logo";


export function EmptyState({ onVoice, onMedicines, onHowItWorks }: { onVoice: () => void; onMedicines: () => void; onHowItWorks: () => void }) {
  const { t } = useI18n();
  const profile = useActiveProfile();
  const { settings } = useData();
  const alerts = settings.trendAlerts ? detectTrends(profile.voiceSessions) : [];
  const cards = [
    { title: t("home.card.medicines"), text: t("home.card.medicinesText"), icon: PillIcon, onClick: onMedicines, primary: true },
    { title: t("home.card.voice"), text: t("home.card.voiceText"), icon: MicIcon, onClick: onVoice, primary: false },
    { title: t("home.card.how"), text: t("home.card.howText"), icon: CubeIcon, onClick: onHowItWorks, primary: false },
  ];
  return (
    <section className="flex flex-col items-center pt-[5vh] text-center" aria-labelledby="greeting">
      <LogoMark size={40} />
      <h1 id="greeting" className="mt-4 font-serif text-3xl font-medium tracking-tight sm:text-[2.4rem]">
        {t("home.greeting")}
      </h1>
      <p className="mt-1 min-h-5 text-sm text-muted">{profile.name ? t("home.forProfile", { name: profile.name }) : "\u00a0"}</p>
      <p className="mt-3 max-w-md text-muted">{t("home.intro")}</p>
      <Link
        href="/assistant"
        className="mt-5 flex min-h-12 items-center gap-2 rounded-full bg-accent px-5 font-medium text-on-accent shadow-soft hover:bg-accent-hover"
        data-testid="talk-to-noor"
      >
        <SparkIcon size={18} /> {t("home.talkToNoor")}
      </Link>
      {alerts.length > 0 && (
        <div className="mt-5 w-full text-start">
          <TrendAlertNote alerts={alerts} />
        </div>
      )}
      <div className="mt-7 grid w-full gap-3 sm:grid-cols-3">
        {cards.map(({ title, text, icon: Icon, onClick, primary }, i) => (
          <button
            key={title}
            type="button"
            onClick={onClick}
            style={{ animationDelay: `${60 * i}ms` }}
            className={`vc-rise flex min-h-11 flex-col items-start rounded-2xl border bg-card p-4 text-start shadow-soft transition-[border-color,transform] hover:border-accent active:scale-[0.98] ${primary ? "border-accent/50" : "border-border"}`}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15 text-accent-ink">
              <Icon />
            </span>
            <span className="mt-3 font-serif text-[1.05rem] font-semibold">{title}</span>
            <span className="mt-1 text-sm leading-snug text-muted">{text}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
