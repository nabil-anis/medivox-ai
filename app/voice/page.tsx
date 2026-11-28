import type { Metadata } from "next";
import { VoicePage } from "@/components/voice/VoicePage";

export const metadata: Metadata = { title: "Voice Screening" };

export default function Page() {
  return <VoicePage />;
}
