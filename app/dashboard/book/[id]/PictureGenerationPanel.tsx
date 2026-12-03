"use client";

import { useEffect, useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Doc } from "@/convex/_generated/dataModel";

export function PictureGenerationPanel({
  book,
  pages,
  blocked,
}: {
  book: Doc<"books">;
  pages: Doc<"pages">[];
  blocked: boolean;
}) {
  const job = useQuery(api.jobs.latestForBook, { bookId: book._id });
  const generateAll = useAction(api.imageGen.generateAllImages);
  const pauseImages = useMutation(api.jobs.pauseImagesForBook);
  const [busy, setBusy] = useState(false);
  const [attemptedAutoStart, setAttemptedAutoStart] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isImagesJob = job?.jobType === "images";
  const running = isImagesJob && job?.status === "running";
  const paused = isImagesJob && job?.status === "paused";
  const unfinishedCount = pages.filter(
    (page) =>
      !page.imageStorageId || page.imageDirty || page.status !== "complete",
  ).length;
  const readyToGenerate = !blocked && unfinishedCount > 0;

  useEffect(() => {
    if (
      attemptedAutoStart ||
      blocked ||
      busy ||
      !readyToGenerate ||
      job === undefined ||
      running ||
      paused
    ) {
      return;
    }
    setAttemptedAutoStart(true);
    void onGenerateAll();
  }, [
    attemptedAutoStart,
    blocked,
    busy,
    job,
    paused,
    readyToGenerate,
    running,
  ]);

  async function onGenerateAll() {
    setError(null);
    setBusy(true);
    try {
      await generateAll({ bookId: book._id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function onPause() {
    setError(null);
    setBusy(true);
    try {
      await pauseImages({ bookId: book._id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to pause");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-amber-200 bg-white/90 p-4 shadow-xl shadow-amber-500/10 backdrop-blur-xl dark:border-amber-900/40 dark:bg-zinc-950/80 sm:rounded-[1.5rem] sm:p-5 sm:shadow-2xl">
      <div className="grid grid-cols-1 items-center gap-3 lg:grid-cols-[1fr_minmax(260px,360px)] lg:gap-4">
        <div className="flex min-w-0 flex-col">
          <span className="font-display text-lg font-semibold tracking-tight sm:text-xl">
            Generate the book pictures
          </span>
          <span className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-sm">
            Pictures auto-start as soon as character references are ready. You
            can leave this page; they keep rendering in the background, and you
            can come back anytime to check progress. Each picture can take up to
            1 minute. Use Pause to stop after the current picture finishes.
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2">
          {running ? (
            <button
              type="button"
              onClick={onPause}
              disabled={busy}
              className="w-full rounded-xl border border-amber-300 bg-amber-50 px-4 py-4 text-sm font-semibold text-amber-950 shadow-lg shadow-amber-900/10 transition hover:-translate-y-0.5 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100 sm:rounded-2xl sm:px-6 sm:py-5 sm:text-base"
            >
              {busy ? "Pausing..." : "Pause Generation"}
            </button>
          ) : (
            <button
              type="button"
              onClick={onGenerateAll}
              disabled={busy || blocked || !readyToGenerate}
              title={
                blocked ? "Generate every character's reference image first" : ""
              }
              className="w-full rounded-xl bg-zinc-950 px-4 py-4 text-sm font-semibold text-white shadow-lg shadow-zinc-900/20 transition hover:-translate-y-0.5 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-zinc-50 dark:text-zinc-900 dark:shadow-zinc-50/10 dark:hover:bg-zinc-200 sm:rounded-2xl sm:px-6 sm:py-5 sm:text-base sm:shadow-xl"
            >
              {busy
                ? "Starting..."
                : blocked
                  ? "Waiting For Character Refs"
                  : paused
                    ? "Resume Generation"
                    : readyToGenerate
                      ? "Start Picture Generation"
                      : "All Pictures Complete"}
            </button>
          )}
          <span className="text-center text-[11px] text-zinc-500 dark:text-zinc-400">
            {running
              ? "Generating in the background."
              : paused
                ? "Paused. Resume when you are ready."
                : readyToGenerate
                  ? "Auto-starting picture generation."
                  : "No unfinished page pictures."}
          </span>
        </div>
      </div>
      {isImagesJob && (
        <div className="mt-4 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
            <span>
              {running
                ? "Images are rendering in the background. You can leave and come back."
                : paused
                  ? "Image generation is paused. Resume to continue unfinished pages."
                : job?.status === "complete"
                  ? "All page pictures are complete."
                  : "Image generation status"}
            </span>
            <span>{job?.progress ?? 0}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-900">
            <div
              className="h-full bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 transition-all"
              style={{ width: `${job?.progress ?? 0}%` }}
            />
          </div>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
            {job?.status} - {job?.progress ?? 0}%
            {job?.error ? ` - ${job.error}` : ""}
          </span>
          {job?.messages && job.messages.length > 0 && (
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {job.messages[job.messages.length - 1]}
            </span>
          )}
        </div>
      )}
      {error && (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}
