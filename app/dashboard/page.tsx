import Link from "next/link";
import { currentUser } from "@clerk/nextjs/server";
import { BooksList } from "./BooksList";
import { OnboardingHero } from "./OnboardingHero";
import { SeriesList } from "./SeriesList";
import { StatsBar } from "./StatsBar";

export default async function DashboardPage() {
  const user = await currentUser();
  const firstName = user?.firstName ?? "friend";

  return (
    <main className="relative flex flex-1 flex-col">
      {/* Ambient backdrop */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[400px] glow-amber opacity-60" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[400px] marketing-grid opacity-40" />

      <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-6 sm:gap-12 sm:p-10">
        {/* Header */}
        <header className="flex flex-col gap-4 pt-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
              Studio
            </span>
            <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-5xl">
              Hello, {firstName}.
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Your books, your series, your shelf.
            </p>
          </div>
          <Link
            href="/dashboard/new"
            className="group inline-flex w-full items-center justify-center gap-2 rounded-full bg-zinc-900 px-5 py-3 text-sm font-medium text-white shadow-lg shadow-zinc-900/10 transition hover:bg-zinc-800 hover:shadow-xl dark:bg-zinc-50 dark:text-zinc-900 dark:shadow-zinc-50/10 sm:w-auto sm:py-2.5"
          >
            <span>+ Create New Book</span>
            <span className="transition group-hover:translate-x-0.5">→</span>
          </Link>
        </header>

        {/* Onboarding hero (only shown when user is brand new) */}
        <OnboardingHero firstName={firstName} />

        {/* Stats */}
        <StatsBar />

        {/* Series */}
        <section id="series" className="scroll-mt-24 flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
                Series
              </span>
              <h2 className="font-display text-2xl font-semibold tracking-tight">
                Recurring casts
              </h2>
            </div>
            <Link
              href="/dashboard/series/new"
              className="inline-flex w-full items-center justify-center rounded-full border border-zinc-300 bg-white/70 px-4 py-2 text-xs font-medium backdrop-blur transition hover:bg-white dark:border-zinc-700 dark:bg-zinc-950/70 dark:hover:bg-zinc-950 sm:w-auto sm:py-1.5"
            >
              + New series
            </Link>
          </div>
          <SeriesList />
        </section>

        {/* Books */}
        <section id="library" className="scroll-mt-24 flex flex-col gap-4">
          <div className="flex items-end justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
                Library
              </span>
              <h2 className="font-display text-2xl font-semibold tracking-tight">
                Your books
              </h2>
            </div>
          </div>
          <BooksList />
        </section>
      </div>
    </main>
  );
}
