import type { Metadata } from "next";
import { AgentPage } from "@/components/agent/AgentPage";

export const metadata: Metadata = { title: "Voice Assistant" };

export default function Page() {
  return <AgentPage />;
}
