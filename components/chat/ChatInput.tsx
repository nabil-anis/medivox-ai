"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { LIMITS } from "@/lib/limits";
import { MicIcon, PillIcon, SendIcon, StopIcon } from "../ui/icons";

interface Props {
  streaming: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
  onVoice: () => void;
  onMedicines: () => void;
}

export function ChatInput({ streaming, onSend, onStop, onVoice, onMedicines }: Props) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const tooLong = text.length > LIMITS.chatMessageChars;
  const canSend = !streaming && text.trim().length > 0 && !tooLong;

  const resize = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  };

  const submit = () => {
    if (!canSend) return;
    onSend(text.trim());
    setText("");
    requestAnimationFrame(resize);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="rounded-3xl border border-border bg-card p-2 shadow-soft focus-within:border-accent/60"
    >
      <label htmlFor="chat-input" className="sr-only">
        {t("chat.inputLabel")}
      </label>
      <textarea
        id="chat-input"
        ref={ref}
        value={text}
        rows={1}
        dir="auto"
        onChange={(e) => {
          setText(e.target.value);
          resize();
        }}
        onKeyDown={onKeyDown}
        placeholder={t("chat.placeholder")}
        className="block max-h-[200px] min-h-[44px] w-full resize-none bg-transparent px-2.5 py-2 text-[0.97rem] outline-none placeholder:text-muted focus-visible:outline-none"
        aria-describedby="chat-input-hint"
        aria-invalid={tooLong || undefined}
      />
      <div className="flex items-center gap-1.5">
        <button type="button" onClick={onVoice} className="flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-border px-3 text-sm text-muted hover:border-accent hover:text-text" aria-label={t("chat.openVoice")}>
          <MicIcon size={17} />
          <span className="hidden sm:inline">{t("chat.voice")}</span>
        </button>
        <button type="button" onClick={onMedicines} className="flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-border px-3 text-sm text-muted hover:border-accent hover:text-text" aria-label={t("chat.openMedicines")}>
          <PillIcon size={17} />
          <span className="hidden sm:inline">{t("chat.medicines")}</span>
        </button>
        <span id="chat-input-hint" className={`ms-auto px-1 text-xs ${tooLong ? "text-danger" : "text-muted"}`} aria-live="polite">
          {text.length > LIMITS.chatMessageChars * 0.8 ? <span className="latin">{`${text.length}/${LIMITS.chatMessageChars}`}</span> : <span className="hidden lg:inline">{t("chat.hint")}</span>}
        </span>
        {streaming ? (
          <button type="button" onClick={onStop} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-text text-bg hover:opacity-85" aria-label={t("chat.stop")}>
            <StopIcon size={16} />
          </button>
        ) : (
          <button type="submit" disabled={!canSend} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40" aria-label={t("chat.send")}>
            <SendIcon size={17} />
          </button>
        )}
      </div>
    </form>
  );
}
