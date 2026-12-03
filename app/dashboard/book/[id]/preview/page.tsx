"use client";

import { useParams } from "next/navigation";
import { Id } from "@/convex/_generated/dataModel";
import { PreviewClient } from "./PreviewClient";

export default function PreviewPage() {
  const params = useParams<{ id: string }>();
  const bookId = params.id as Id<"books">;
  return (
    <main className="flex flex-1 flex-col bg-zinc-50 dark:bg-zinc-950">
      <PreviewClient bookId={bookId} />
    </main>
  );
}
