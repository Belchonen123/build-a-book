"use client";

import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Doc } from "@/convex/_generated/dataModel";

export function SeriesList() {
  const series = useQuery(api.series.listMine) as Doc<"series">[] | undefined;

  if (series === undefined) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 2 }).map((_, i) => (
          <div
            key={i}
            className="h-32 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
          />
        ))}
      </div>
    );
  }

  if (series.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 px-6 py-8 text-center dark:border-zinc-700">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          No series yet. Group books with recurring characters into a series so
          identity carries across every title.
        </p>
        <Link
          href="/dashboard/series/new"
          className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-zinc-700 underline hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-50"
        >
          + Create your first series
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {series.map((s) => (
        <SeriesCard key={s._id} series={s} />
      ))}
    </div>
  );
}

function SeriesCard({ series }: { series: Doc<"series"> }) {
  const removeSeries = useMutation(api.series.remove);
  const characters = useQuery(api.series.listCharacters, {
    seriesId: series._id,
  }) as Doc<"seriesCharacters">[] | undefined;
  const books = useQuery(api.series.listBooks, { seriesId: series._id }) as
    | Doc<"books">[]
    | undefined;

  async function onDelete(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (
      !confirm(
        `Delete the "${series.name}" series Books in the series stay but become standalone. Reference images stay too. Cannot be undone.`,
      )
    ) {
      return;
    }
    try {
      await removeSeries({ id: series._id });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed");
    }
  }

  return (
    <div className="group relative">
      <Link
        href={`/dashboard/series/${series._id}`}
        className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-gradient-to-br from-white to-amber-50/30 p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-zinc-400 hover:shadow-lg dark:border-zinc-800 dark:from-zinc-950 dark:to-amber-950/20 dark:hover:border-zinc-600"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500 dark:text-zinc-400">
              Series
            </span>
            <h3 className="font-display text-xl font-semibold leading-tight tracking-tight">
              {series.name}
            </h3>
          </div>
          <CharacterStack characters={characters ?? []} />
        </div>
        {series.description && (
          <p className="line-clamp-2 text-xs text-zinc-600 dark:text-zinc-400">
            {series.description}
          </p>
        )}
        <div className="mt-auto flex items-center gap-3 pt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
          <span>
            {characters?.length ?? "-"}{" "}
            {(characters?.length ?? 0) === 1 ? "character" : "characters"}
          </span>
          <span>-</span>
          <span>
            {books?.length ?? "-"} {(books?.length ?? 0) === 1 ? "book" : "books"}
          </span>
          {series.artStyle && (
            <>
              <span>-</span>
              <span>{series.artStyle}</span>
            </>
          )}
        </div>
      </Link>
      <button
        onClick={onDelete}
        title="Delete series"
        className="absolute top-3 right-3 z-10 rounded-full border border-zinc-200 bg-white/90 p-1.5 text-zinc-500 opacity-0 shadow-sm backdrop-blur transition hover:border-red-300 hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 dark:border-zinc-700 dark:bg-zinc-950/90 dark:hover:border-red-900 dark:hover:bg-red-950/40"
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
    </div>
  );
}

function CharacterStack({
  characters,
}: {
  characters: Doc<"seriesCharacters">[];
}) {
  const top = characters.slice(0, 3);
  if (top.length === 0) {
    return (
      <div className="flex h-10 w-10 items-center justify-center rounded-full border border-dashed border-zinc-300 text-[10px] text-zinc-400 dark:border-zinc-700">
        +
      </div>
    );
  }
  return (
    <div className="flex -space-x-2">
      {top.map((c) => (
        <CharacterAvatar key={c._id} character={c} />
      ))}
      {characters.length > 3 && (
        <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-zinc-100 text-[10px] font-medium text-zinc-700 ring-1 ring-zinc-200 dark:border-zinc-950 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700">
          +{characters.length - 3}
        </div>
      )}
    </div>
  );
}

function CharacterAvatar({ character }: { character: Doc<"seriesCharacters"> }) {
  const url = useQuery(
    api.files.getUrl,
    character.referenceImageStorageId
      ? { storageId: character.referenceImageStorageId }
      : "skip",
  );
  const initial = character.name?.[0].toUpperCase() ?? "";
  return (
    <div
      className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-gradient-to-br from-amber-200 to-rose-200 text-xs font-semibold text-zinc-800 ring-1 ring-zinc-200 dark:border-zinc-950 dark:ring-zinc-700"
      title={character.name}
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={character.name} className="h-full w-full object-cover" />
      ) : (
        <span>{initial}</span>
      )}
    </div>
  );
}
