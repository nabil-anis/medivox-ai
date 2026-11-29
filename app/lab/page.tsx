import type { Metadata } from "next";
import { LabClient } from "@/components/lab/LabClient";

export const metadata: Metadata = { title: "Interaction lab" };

export default function Page() {
  return <LabClient />;
}
