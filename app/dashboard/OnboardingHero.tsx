"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";

export function OnboardingHero({ firstName }: { firstName: string }) {
  const books = useQuery(api.books.listMine);
  const series = useQuery(api.series.listMine);

  // Only show the hero when the user is brand new (no books AND no series).
  if (books === undefined || series === undefined) return null;
  if (books.length > 0 || series.length > 0) return null;

  return (
    <div className="relative overflow-hidden rounded-3xl border border-zinc-200 bg-white p-8 shadow-xl shadow-zinc-900/5 sm:p-10 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="pointer-events-none absolute inset-0 -z-10 glow-amber opacity-50" />
      <div className="pointer-events-none absolute inset-0 -z-10 glow-rose" />

      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:gap-12">
        <div className="flex flex-1 flex-col gap-4">
          <span className="self-start rounded-full border border-zinc-200 bg-white/70 px-3 py-1 text-xs font-medium text-zinc-700 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/70 dark:text-zinc-300">
            ✦ Welcome to your studio, {firstName}
          </span>
          <h2 className="font-display text-balance text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            Let&apos;s make your first book — about an hour, start to finish.
          </h2>
          <p className="text-sm text-zinc-600 sm:text-base dark:text-zinc-400">
            Pick a starting point. You can always switch later.
          </p>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
          <Link
            href="/dashboard/new"
            className="group flex flex-col gap-2 rounded-2xl border border-zinc-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-zinc-400 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-600"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 to-rose-500 text-base text-white">
              ✎
            </span>
            <span className="font-display text-lg font-semibold tracking-tight">
              Single book
            </span>
            <span className="text-xs text-zinc-600 dark:text-zinc-400">
              One stand-alone story. Fastest path. Recommended for your first time.
            </span>
            <span className="mt-2 text-xs font-medium text-zinc-700 transition group-hover:translate-x-0.5 dark:text-zinc-300">
              Start →
            </span>
          </Link>
          <Link
            href="/dashboard/series/new"
            className="group flex flex-col gap-2 rounded-2xl border border-zinc-200 bg-gradient-to-br from-amber-50 via-rose-50 to-indigo-50 p-5 transition hover:-translate-y-0.5 hover:border-zinc-400 hover:shadow-lg dark:border-zinc-800 dark:from-amber-950/20 dark:via-rose-950/20 dark:to-indigo-950/20 dark:hover:border-zinc-600"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-400 to-rose-500 text-base text-white">
              ✥
            </span>
            <span className="font-display text-lg font-semibold tracking-tight">
              Series
            </span>
            <span className="text-xs text-zinc-600 dark:text-zinc-400">
              Define a recurring cast once. Every book in the series uses the same
              characters with identical reference images.
            </span>
            <span className="mt-2 text-xs font-medium text-zinc-700 transition group-hover:translate-x-0.5 dark:text-zinc-300">
              Start a series →
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}
