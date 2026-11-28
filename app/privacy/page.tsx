import type { Metadata } from "next";
import { PrivacyPage } from "@/components/settings/PrivacyPage";

export const metadata: Metadata = { title: "Privacy and disclaimer" };

export default function Page() {
  return <PrivacyPage />;
}
