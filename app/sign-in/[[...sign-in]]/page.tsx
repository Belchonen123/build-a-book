import { SignIn } from "@clerk/nextjs";
import Link from "next/link";

export default function Page() {
  return (
    <main className="relative flex flex-1 flex-col">
      <div className="pointer-events-none absolute inset-0 -z-10 marketing-grid opacity-50" />
      <div className="pointer-events-none absolute inset-0 -z-10 glow-amber" />
      <div className="pointer-events-none absolute inset-0 -z-10 glow-rose" />

      <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-12 px-4 py-12 lg:grid-cols-2 lg:py-20">
        <div className="hidden flex-col gap-6 lg:flex">
          <span className="self-start rounded-full border border-zinc-200 bg-white/70 px-3 py-1 text-xs font-medium text-zinc-700 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/70 dark:text-zinc-300">
            ✦ Welcome back
          </span>
          <h1 className="font-display text-balance text-5xl font-semibold leading-[1.05] tracking-tight">
            Pick up where you left off.
          </h1>
          <p className="max-w-md text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
            Your books, your series, and every reference image are waiting in
            your studio.
          </p>
          <ul className="flex flex-col gap-3 text-sm text-zinc-700 dark:text-zinc-300">
            {[
              "Identity-locked characters across every page",
              "Series mode with reusable cast",
              "Print-ready KDP PDFs in one click",
            ].map((line) => (
              <li key={line} className="flex items-start gap-2">
                <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-rose-500 text-[10px] text-white">
                  ✓
                </span>
                {line}
              </li>
            ))}
          </ul>
          <p className="pt-4 text-xs text-zinc-500 dark:text-zinc-400">
            New here{" "}
            <Link
              href="/sign-up"
              className="text-zinc-700 underline hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-50"
            >
              Create an account →
            </Link>
          </p>
        </div>

        <div className="flex justify-center lg:justify-end">
          <SignIn />
        </div>
      </div>
    </main>
  );
}
