"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { postJson } from "@/lib/client/api";
import type { ShareCardContent } from "@/lib/gemini/schemas";
import { formatDate, translate, type Lang } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { drawShareCard, type CardContent } from "@/lib/shareCanvas";
import type { MedicineCheck } from "@/lib/store/schema";
import { highestSeverity } from "../medicines/MedicineResultCard";
import { Skeleton } from "../ui/Skeleton";
import { CloseIcon, DownloadIcon, FileIcon, ShareIcon } from "../ui/icons";

function fallbackQuestions(lang: Lang): string[] {
  return (["share.fallbackQ1", "share.fallbackQ2", "share.fallbackQ3", "share.fallbackQ4"] as const).map((k) => translate(lang, k));
}

/** Text version of the card, for WhatsApp or copying. */
export function cardText(c: CardContent): string {
  return [c.title, c.headline, "", `${c.medicinesLabel}: ${c.medicines.join(", ")}`, c.riskLine, "", `${c.questionsLabel}:`, ...c.questions.map((q, i) => `${i + 1}. ${q}`), "", c.disclaimer].filter((l) => l !== undefined).join("\n");
}

export function ShareCardButton({ check }: { check: MedicineCheck }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex min-h-11 items-center gap-1.5 rounded-full border border-border px-3.5 text-sm hover:border-accent" data-testid="share-card-button">
        <FileIcon size={16} /> {t("share.button")}
      </button>
      <AnimatePresence>{open && <ShareDialog check={check} onClose={() => setOpen(false)} />}</AnimatePresence>
    </>
  );
}

function ShareDialog({ check, onClose }: { check: MedicineCheck; onClose: () => void }) {
  const { t, lang } = useI18n();
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [content, setContent] = useState<CardContent | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    let alive = true;
    let objectUrl: string | null = null;
    (async () => {
      const result = check.result!;
      const top = highestSeverity(result.pairs);
      const medicines = check.medicines.map((m) => `${m.input} (${m.ingredients.join(", ")})`);
      const res = await postJson<{ card: ShareCardContent }>(
        "/api/share-card",
        { language: lang, medicines: check.medicines.map((m) => m.input), pairs: result.pairs.map((p) => ({ pair: p.pair, status: p.status, severity: p.severity })) },
        30_000,
      );
      const ai = res.ok && res.data.card.questions.length >= 3 ? res.data.card : null;
      const c: CardContent = {
        lang,
        title: t("share.title"),
        headline: ai?.headline ?? (top === "none" ? t("res.summaryNone", { total: result.pairs.length }) : t("res.summaryFound", { found: result.pairs.filter((p) => p.status === "interaction_found").length, total: result.pairs.length })),
        medicinesLabel: t("share.medicines"),
        medicines,
        riskLevel: top,
        riskLine: top === "none" ? t("res.status.none_found_in_labels") : t("share.risk", { level: t(`res.sev.${top}`) }),
        questionsLabel: t("share.questions"),
        questions: ai?.questions ?? fallbackQuestions(lang),
        disclaimer: `${check.sample ? `${t("res.sampleNote")} ` : ""}${t("app.disclaimer")}`,
        footer: t("share.generated", { date: formatDate(lang, Date.now()) }),
      };
      const b = await drawShareCard(c);
      if (!alive) return;
      objectUrl = URL.createObjectURL(b);
      setContent(c);
      setBlob(b);
      setUrl(objectUrl);
    })();
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [check, lang, t]);

  const fileName = `medivox-pharmacist-card-${new Date().toISOString().slice(0, 10)}.png`;

  async function share() {
    if (!blob || !content) return;
    const file = new File([blob], fileName, { type: "image/png" });
    // Web Share with files opens the phone's share sheet (WhatsApp included); otherwise download.
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: content.title, text: content.title });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    download();
  }

  function download() {
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
  }

  return (
    <motion.div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <button type="button" className="absolute inset-0 bg-black/40" aria-label={t("common.close")} onClick={onClose} />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 34 }}
        className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-border bg-card p-5 shadow-xl sm:rounded-3xl"
        data-testid="share-dialog"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 id="share-title" className="font-serif text-lg font-semibold">
            {t("share.dialogTitle")}
          </h2>
          <button ref={closeRef} type="button" onClick={onClose} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-subtle" aria-label={t("common.close")}>
            <CloseIcon />
          </button>
        </div>
        {url && content ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local blob preview, not an optimisable asset
          <img src={url} alt={`${t("share.preview")}: ${cardText(content)}`} className="w-full rounded-xl border border-border" data-testid="share-preview" />
        ) : (
          <div role="status" aria-label={t("share.making")}>
            <Skeleton className="aspect-[4/5] w-full" />
          </div>
        )}
        <div className="mt-4 grid gap-2">
          <button type="button" onClick={() => void share()} disabled={!blob} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent font-medium text-on-accent hover:bg-accent-hover disabled:opacity-50">
            <ShareIcon size={18} /> {t("share.share")}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={download} disabled={!url} className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border text-sm hover:border-accent disabled:opacity-50" data-testid="share-download">
              <DownloadIcon size={16} /> {t("share.download")}
            </button>
            <a
              href={content ? `https://wa.me/?text=${encodeURIComponent(cardText(content))}` : undefined}
              target="_blank"
              rel="noopener noreferrer"
              aria-disabled={!content}
              className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border text-center text-sm hover:border-accent"
            >
              {t("share.whatsapp")}
            </a>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
