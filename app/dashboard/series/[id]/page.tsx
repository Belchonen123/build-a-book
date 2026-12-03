"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Doc, Id } from "@/convex/_generated/dataModel";
import { SeriesCharacters } from "./SeriesCharacters";

export default function SeriesPage() {
  const params = useParams<{ id: string }>();
  const seriesId = params.id as Id<"series">;
  const series = useQuery(api.series.get, { id: seriesId }) as
    | Doc<"series">
    | null
    | undefined;
  const books = useQuery(api.series.listBooks, { seriesId }) as
    | Doc<"books">[]
    | undefined;
  const characters = useQuery(api.series.listCharacters, { seriesId }) as
    | Doc<"seriesCharacters">[]
    | undefined;
  const update = useMutation(api.series.update);
  const regenerate = useAction(api.seriesGen.regenerateBlueprint);

  const safeBooks = books ?? [];
  const safeCharacters = characters ?? [];
  const locations = series?.locations ?? [];
  const recurringObjects = series?.recurringObjects ?? [];
  const themes = series?.themes ?? [];
  const missingRefs = safeCharacters.filter(
    (c) => !c.referenceImageStorageId,
  );
  const noCast = safeCharacters.length === 0;
  const refsBlocking = noCast || missingRefs.length > 0;
  const [busy, setBusy] = useState(false);
  const [regenError, setRegenError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (series) {
      setName(series.name);
      setDescription(series.description ?? "");
    }
  }, [series]);

  if (series === undefined) {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 p-6">
        <div className="h-8 w-1/3 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />
        <div className="h-32 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />
      </main>
    );
  }

  if (series === null) {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 p-6">
        <h1 className="text-2xl font-bold tracking-tight">Series not found</h1>
      </main>
    );
  }

  async function onRegenerate(replaceCharacters: boolean) {
    if (
      replaceCharacters &&
      !confirm(
        "Replace cast too This deletes the current characters and any reference images you've already generated. Title, description, and art style are always replaced.",
      )
    ) {
      return;
    }
    setRegenError(null);
    setBusy(true);
    try {
      await regenerate({ seriesId, replaceCharacters });
    } catch (err) {
      setRegenError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative mx-auto flex w-full max-w-4xl flex-1 flex-col gap-7 px-4 py-6 sm:gap-10 sm:p-8">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[300px] glow-amber opacity-50" />

      <header className="flex flex-col gap-3">
        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
          Series
        </span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => {
            if (name !== series.name) update({ id: seriesId, name });
          }}
          placeholder="Series name"
          className="min-w-0 font-display bg-transparent text-3xl font-semibold leading-tight tracking-tight focus:outline-none sm:text-5xl"
        />
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          onBlur={() => {
            if (description !== (series.description ?? "")) {
              update({ id: seriesId, description });
            }
          }}
          rows={3}
          placeholder="Description (optional)"
          className="resize-none bg-transparent text-base leading-relaxed text-zinc-700 focus:outline-none dark:text-zinc-300"
        />

        {series.premise && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/60 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/40">
            <div className="flex min-w-0 flex-col">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Premise
              </span>
              <span className="line-clamp-2 text-xs text-zinc-700 dark:text-zinc-300">
                {series.premise}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                onClick={() => onRegenerate(false)}
                disabled={busy}
                className="rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-white disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-950"
              >
                {busy ? "Rewriting..." : "Regenerate title + description"}
              </button>
              <button
                onClick={() => onRegenerate(true)}
                disabled={busy}
                className="rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-white disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-950"
              >
                Regenerate cast too
              </button>
            </div>
          </div>
        )}
        {regenError && (
          <p className="text-xs text-red-600 dark:text-red-400">{regenError}</p>
        )}

        {(locations.length ||
          recurringObjects.length ||
          themes.length ||
          series.ageRange ||
          series.artStyle) && (
          <div className="mt-1 flex flex-wrap gap-1.5 text-[11px]">
            {series.ageRange && <Pill>Age {series.ageRange}</Pill>}
            {series.artStyle && <Pill>{series.artStyle}</Pill>}
            {locations.map((l) => (
              <Pill key={`loc-${l}`} tone="amber">
                ◈ {l}
              </Pill>
            ))}
            {recurringObjects.map((o) => (
              <Pill key={`obj-${o}`} tone="rose">
                ◇ {o}
              </Pill>
            ))}
            {themes.map((t) => (
              <Pill key={`th-${t}`} tone="indigo">
                ✶ {t}
              </Pill>
            ))}
          </div>
        )}
      </header>

      <SeriesCharacters seriesId={seriesId} />

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold tracking-tight">
            Books in this series
          </h2>
          {refsBlocking ? (
            <span
              title={
                noCast
                  ? "Add at least one character first."
                  : `Generate references for: ${missingRefs.map((c) => c.name).join(", ")}`
              }
              className="cursor-not-allowed rounded-full bg-zinc-200 px-4 py-1.5 text-xs font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
            >
              Locked — set refs first
            </span>
          ) : (
            <Link
              href={`/dashboard/new?seriesId=${encodeURIComponent(seriesId)}`}
              className="rounded-full bg-zinc-900 px-4 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              + Add book to series
            </Link>
          )}
        </div>
        {refsBlocking && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-rose-50 p-4 dark:border-amber-900/40 dark:from-amber-950/30 dark:to-rose-950/30">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M12 8v4M12 16h.01" />
              </svg>
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                Generate every character&apos;s reference first
              </span>
              <span className="text-xs text-amber-900/80 dark:text-amber-200/80">
                {noCast
                  ? "Add at least one character to the cast above."
                  : `Still missing: ${missingRefs.map((c) => c.name).join(", ")}. The reference image is what every book in the series uses to keep identity locked - review it before adding a book.`}
              </span>
            </div>
          </div>
        )}
        {books === undefined ? (
          <div className="h-20 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />
        ) : safeBooks.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            No books yet. Make sure each character has a reference image, then
            add the first book.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {safeBooks.map((b) => (
              <Link
                key={b._id}
                href={`/dashboard/book/${b._id}`}
                className="flex flex-col gap-1 rounded-lg border border-zinc-200 p-3 transition hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
              >
                <span className="font-medium">{b.title || "Untitled"}</span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {b.status} · {b.pageCount} pages
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function Pill({
  children,
  tone = "zinc",
}: {
  children: React.ReactNode;
  tone?: "zinc" | "amber" | "rose" | "indigo";
}) {
  const cls =
    tone === "amber"
      ?
       "bg-amber-100/80 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
      : tone === "rose"
        ?
         "bg-rose-100/80 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
        : tone === "indigo"
          ?
           "bg-indigo-100/80 text-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300"
          : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${cls}`}
    >
      {children}
    </span>
  );
}
