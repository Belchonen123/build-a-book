"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Doc } from "@/convex/_generated/dataModel";

export function StatsBar() {
  const books = useQuery(api.books.listMine) as Doc<"books">[] | undefined;
  const series = useQuery(api.series.listMine) as Doc<"series">[] | undefined;

  const bookList = books ?? [];
  const total = bookList.length;
  const complete = bookList.filter((b) => b.status === "complete").length;
  const drafts = total - complete;
  const seriesCount = series?.length ?? 0;

  const stats = [
    { label: "Books", value: total, hint: "in your library", href: "/dashboard#library" },
    {
      label: "Complete",
      value: complete,
      hint: "ready for KDP",
      href: "/dashboard?status=complete#library",
    },
    {
      label: "Drafts",
      value: drafts,
      hint: "in progress",
      href: "/dashboard?status=drafts#library",
    },
    {
      label: "Series",
      value: seriesCount,
      hint: "with recurring casts",
      href: "/dashboard#series",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-200 sm:grid-cols-4 dark:border-zinc-800 dark:bg-zinc-800">
      {stats.map((s) => (
        <Link
          key={s.label}
          href={s.href}
          className="group flex min-w-0 flex-col gap-0.5 bg-white p-3 transition hover:bg-amber-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 dark:bg-zinc-950 dark:hover:bg-zinc-900 sm:p-4"
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {s.label}
          </span>
          <span className="font-display text-2xl font-semibold tracking-tight transition group-hover:translate-x-0.5 sm:text-3xl">
            {books === undefined ? "-" : s.value}
          </span>
          <span className="break-words text-[11px] leading-tight text-zinc-500 dark:text-zinc-400">
            {s.hint}
          </span>
        </Link>
      ))}
    </div>
  );
}
