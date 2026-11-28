"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useActiveProfile, useStoreReady } from "@/lib/store/store";
import { Chat, type Tool } from "./Chat";

export function ChatPage({ initialTool }: { initialTool?: Tool }) {
  const params = useSearchParams();
  const profile = useActiveProfile();
  const ready = useStoreReady();
  // The first profile loaded from storage keeps the same chat mounted (no re-render of the
  // server-rendered page); switching to another profile later starts a fresh conversation.
  const [firstProfile, setFirstProfile] = useState<string | null>(null);
  if (ready && firstProfile === null) setFirstProfile(profile.id);
  const profileKey = !ready || firstProfile === null || firstProfile === profile.id ? "first" : profile.id;
  return <Chat key={`${profileKey}|${initialTool ?? ""}|${params.get("new") ?? ""}`} conversationId={params.get("c")} initialTool={initialTool} />;
}
