import type { Metadata } from "next";
import { MedicinesPage } from "@/components/medicines/MedicinesPage";

export const metadata: Metadata = { title: "Medicine Checker" };

export default function Page() {
  return <MedicinesPage />;
}
