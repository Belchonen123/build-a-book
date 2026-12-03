"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Doc } from "@/convex/_generated/dataModel";

type Status = "pending" | "active" | "done";

type Step = {
  n: number;
  key: string;
  title: string;
  hint: string;
  anchor: string;
  status: Status;
};

export function WorkflowStepper({
  book,
  pages,
}: {
  book: Doc<"books">;
  pages: Doc<"pages">[];
}) {
  const characters = useQuery(api.characters.listForBook, {
    bookId: book._id,
  }) as Doc<"characters">[] | undefined;
  const job = useQuery(api.jobs.latestForBook, { bookId: book._id }) as
    | Doc<"jobs">
    | null
    | undefined;

  const hasStory = pages.length > 0;
  const generatingStory = book.status === "generating" && !hasStory;
  const characterList = characters ?? [];
  const charsTotal = characterList.length;
  const charsWithRef =
    characterList.filter((c) => !!c.referenceImageStorageId).length;
  const importedFromSeries =
    !!book.seriesId &&
    charsTotal > 0 &&
    characterList.every((c) => !!c.sourceSeriesCharacterId);
  const pagesTotal = pages.length;
  const pagesDone = pages.filter((p) => !!p.imageStorageId).length;
  const imagesRunning = job?.jobType === "images" && job.status === "running";

  const storyStep: Step = {
    n: 0,
    key: "story",
    title: "Story",
    hint: hasStory
      ?
       `${pagesTotal} story beats written`
      : generatingStory
        ?
         "Writing your story..."
        : "Generate the story",
    anchor: "#step-story",
    status: hasStory ? "done" : generatingStory ? "active" : "pending",
  };

  const castStep: Step = {
    n: 0,
    key: "cast",
    title: importedFromSeries ? "Cast (from series)" : "Cast",
    hint:
      charsTotal === 0
        ?
         importedFromSeries
          ?
           "Imported"
          : "Story not written yet"
        : importedFromSeries && charsWithRef === charsTotal
          ?
           `${charsTotal} characters - imported`
          : charsWithRef === charsTotal
            ?
             `${charsTotal} of ${charsTotal} have refs`
            : `${charsWithRef} of ${charsTotal} have refs`,
    anchor: "#step-cast",
    status:
      charsTotal === 0
        ?
         "pending"
        : charsWithRef === charsTotal
          ?
           "done"
          : charsWithRef > 0
            ?
             "active"
            : "pending",
  };

  const pagesStep: Step = {
    n: 0,
    key: "pages",
    title: "Page art",
    hint:
      pagesTotal === 0
        ?
         "Story not written yet"
        : imagesRunning
          ?
          `Generating - ${job?.progress ?? 0}%`
          : pagesDone === pagesTotal
            ?
             `${pagesTotal} of ${pagesTotal} illustrated`
            : `${pagesDone} of ${pagesTotal} illustrated`,
    anchor: "#step-pages",
    status:
      pagesTotal === 0
        ?
         "pending"
        : pagesDone === pagesTotal
          ?
           "done"
          : imagesRunning || pagesDone > 0
            ?
             "active"
            : "pending",
  };

  const coverStep: Step = {
    n: 0,
    key: "cover",
    title: "Cover",
    hint: book.coverStorageId
      ?
       "Front cover ready"
      : pagesTotal === 0
        ?
         "Story not written yet"
        : "Generate the cover",
    anchor: "#step-cover",
    status: book.coverStorageId ? "done" : "pending",
  };

  const pdfStep: Step = {
    n: 0,
    key: "pdf",
    title: "KDP files",
    hint: book.interiorPdfStorageId
      ?
       "Interior PDF built"
      : pagesTotal === 0
        ?
         "Story not written yet"
        : "Build interior + grab fields",
    anchor: "#step-kdp",
    status: book.interiorPdfStorageId ? "done" : "pending",
  };

  const ordered: Step[] = book.seriesId
    ?
     [castStep, storyStep, pagesStep, coverStep, pdfStep]
    : [storyStep, castStep, pagesStep, coverStep, pdfStep];
  const steps: Step[] = ordered.map((s, i) => ({ ...s, n: i + 1 }));

  return (
    <div className="rounded-[1.5rem] border border-white/70 bg-white/80 p-4 shadow-xl shadow-zinc-900/5 backdrop-blur-xl dark:border-white/10 dark:bg-zinc-950/70 sm:p-5">
      <ol className="hidden grid-cols-5 gap-3 md:grid">
        {steps.map((s, i) => (
          <li key={s.key} className="relative flex flex-col items-center gap-2">
            {i > 0 && (
              <div
                className={`absolute -left-1/2 right-1/2 top-4 h-px ${
                  steps[i - 1].status === "done"
                    ?
                     "bg-gradient-to-r from-amber-400 via-rose-400 to-indigo-500"
                    : "bg-zinc-200 dark:bg-zinc-800"
                }`}
              />
            )}
            <a
              href={s.anchor}
              className="group relative z-10 flex w-full flex-col items-center gap-2 rounded-2xl px-2 py-2 transition hover:bg-zinc-50 dark:hover:bg-zinc-900/70"
            >
              <StepDot status={s.status} n={s.n} />
              <div className="flex flex-col items-center text-center">
                <span
                  className={`text-xs font-semibold tracking-tight ${
                    s.status === "pending"
                      ?
                       "text-zinc-500 dark:text-zinc-400"
                      : ""
                  }`}
                >
                  {s.title}
                </span>
                <span className="max-w-[120px] text-balance text-[10px] leading-snug text-zinc-500 dark:text-zinc-400">
                  {s.hint}
                </span>
              </div>
            </a>
          </li>
        ))}
      </ol>

      <ol className="flex flex-col gap-3 md:hidden">
        {steps.map((s) => (
          <li key={s.key}>
            <a
              href={s.anchor}
              className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white/70 p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/50"
            >
              <StepDot status={s.status} n={s.n} />
              <div className="flex flex-col">
                <span className="text-sm font-medium">{s.title}</span>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {s.hint}
                </span>
              </div>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}

function StepDot({ status, n }: { status: Status; n: number }) {
  if (status === "done") {
    return (
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 via-rose-500 to-indigo-500 text-white shadow-lg shadow-rose-500/20">
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </span>
    );
  }
  if (status === "active") {
    return (
      <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white text-xs font-semibold text-zinc-900 shadow-lg shadow-amber-500/20 ring-2 ring-amber-400 dark:bg-zinc-950 dark:text-zinc-50">
        <span className="absolute inset-0 animate-ping rounded-full bg-amber-400/40" />
        <span className="relative">{n}</span>
      </span>
    );
  }
  return (
    <span className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-300 bg-white text-xs font-semibold text-zinc-500 shadow-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400">
      {n}
    </span>
  );
}
