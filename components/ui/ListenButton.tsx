"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { speak, stopSpeaking } from "@/lib/speech";
import { useData } from "@/lib/store/store";
import { StopIcon, VolumeIcon } from "./icons";

/** Reads text aloud on the device (Web Speech API). No audio is sent anywhere. */
export function ListenButton({ text, lang: langOverride }: { text: string; lang?: "en" | "ur" }) {
  const { t, lang: uiLang } = useI18n();
  const rate = useData().settings.speechRate;
  const lang = langOverride ?? uiLang;
  const [playing, setPlaying] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => () => stopSpeaking(), []);

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={async () => {
          if (playing) {
            stopSpeaking();
            setPlaying(false);
            return;
          }
          setNote(null);
          const outcome = await speak(text, lang, rate, () => setPlaying(false));
          if (outcome === "started") setPlaying(true);
          else setNote(t(outcome === "no-voice" ? "listen.noVoice" : "listen.unsupported"));
        }}
        className="flex min-h-11 items-center gap-2 rounded-full border border-border px-3.5 text-sm hover:border-accent"
        aria-label={playing ? t("listen.stop") : t("listen.label")}
        aria-pressed={playing}
      >
        {playing ? <StopIcon size={16} /> : <VolumeIcon size={17} />}
        {playing ? t("listen.stop") : t("listen.play")}
      </button>
      {note && (
        <p className="max-w-xs text-xs text-muted" role="status" data-testid="listen-note">
          {note}
        </p>
      )}
    </div>
  );
}
