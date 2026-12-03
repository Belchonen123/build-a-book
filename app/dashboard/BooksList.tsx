"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Doc } from "@/convex/_generated/dataModel";
import { BookCardThumb } from "./BookCardThumb";

const STATUS_TONES: Record<string, { dot: string; text: string; bg: string }> = {
  draft: {
    dot: "bg-zinc-400",
    text: "text-zinc-700 dark:text-zinc-300",
    bg: "bg-zinc-100/80 dark:bg-zinc-800/80",
  },
  generating: {
    dot: "bg-blue-500 animate-pulse",
    text: "text-blue-700 dark:text-blue-300",
    bg: "bg-blue-100/80 dark:bg-blue-950/40",
  },
  complete: {
    dot: "bg-emerald-500",
    text: "text-emerald-700 dark:text-emerald-300",
    bg: "bg-emerald-100/80 dark:bg-emerald-950/40",
  },
  failed: {
    dot: "bg-red-500",
    text: "text-red-700 dark:text-red-300",
    bg: "bg-red-100/80 dark:bg-red-950/40",
  },
};

function formatRelative(ts: number): string {
  const diff = Date.now() - ts;
  const s = Math.floor(diff / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo}mo ago`;
  return `${Math.floor(mo / 12)}y ago`;
}

export function BooksList() {
  const books = useQuery(api.books.listMine) as Doc<"books">[] | undefined;
  const searchParams = useSearchParams();
  const statusFilter = searchParams.get("status");

  if (books === undefined) {
    return (
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="relative h-[340px] overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 sm:h-[420px]"
          >
            <div className="aspect-[2/3] w-full animate-pulse bg-gradient-to-br from-amber-50 via-rose-50 to-indigo-50 dark:from-amber-950/20 dark:via-rose-950/20 dark:to-indigo-950/20" />
            <div className="flex flex-col gap-2 p-4">
              <div className="h-4 w-3/4 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const filteredBooks =
    statusFilter === "complete"
      ? books.filter((book) => book.status === "complete")
      : statusFilter === "drafts"
        ? books.filter((book) => book.status !== "complete")
        : books;

  if (books.length === 0) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-dashed border-zinc-300 p-6 text-center dark:border-zinc-700 sm:p-10">
        <div className="pointer-events-none absolute inset-0 glow-amber opacity-50" />
        <div className="relative flex flex-col items-center gap-2">
          <span className="font-display text-2xl font-semibold tracking-tight">
            Your first book is one prompt away.
          </span>
          <p className="max-w-md text-sm text-zinc-600 dark:text-zinc-400">
            Hit <span className="font-medium">Create New Book</span> above and
            describe the story in a sentence. We&apos;ll handle the rest.
          </p>
        </div>
      </div>
    );
  }

  if (filteredBooks.length === 0) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-dashed border-zinc-300 p-6 text-center dark:border-zinc-700 sm:p-10">
        <div className="relative flex flex-col items-center gap-2">
          <span className="font-display text-2xl font-semibold tracking-tight">
            No {statusFilter === "complete" ? "complete" : "draft"} books found.
          </span>
          <Link
            href="/dashboard#library"
            className="rounded-full border border-zinc-300 bg-white/70 px-4 py-2 text-xs font-medium transition hover:bg-white dark:border-zinc-700 dark:bg-zinc-950/70"
          >
            Show all books
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {statusFilter && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-200 bg-white/70 px-4 py-3 text-sm dark:border-zinc-800 dark:bg-zinc-950/70">
          <span className="text-zinc-600 dark:text-zinc-400">
            Showing{" "}
            <span className="font-medium text-zinc-900 dark:text-zinc-100">
              {statusFilter === "complete" ? "complete books" : "drafts"}
            </span>
          </span>
          <Link
            href="/dashboard#library"
            className="rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-medium transition hover:bg-white dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            Show all
          </Link>
        </div>
      )}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filteredBooks.map((book) => (
          <BookCard key={book._id} book={book} />
        ))}
      </div>
    </div>
  );
}

function BookCard({ book }: { book: Doc<"books"> }) {
  const removeBook = useMutation(api.books.remove);
  const pages = useQuery(api.pages.listForBook, { bookId: book._id }) as
    | Doc<"pages">[]
    | undefined;
  const characters = useQuery(api.characters.listForBook, {
    bookId: book._id,
  }) as Doc<"characters">[] | undefined;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onDelete(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (
      !confirm(
        `Delete "${book.title || "Untitled"}" This removes the story, characters, and all generated pages. Cannot be undone.`,
      )
    ) {
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await removeBook({ id: book._id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
      setBusy(false);
    }
  }

  const tone = STATUS_TONES[book.status] ?? STATUS_TONES.draft;
  const resumeHref = getBookResumeHref(book, pages, characters);

  return (
    <div className="group relative">
      <Link
        href={resumeHref}
        className="relative flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-zinc-400 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-600"
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-100 dark:bg-zinc-900 sm:aspect-[2/3]">
          <BookCardThumb
            storageId={book.coverStorageId}
            title={book.title || "Untitled"}
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/40 via-black/10 to-transparent" />
          <span
            className={`absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider backdrop-blur ${tone.bg} ${tone.text}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
            {book.status}
          </span>
        </div>

        <div className="flex flex-col gap-1 p-3 sm:p-4">
          <h3 className="font-display line-clamp-2 text-lg font-semibold leading-tight tracking-tight">
            {book.title || "Untitled"}
          </h3>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            {book.authorName?.trim() ? `by ${book.authorName} - ` : ""}
            {book.ageRange} - {book.pageCount}p - {formatRelative(book.createdAt)}
          </p>
          <p className="mt-1 line-clamp-2 text-xs text-zinc-600 dark:text-zinc-400">
            {book.prompt}
          </p>
        </div>
      </Link>

      <Link
        href={`/dashboard/book/${book._id}/preview`}
        title="Preview book"
        className="absolute right-3 bottom-3 z-10 rounded-full border border-zinc-200 bg-white/95 px-3 py-1.5 text-xs font-medium text-zinc-900 shadow-sm backdrop-blur transition hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950/95 dark:text-zinc-100 dark:hover:border-zinc-500"
      >
        Preview book
      </Link>

      <button
        onClick={onDelete}
        disabled={busy}
        title="Delete book"
        className="absolute top-3 right-3 z-10 rounded-full border border-zinc-200 bg-white/90 p-1.5 text-zinc-500 opacity-100 shadow-sm backdrop-blur transition hover:border-red-300 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 dark:border-zinc-700 dark:bg-zinc-950/90 dark:hover:border-red-900 dark:hover:bg-red-950/40 sm:opacity-0 sm:group-hover:opacity-100"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M10 11v6M14 11v6" />
        </svg>
      </button>
      {error && (
        <p className="absolute -bottom-5 right-0 text-[11px] text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

function getBookResumeHref(
  book: Doc<"books">,
  pages: Doc<"pages">[] | undefined,
  characters: Doc<"characters">[] | undefined,
) {
  const base = `/dashboard/book/${book._id}`;
  if (book.status === "complete") {
    return `${base}/kdp`;
  }
  if (pages === undefined || characters === undefined) {
    return base;
  }
  if (pages.length === 0 || book.status === "generating") {
    return base;
  }
  if (
    characters.length > 0 &&
    characters.some((character) => !character.referenceImageStorageId)
  ) {
    return `${base}/characters`;
  }
  if (
    pages.some(
      (page) =>
        !page.imageStorageId ||
        page.imageDirty ||
        page.status === "pending" ||
        page.status === "failed" ||
        page.status === "generating",
    )
  ) {
    return `${base}/pictures`;
  }
  if (!book.coverStorageId) {
    return `${base}/cover`;
  }
  if (!book.interiorPdfStorageId) {
    return `${base}/interior`;
  }
  return `${base}/kdp`;
}
