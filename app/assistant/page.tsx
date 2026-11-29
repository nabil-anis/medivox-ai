import type { Metadata } from "next";
import { NoorLive } from "@/components/noor/NoorLive";

export const metadata: Metadata = { title: "Noor" };

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      <NoorLive />
    </div>
  );
}
