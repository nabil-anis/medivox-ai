import type { Metadata } from "next";
import { OfflinePage } from "@/components/settings/OfflinePage";

export const metadata: Metadata = { title: "Offline" };

export default function Page() {
  return <OfflinePage />;
}
