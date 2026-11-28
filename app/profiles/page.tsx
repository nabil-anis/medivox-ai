import type { Metadata } from "next";
import { ProfilesPage } from "@/components/profiles/ProfilesPage";

export const metadata: Metadata = { title: "Family profiles" };

export default function Page() {
  return <ProfilesPage />;
}
