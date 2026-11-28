import { Suspense } from "react";
import { ChatPage } from "@/components/chat/ChatPage";

export default function HomePage() {
  return (
    <Suspense fallback={<div className="flex-1" />}>
      <ChatPage />
    </Suspense>
  );
}
