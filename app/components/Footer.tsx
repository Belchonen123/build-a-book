import Link from "next/link";
import { ExternalLink } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-zinc-200 bg-zinc-50/50 dark:border-zinc-800 dark:bg-zinc-950/50">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-xs sm:flex-row sm:items-center">
        <div className="flex items-center gap-2 text-zinc-500 dark:text-zinc-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          <span>All systems operational</span>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-zinc-500 dark:text-zinc-400">
          <Link href="/" className="hover:text-zinc-900 dark:hover:text-zinc-50">
            Home
          </Link>
          <Link href="/pricing" className="hover:text-zinc-900 dark:hover:text-zinc-50">
            Pricing
          </Link>
          <Link href="/dashboard" className="hover:text-zinc-900 dark:hover:text-zinc-50">
            Dashboard
          </Link>
          <a
            href="https://kdp.amazon.com/en_US/title-setup/paperback/new"
            target="_blank"
            rel="noreferrer"
            className="hover:text-zinc-900 dark:hover:text-zinc-50"
          >
            <span className="inline-flex items-center gap-1">
              KDP <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </span>
          </a>
        </div>
        <span className="text-zinc-400 dark:text-zinc-500">
          © {new Date().getFullYear()} Kids Book Generator
        </span>
      </div>
    </footer>
  );
}
