"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Doc, Id } from "@/convex/_generated/dataModel";
import { KdpReadyPanel } from "../KdpReadyPanel";

export default function BookKdpPage() {
  const params = useParams<{ id: string }>();
  const bookId = params.id as Id<"books">;
  const book = useQuery(api.books.get, { id: bookId }) as
    | Doc<"books">
    | null
    | undefined;
  const pages = useQuery(api.pages.listForBook, { bookId }) as
    | Doc<"pages">[]
    | undefined;

  if (book === undefined || pages === undefined) {
    return (
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-6 sm:p-10">
        <div className="h-28 animate-pulse rounded-3xl bg-zinc-100 dark:bg-zinc-900" />
        <div className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
      </main>
    );
  }

  if (book === null) {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-2 p-12 text-center">
        <h1 className="font-display text-4xl font-semibold tracking-tight">
          Book not found
        </h1>
        <Link
          href="/dashboard"
          className="mt-4 rounded-full border border-zinc-300 px-4 py-2 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
        >
          Back to dashboard
        </Link>
      </main>
    );
  }

  return (
    <main className="relative flex flex-1 flex-col overflow-x-hidden bg-[linear-gradient(180deg,#fff7ed_0%,#ffffff_34%,#f8fafc_100%)] dark:bg-[linear-gradient(180deg,#111111_0%,#09090b_44%,#050505_100%)]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(circle_at_24%_8%,rgba(251,191,36,0.20),transparent_34%),radial-gradient(circle_at_78%_12%,rgba(99,102,241,0.16),transparent_32%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[620px] marketing-grid opacity-40" />

      <div className="relative mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-5 sm:gap-6 sm:p-8 lg:p-10">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
              Final step
            </span>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-4xl">
              Kindle Direct Publishing for Amazon
            </h1>
            <p className="max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
              Download the assets and copy the publishing fields into Amazon KDP.
            </p>
          </div>
          <Link
            href={`/dashboard/book/${book._id}/interior`}
            className="inline-flex w-full items-center justify-center rounded-full border border-zinc-300 bg-white/80 px-4 py-2 text-xs font-medium shadow-sm hover:bg-white dark:border-zinc-700 dark:bg-zinc-950/70 dark:hover:bg-zinc-900 sm:w-auto"
          >
            Back to interior
          </Link>
        </div>

        <KdpReadyPanel book={book} pages={pages} />
      </div>
    </main>
  );
}
