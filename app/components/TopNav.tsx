"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Show, SignInButton, UserButton } from "@clerk/nextjs";

function Logo() {
  return (
    <Link
      href="/"
      className="group flex min-w-0 items-center gap-2"
      aria-label="Kids Book Generator"
    >
      <span className="relative flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 via-rose-500 to-indigo-500 text-white shadow-sm transition group-hover:shadow-md">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d="M12 2l1.8 5.4L19 9l-5.2 1.6L12 16l-1.8-5.4L5 9l5.2-1.6L12 2z" />
        </svg>
      </span>
      <span className="max-w-[150px] truncate font-display text-sm font-semibold tracking-tight min-[380px]:max-w-none sm:text-base">
        Kids Book Generator
      </span>
    </Link>
  );
}

export function TopNav() {
  const pathname = usePathname() ?? "";
  const isMarketing = pathname === "/" || pathname.startsWith("/pricing");

  return (
    <header
      className={`sticky top-0 z-40 w-full border-b transition-all ${
        isMarketing
          ? "border-zinc-200/70 bg-white/70 backdrop-blur-xl dark:border-zinc-800/70 dark:bg-zinc-950/70"
          : "border-zinc-200 bg-white/90 backdrop-blur-xl dark:border-zinc-800 dark:bg-zinc-950/90"
      }`}
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-3 sm:px-4">
        <Logo />
        <nav className="shrink-0 flex items-center gap-1 sm:gap-2">
          <Link
            href="/pricing"
            className={`hidden rounded-full px-3 py-1.5 text-sm font-medium transition sm:inline-flex ${
              pathname.startsWith("/pricing")
                ? "bg-zinc-900 text-white dark:bg-zinc-50 dark:text-zinc-900"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-900 dark:hover:text-zinc-50"
            }`}
          >
            Pricing
          </Link>
          <Show when="signed-in">
            <Link
              href="/dashboard"
              className={`rounded-full px-2.5 py-1.5 text-xs font-medium transition sm:px-3 sm:text-sm ${
                pathname.startsWith("/dashboard")
                  ? "bg-zinc-900 text-white dark:bg-zinc-50 dark:text-zinc-900"
                  : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-900 dark:hover:text-zinc-50"
              }`}
            >
              Dashboard
            </Link>
            <div className="ml-1 flex items-center pl-1">
              <UserButton
                appearance={{
                  elements: {
                    avatarBox: "h-8 w-8 ring-1 ring-zinc-200 dark:ring-zinc-800",
                  },
                }}
              />
            </div>
          </Show>
          <Show when="signed-out">
            <SignInButton mode="modal">
              <button className="rounded-full border border-zinc-300 bg-white/70 px-4 py-1.5 text-sm font-medium backdrop-blur transition hover:bg-white dark:border-zinc-700 dark:bg-zinc-950/70 dark:hover:bg-zinc-950">
                Sign in
              </button>
            </SignInButton>
            <Link
              href="/dashboard"
              className="hidden rounded-full bg-zinc-900 px-4 py-1.5 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 sm:inline-flex dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Get started
            </Link>
          </Show>
        </nav>
      </div>
    </header>
  );
}
