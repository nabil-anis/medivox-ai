import type { Metadata } from "next";
import { EvidenceClient } from "@/components/evidence/EvidenceClient";

export const metadata: Metadata = { title: "Evidence" };

export default function Page() {
  return <EvidenceClient />;
}
