import type { Metadata } from "next";
import { ArchitecturePage } from "@/components/architecture/ArchitecturePage";

export const metadata: Metadata = { title: "How it works" };

export default function Page() {
  return <ArchitecturePage />;
}
