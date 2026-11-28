import type { Metadata } from "next";
import { ReportPage } from "@/components/settings/ReportPage";

export const metadata: Metadata = { title: "Report", robots: { index: false } };

export default function Page() {
  return <ReportPage />;
}
