"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useAction, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Doc, Id } from "@/convex/_generated/dataModel";
import { CharactersPanel } from "../CharactersPanel";

export default function BookCharactersPage() {
  const params = useParams<{ id: string }>();
  const bookId = params.id as Id<"books">;
  const book = useQuery(api.books.get, { id: bookId }) as
    | Doc<"books">
    | null
    | undefined;
  const characters = useQuery(api.characters.listForBook, { bookId }) as
    | Doc<"characters">[]
    | undefined;
  const characterRefsJob = useQuery(api.jobs.latestForBookType, {
    bookId,
    jobType: "character_refs",
  });
  const startCharacterReferences = useAction(api.imageGen.startCharacterReferences);
  const [attemptedAutoRefJob, setAttemptedAutoRefJob] = useState(false);
  const [autoRefsError, setAutoRefsError] = useState<string | null>(null);

  const missingRefs = (characters ?? []).filter(
    (c) => !c.referenceImageStorageId,
  );
  const referencesReady = (characters?.length ?? 0) > 0 && missingRefs.length === 0;
  const autoRefsBusy = characterRefsJob?.status === "running";
  const autoGeneratingIds = autoRefsBusy
    ? missingRefs.map((c) => String(c._id))
    : [];
  const progress =
    characters && characters.length > 0
      ? Math.round(
          ((characters.length - missingRefs.length) / characters.length) * 100,
        )
      : 0;
  const displayProgress =
    characterRefsJob?.jobType === "character_refs"
      ? Math.max(progress, characterRefsJob.progress ?? 0)
      : progress;

  useEffect(() => {
    if (
      !characters ||
      characterRefsJob === undefined ||
      missingRefs.length === 0 ||
      autoRefsBusy ||
      attemptedAutoRefJob
    ) {
      return;
    }
    let active = true;
    setAttemptedAutoRefJob(true);
    setAutoRefsError(null);
    startCharacterReferences({ bookId }).catch((err) => {
      if (active) {
        setAutoRefsError(
          err instanceof Error
            ? err.message
            : "Could not auto-generate character references",
        );
      }
    });
    return () => {
      active = false;
    };
  }, [
    attemptedAutoRefJob,
    autoRefsBusy,
    bookId,
    characterRefsJob,
    characters,
    missingRefs.length,
    startCharacterReferences,
  ]);

  useEffect(() => {
    if (missingRefs.length > 0 && characterRefsJob?.status !== "running") {
      setAttemptedAutoRefJob(false);
    }
  }, [characterRefsJob?.status, missingRefs.length]);

  if (book === undefined || characters === undefined) {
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
    <main className="relative flex flex-1 flex-col overflow-hidden bg-[linear-gradient(180deg,#fff7ed_0%,#ffffff_34%,#f8fafc_100%)] dark:bg-[linear-gradient(180deg,#111111_0%,#09090b_44%,#050505_100%)]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(circle_at_24%_8%,rgba(251,191,36,0.20),transparent_34%),radial-gradient(circle_at_78%_12%,rgba(99,102,241,0.16),transparent_32%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[620px] marketing-grid opacity-40" />

      <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-5 sm:gap-6 sm:p-8 lg:p-10">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500 dark:text-zinc-400">
              Step 3 - Character refs
            </span>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-4xl">
              Character references
            </h1>
            <p className="max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
              We auto-generate these. Edit a character prompt if the look is off,
              then regenerate that character before continuing.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-rose-50 p-4 text-sm text-amber-950 shadow-sm dark:border-amber-900/40 dark:from-amber-950/30 dark:to-rose-950/30 dark:text-amber-100">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-1">
                <span className="font-semibold">
                  {autoRefsBusy
                    ? "Generating character references..."
                    : referencesReady
                      ? "Character references are ready"
                      : "Preparing character references"}
                </span>
                <span className="text-xs leading-relaxed text-amber-900/80 dark:text-amber-100/80">
                  This may take up to 5 minutes to generate the characters for
                  the book. You can leave this site in the meanwhile; we will
                  email you a link to continue once it is completed.
                </span>
                <span className="text-xs leading-relaxed text-amber-900/80 dark:text-amber-100/80">
                  If a character does not look right, edit the visual prompt
                  below and click Regenerate ref.
                </span>
              </div>
              <span className="shrink-0 rounded-full bg-white/70 px-3 py-1 text-xs font-semibold text-amber-950 shadow-sm dark:bg-zinc-950/50 dark:text-amber-100">
                {displayProgress}%
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/80 shadow-inner dark:bg-zinc-950/50">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 transition-all"
                style={{ width: `${displayProgress}%` }}
              />
            </div>
            {characterRefsJob?.jobType === "character_refs" && (
              <span className="text-xs text-amber-900/80 dark:text-amber-100/80">
                {characterRefsJob.status} -{" "}
                {characterRefsJob.messages?.[characterRefsJob.messages.length - 1] ??
                  "Working on character references..."}
              </span>
            )}
            {missingRefs.length > 0 && (
              <span className="text-xs text-amber-900/80 dark:text-amber-100/80">
                Still missing: {missingRefs.map((c) => c.name).join(", ")}
              </span>
            )}
            {autoRefsError && (
              <span className="text-xs font-medium text-red-700 dark:text-red-300">
                {autoRefsError}
              </span>
            )}
          </div>
        </div>

        <CharactersPanel
          bookId={book._id}
          autoGeneratingIds={autoGeneratingIds}
        />

        <div className="grid grid-cols-1 gap-2 rounded-2xl border border-zinc-200 bg-white/85 p-3 shadow-sm backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/70 sm:grid-cols-[auto_1fr_auto] sm:items-center">
          <Link
            href={`/dashboard/new?bookId=${book._id}`}
            className="inline-flex items-center justify-center rounded-full border border-zinc-300 bg-white px-5 py-3 text-sm font-medium shadow-sm hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950 dark:hover:bg-zinc-900 sm:py-2.5"
          >
            Back to ideation
          </Link>
          <p className="text-center text-xs text-zinc-500 dark:text-zinc-400 sm:text-left">
            {referencesReady
              ? "Character references are ready. Page art will use these looks."
              : `Waiting for ${missingRefs.length} character reference${
                  missingRefs.length === 1 ? "" : "s"
                } before page art unlocks.`}
          </p>
          {referencesReady ? (
            <Link
              href={`/dashboard/book/${book._id}/pictures`}
              className="inline-flex items-center justify-center rounded-full bg-zinc-950 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200 sm:py-2.5"
            >
              Next: Book pages
            </Link>
          ) : (
            <button
              type="button"
              disabled
              title="Character reference images must finish before page art can start."
              className="inline-flex cursor-not-allowed items-center justify-center rounded-full bg-zinc-300 px-5 py-3 text-sm font-semibold text-white shadow-sm dark:bg-zinc-700 dark:text-zinc-300 sm:py-2.5"
            >
              Waiting for refs
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
