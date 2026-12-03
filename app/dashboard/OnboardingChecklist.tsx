"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Doc } from "@/convex/_generated/dataModel";

const DISMISS_KEY = "kbg-onboarding-dismissed";

type Step = {
  key: string;
  title: string;
  hint: string;
  cta?: { href: string; label: string };
  done: boolean;
};

export function OnboardingChecklist() {
  const books = useQuery(api.books.listMine) as Doc<"books">[] | undefined;
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(DISMISS_KEY) === "1");
    } catch {}
  }, []);

  const hasBook = books !== undefined && books.length > 0;
  const firstBook = books?.[0];
  const firstBookId = firstBook?._id;
  const firstBookCharsLoaded = useQuery(
    api.characters.listForBook,
    firstBookId ? { bookId: firstBookId } : "skip",
  ) as Doc<"characters">[] | undefined;

  if (books === undefined || dismissed) return null;

  const hasStory =
    !!firstBook &&
    (firstBook.status !== "draft" || firstBook.title.trim() !== "");
  const charsTotal = firstBookCharsLoaded?.length ?? 0;
  const charsWithRef =
    firstBookCharsLoaded?.filter((c) => !!c.referenceImageStorageId).length ?? 0;
  const allRefsDone = hasStory && charsTotal > 0 && charsWithRef === charsTotal;
  const hasCover = !!firstBook?.coverStorageId;
  const hasPdf = !!firstBook?.interiorPdfStorageId;

  const steps: Step[] = [
    {
      key: "book",
      title: "Create your first book",
      hint: "A one-line idea is enough. We'll handle the rest.",
      cta: hasBook ? undefined : { href: "/dashboard/new", label: "Create book" },
      done: hasBook,
    },
    {
      key: "story",
      title: "Generate the story",
      hint: "Hit Generate Story on the book page. About 1-2 minutes.",
      cta:
        hasBook && !hasStory && firstBookId
          ? { href: `/dashboard/book/${firstBookId}`, label: "Open book" }
          : undefined,
      done: hasStory,
    },
    {
      key: "refs",
      title: "Lock in character references",
      hint: "Generate a reference image for each character before moving on.",
      cta:
        hasStory && !allRefsDone && firstBookId
          ? { href: `/dashboard/book/${firstBookId}#step-cast`, label: "Set refs" }
          : undefined,
      done: allRefsDone,
    },
    {
      key: "cover",
      title: "Generate the cover",
      hint: "Pick Nano Banana Pro for consistency or GPT-image-1 for sharper text.",
      cta:
        allRefsDone && !hasCover && firstBookId
          ? { href: `/dashboard/book/${firstBookId}#step-cover`, label: "Make cover" }
          : undefined,
      done: hasCover,
    },
    {
      key: "pdf",
      title: "Build the KDP files",
      hint: "Front cover image plus interior PDF, ready to upload.",
      cta:
        hasCover && !hasPdf && firstBookId
          ? { href: `/dashboard/book/${firstBookId}#step-kdp`, label: "Build PDF" }
          : undefined,
      done: hasPdf,
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const allDone = completedCount === steps.length;

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {}
    setDismissed(true);
  }

  if (allDone) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50 p-4 dark:border-emerald-900/40 dark:from-emerald-950/30 dark:to-teal-950/30">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-white">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </span>
          <div className="flex flex-col">
            <span className="text-sm font-semibold">You shipped your first book</span>
            <span className="text-xs text-zinc-600 dark:text-zinc-400">
              Onboarding complete. The whole studio is yours.
            </span>
          </div>
        </div>
        <button
          onClick={dismiss}
          className="text-xs text-zinc-500 underline hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-50"
        >
          Dismiss
        </button>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
      <div className="pointer-events-none absolute inset-0 -z-10 glow-amber opacity-20" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-500 dark:text-zinc-400">
            Getting started
          </span>
          <span className="font-display text-lg font-semibold tracking-tight">
            {completedCount} of {steps.length} steps complete
          </span>
        </div>
        <button
          onClick={dismiss}
          className="text-xs text-zinc-500 underline hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-50"
        >
          Hide
        </button>
      </div>
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-900">
        <div
          className="h-full bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 transition-all"
          style={{ width: `${(completedCount / steps.length) * 100}%` }}
        />
      </div>
      <ol className="mt-5 flex flex-col gap-2.5">
        {steps.map((s, i) => {
          const upcoming = !s.done && (i === 0 ? false : !steps[i - 1].done);
          const isCurrent = !s.done && !upcoming;
          return (
            <li
              key={s.key}
              className={`flex items-start gap-3 rounded-xl border p-3 transition ${
                s.done
                  ? "border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/40 dark:bg-emerald-950/20"
                  : isCurrent
                    ? "border-amber-200 bg-amber-50/40 dark:border-amber-900/40 dark:bg-amber-950/20"
                    : "border-zinc-200 dark:border-zinc-800"
              }`}
            >
              <StepCircle done={s.done} active={isCurrent} n={i + 1} />
              <div className="flex flex-1 flex-col">
                <span
                  className={`text-sm font-medium ${
                    s.done ? "text-zinc-600 line-through dark:text-zinc-400" : ""
                  }`}
                >
                  {s.title}
                </span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {s.hint}
                </span>
              </div>
              {s.cta && (
                <Link
                  href={s.cta.href}
                  className="shrink-0 self-center rounded-full bg-zinc-900 px-3 py-1.5 text-[11px] font-medium text-white shadow-sm hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  {s.cta.label} -&gt;
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function StepCircle({
  done,
  active,
  n,
}: {
  done: boolean;
  active: boolean;
  n: number;
}) {
  if (done) {
    return (
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 via-rose-500 to-indigo-500 text-white">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </span>
    );
  }
  if (active) {
    return (
      <span className="relative mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[10px] font-semibold text-zinc-900 ring-2 ring-amber-400 dark:bg-zinc-950 dark:text-zinc-50">
        <span className="absolute inset-0 animate-ping rounded-full bg-amber-400/40" />
        <span className="relative">{n}</span>
      </span>
    );
  }
  return (
    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-zinc-300 bg-white text-[10px] font-semibold text-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400">
      {n}
    </span>
  );
}
