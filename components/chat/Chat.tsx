"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { errorCodeFrom } from "@/lib/client/api";
import { isErrorCode } from "@/lib/errors";
import type { ChatMessage } from "@/lib/gemini/schemas";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { LIMITS } from "@/lib/limits";
import { newId, upsertConversation } from "@/lib/store/ops";
import type { Conversation, Profile, StoredMessage } from "@/lib/store/schema";
import { update, useActiveProfile } from "@/lib/store/store";
import dynamic from "next/dynamic";
import { LogoMark } from "../ui/Logo";
import { SetupBanner } from "../ui/SetupBanner";
import { ResultSkeleton } from "../ui/Skeleton";
import { Thinking } from "../ui/Thinking";

// Loaded on demand, so the home page stays light.
const loading = () => <ResultSkeleton label="" />;
const VoiceCheck = dynamic(() => import("../voice/VoiceCheck").then((m) => m.VoiceCheck), { loading });
const VoiceResultCard = dynamic(() => import("../voice/VoiceResultCard").then((m) => m.VoiceResultCard), { loading });
const MedicineChecker = dynamic(() => import("../medicines/MedicineChecker").then((m) => m.MedicineChecker), { loading });
const MedicineResultCard = dynamic(() => import("../medicines/MedicineResultCard").then((m) => m.MedicineResultCard), { loading });
const Markdown = dynamic(() => import("../ui/Markdown").then((m) => m.Markdown));
import { ChatInput } from "./ChatInput";
import { EmptyState } from "./EmptyState";

export type Tool = "voice" | "medicines";

function freshConversation(): Conversation {
  const now = Date.now();
  return { id: newId(), title: "", createdAt: now, updatedAt: now, messages: [] };
}

function titleFrom(messages: StoredMessage[], fallback: string): string {
  const first = messages.find((m) => m.kind === "text" && m.role === "user");
  if (first?.kind === "text") {
    const text = first.content.replace(/\s+/g, " ").trim();
    return text.length > 48 ? `${text.slice(0, 48)}…` : text;
  }
  return fallback;
}

/** Turn stored messages into plain text turns the chat API can use as context. */
export function toApiMessages(messages: StoredMessage[], profile: Profile): ChatMessage[] {
  const out: ChatMessage[] = [];
  for (const m of messages) {
    if (m.kind === "text") {
      if (m.error || !m.content.trim()) continue;
      out.push({ role: m.role, content: m.content.slice(0, LIMITS.chatMessageChars * 4) });
    } else if (m.kind === "voice-result") {
      const s = profile.voiceSessions.find((x) => x.id === m.sessionId);
      if (!s) continue;
      const f = s.features;
      out.push({
        role: "assistant",
        content:
          `[Voice screening result shown to the user] Pitch ${f.f0MeanHz.toFixed(1)} Hz, jitter ${f.jitterLocalPct.toFixed(2)} %, shimmer ${f.shimmerLocalPct.toFixed(2)} %, HNR ${f.hnrDb.toFixed(1)} dB.` +
          (s.result ? ` Summary: ${s.result.summary}` : ""),
      });
    } else {
      const c = profile.checks.find((x) => x.id === m.checkId);
      if (!c?.result) continue;
      out.push({
        role: "assistant",
        content:
          "[Medicine check result shown to the user] " +
          c.result.pairs.map((p) => `${p.pair[0]} + ${p.pair[1]}: ${p.status.replace(/_/g, " ")}${p.status === "interaction_found" ? ` (AI severity estimate: ${p.severity})` : ""}`).join("; "),
      });
    }
  }
  return out.slice(-LIMITS.chatHistoryMessages);
}

export function Chat({ conversationId, initialTool }: { conversationId?: string | null; initialTool?: Tool }) {
  const router = useRouter();
  const { t, lang } = useI18n();
  const profile = useActiveProfile();
  const find = useCallback((id?: string | null) => (id ? profile.conversations.find((c) => c.id === id) : undefined), [profile.conversations]);

  const [conv, setConv] = useState<Conversation>(() => find(conversationId) ?? freshConversation());
  const [tool, setTool] = useState<Tool | null>(initialTool ?? null);
  const [streaming, setStreaming] = useState(false);
  const [waitingFirstChunk, setWaitingFirstChunk] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const [loadedFor, setLoadedFor] = useState(conversationId ?? null);
  // A different saved chat was opened from the sidebar: load it ("adjust state on prop change").
  if ((conversationId ?? null) !== loadedFor) {
    setLoadedFor(conversationId ?? null);
    if (conversationId !== conv.id) {
      setConv(find(conversationId) ?? freshConversation());
      setTool(null);
    }
  }
  // Stored data arrives just after the first render: open the chat named in the URL.
  const [profileSeen, setProfileSeen] = useState(profile.id);
  if (profile.id !== profileSeen) {
    setProfileSeen(profile.id);
    const saved = find(conversationId);
    if (saved && !conv.messages.length) setConv(saved);
  }
  const bottomRef = useRef<HTMLDivElement>(null);
  const convRef = useRef(conv);
  useEffect(() => {
    convRef.current = conv;
  }, [conv]);
  // Opening a different conversation stops any reply still streaming into the old one.
  useEffect(() => () => abortRef.current?.abort(), [conv.id]);

  // Save into the active profile whenever the conversation changes (debounced while streaming).
  useEffect(() => {
    if (!conv.messages.length) return;
    const profileId = profile.id;
    const timer = setTimeout(
      () => update((d) => upsertConversation(d, profileId, { ...conv, title: titleFrom(conv.messages, t("nav.newChat")), updatedAt: Date.now() })),
      streaming ? 400 : 0,
    );
    return () => clearTimeout(timer);
  }, [conv, streaming, profile.id, t]);

  // Keep the URL pointing at this conversation once it has content, so it can be reopened.
  const linkUrl = useCallback(() => {
    if (window.location.pathname === "/" && new URLSearchParams(window.location.search).get("c") !== convRef.current.id) {
      window.history.replaceState(null, "", `/?c=${encodeURIComponent(convRef.current.id)}`);
    }
  }, []);

  useEffect(() => {
    if (!conv.messages.length && !tool) return; // keep the greeting at the top
    bottomRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [conv.messages.length, tool, waitingFirstChunk]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const appendMessage = useCallback(
    (msg: StoredMessage) => {
      setConv((c) => ({ ...c, messages: [...c.messages, msg] }));
      linkUrl();
    },
    [linkUrl],
  );

  const send = useCallback(
    async (text: string, base: StoredMessage[] = convRef.current.messages) => {
      const userMsg: StoredMessage = { id: newId(), kind: "text", role: "user", content: text };
      const assistantId = newId();
      const history = [...base, userMsg];
      const next: Conversation = { ...convRef.current, messages: [...history, { id: assistantId, kind: "text", role: "assistant", content: "" }] };
      convRef.current = next;
      setConv(next);
      linkUrl();
      setStreaming(true);
      setWaitingFirstChunk(true);
      const controller = new AbortController();
      abortRef.current = controller;

      type TextMsg = Extract<StoredMessage, { kind: "text" }>;
      const patch = (fn: (m: TextMsg) => Partial<TextMsg>) =>
        setConv((c) => ({ ...c, messages: c.messages.map((m) => (m.id === assistantId && m.kind === "text" ? { ...m, ...fn(m) } : m)) }));

      try {
        if (!navigator.onLine) {
          patch(() => ({ content: "offline", error: true }));
          return;
        }
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: toApiMessages(history, profile), language: lang }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          // Errors are stored as a code, so they are shown in whichever language is active.
          const code = await errorCodeFrom(res);
          patch(() => ({ content: code, error: true }));
          return;
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          if (chunk) {
            setWaitingFirstChunk(false);
            patch((m) => ({ content: m.content + chunk }));
          }
        }
      } catch {
        if (controller.signal.aborted) patch((m) => ({ content: m.content ? `${m.content}\n\n_${t("chat.stopped")}_` : `_${t("chat.stopped")}_` }));
        else patch(() => ({ content: navigator.onLine ? "network" : "offline", error: true }));
      } finally {
        setStreaming(false);
        setWaitingFirstChunk(false);
        abortRef.current = null;
      }
    },
    [linkUrl, profile, lang, t],
  );

  const retryLast = useCallback(() => {
    const msgs = convRef.current.messages;
    const lastUser = [...msgs].reverse().find((m) => m.kind === "text" && m.role === "user");
    if (!lastUser || lastUser.kind !== "text") return;
    void send(lastUser.content, msgs.slice(0, msgs.lastIndexOf(lastUser)));
  }, [send]);

  const empty = conv.messages.length === 0 && !tool;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto" data-testid="conversation">
        <div className="mx-auto flex w-full max-w-[760px] flex-col px-4 pb-6 pt-6 sm:px-6 sm:pt-10">
          <SetupBanner />
          {empty ? (
            <EmptyState onVoice={() => setTool("voice")} onMedicines={() => setTool("medicines")} onHowItWorks={() => router.push("/how-it-works")} />
          ) : (
            <ol className="flex flex-col gap-6" aria-label={t("chat.conversation")}>
              <AnimatePresence initial={false}>
                {conv.messages.map((m, i) => (
                  <motion.li key={m.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 380, damping: 32 }}>
                    <MessageView message={m} profile={profile} isLast={i === conv.messages.length - 1} thinking={waitingFirstChunk && i === conv.messages.length - 1} onRetry={retryLast} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ol>
          )}
          {tool === "voice" && (
            <div className={conv.messages.length ? "mt-6" : ""}>
              <VoiceCheck
                onCancel={() => setTool(null)}
                onComplete={(sessionId) => {
                  setTool(null);
                  appendMessage({ id: newId(), kind: "voice-result", sessionId });
                }}
              />
            </div>
          )}
          {tool === "medicines" && (
            <div className={conv.messages.length ? "mt-6" : ""}>
              <MedicineChecker
                onCancel={() => setTool(null)}
                onComplete={(checkId) => {
                  setTool(null);
                  appendMessage({ id: newId(), kind: "medicine-result", checkId });
                }}
              />
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>
      <div className="no-print mx-auto w-full max-w-[760px] px-3 pb-3 sm:px-6">
        <ChatInput streaming={streaming} onSend={send} onStop={() => abortRef.current?.abort()} onVoice={() => setTool("voice")} onMedicines={() => setTool("medicines")} />
      </div>
    </div>
  );
}

function MessageView({ message, profile, isLast, thinking, onRetry }: { message: StoredMessage; profile: Profile; isLast: boolean; thinking: boolean; onRetry: () => void }) {
  const { t } = useI18n();
  if (message.kind === "voice-result") {
    const s = profile.voiceSessions.find((x) => x.id === message.sessionId);
    return s ? <VoiceResultCard session={s} /> : <p className="text-sm text-muted">{t("chat.resultRemoved")}</p>;
  }
  if (message.kind === "medicine-result") {
    const c = profile.checks.find((x) => x.id === message.checkId);
    return c ? <MedicineResultCard check={c} /> : <p className="text-sm text-muted">{t("chat.resultRemoved")}</p>;
  }
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl bg-sidebar px-4 py-2.5 text-[0.95rem]" data-testid="user-message" dir="auto">
          <span className="sr-only">{t("chat.you")} </span>
          {message.content}
        </div>
      </div>
    );
  }
  const errorText = message.error ? (isErrorCode(message.content) ? t(`err.${message.content}`) : message.content) : "";
  return (
    <div className="flex gap-3" data-testid="assistant-message">
      <div className="mt-1 shrink-0">
        <LogoMark size={24} />
      </div>
      <div className="min-w-0 flex-1" dir="auto">
        <span className="sr-only">{t("chat.replied")} </span>
        {thinking && !message.content ? (
          <Thinking label={t("chat.thinking")} />
        ) : message.error ? (
          <div role="alert" className="rounded-2xl border border-danger/40 bg-danger/5 px-4 py-3 text-sm" data-testid="chat-error">
            <p>{errorText}</p>
            {isLast && (
              <button type="button" onClick={onRetry} className="mt-1 min-h-11 font-medium text-accent-ink underline underline-offset-2">
                {t("common.retry")}
              </button>
            )}
          </div>
        ) : (
          <Markdown>{message.content}</Markdown>
        )}
      </div>
    </div>
  );
}
