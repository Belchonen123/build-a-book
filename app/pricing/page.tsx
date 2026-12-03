import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Pricing — Kids Book Generator",
  description:
    "Generate as many books as you want for free. Pay $14.99 only when you're ready to download print-ready PDFs.",
};

const INCLUDED = [
  "Story written for your chosen age range, calibrated to that reading level",
  "Editable title, author, dedication, and back-cover blurb",
  "Page-by-page illustrations with character consistency",
  "Generated cover (front, spine, back) with KDP-spec layout",
  "Interior PDF with KDP bleed, safe area, and locked page count",
  "Cover PDF with the white-paper spine formula",
  "Series mode — recurring cast across every book",
  "Unlimited regenerations of any page",
  "You own all rights — sell, gift, or republish freely",
];

const NOT_INCLUDED = [
  "Subscription fees",
  "Per-character or per-page upcharges",
  "Watermarks on your downloads",
  "Mandatory branding on the book",
];

export default function PricingPage() {
  return (
    <main className="flex flex-1 flex-col">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-zinc-200 dark:border-zinc-800">
        <div className="pointer-events-none absolute inset-0 marketing-grid opacity-50" />
        <div className="pointer-events-none absolute inset-0 glow-amber" />
        <div className="relative mx-auto flex w-full max-w-3xl flex-col items-center gap-5 px-4 py-20 text-center sm:py-24">
          <span className="rounded-full border border-zinc-200 bg-white/80 px-3 py-1 text-xs font-medium text-zinc-700 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80 dark:text-zinc-300">
            ✦ One price. One book.
          </span>
          <h1 className="font-display text-5xl font-semibold leading-tight tracking-tight text-balance sm:text-6xl">
            Free to draft.{" "}
            <span className="bg-gradient-to-br from-amber-500 via-rose-500 to-indigo-500 bg-clip-text text-transparent italic">
              $14.99
            </span>{" "}
            to publish.
          </h1>
          <p className="max-w-xl text-base text-zinc-600 sm:text-lg dark:text-zinc-400">
            Generate, edit, regenerate, and preview unlimited books. Pay only
            when you&apos;re ready to download print-ready PDFs.
          </p>
        </div>
      </section>

      {/* Pricing card */}
      <section className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-16">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
          {/* Main card */}
          <div className="relative overflow-hidden rounded-3xl border border-zinc-200 bg-white p-8 shadow-2xl shadow-zinc-900/5 dark:border-zinc-800 dark:bg-zinc-950 sm:p-10">
            <div className="pointer-events-none absolute -top-32 -right-32 h-64 w-64 rounded-full bg-gradient-to-br from-amber-300/30 to-rose-400/30 blur-3xl" />
            <div className="relative flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
                  Per book — one-time
                </span>
                <div className="flex items-baseline gap-3">
                  <span className="font-display text-6xl font-semibold tracking-tight">
                    $14.99
                  </span>
                  <span className="text-sm text-zinc-500 dark:text-zinc-400">
                    USD, paid on download
                  </span>
                </div>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  Unlocks both PDFs for one book. No subscription, no
                  cliffhangers.
                </p>
              </div>

              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {INCLUDED.map((line) => (
                  <li key={line} className="flex items-start gap-2 text-sm">
                    <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-rose-500 text-[10px] text-white">
                      ✓
                    </span>
                    <span className="text-zinc-700 dark:text-zinc-300">
                      {line}
                    </span>
                  </li>
                ))}
              </ul>

              <Link
                href="/dashboard"
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-zinc-900 px-6 py-3 text-sm font-medium text-white shadow-lg shadow-zinc-900/20 transition hover:bg-zinc-800 hover:shadow-xl dark:bg-zinc-50 dark:text-zinc-900 dark:shadow-zinc-50/20"
              >
                Start a book
                <span className="transition group-hover:translate-x-0.5">→</span>
              </Link>

              <p className="rounded-md bg-zinc-50 px-3 py-2 text-xs text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
                Payment is currently disabled while we finalize checkout. During
                this period, downloads are unlocked at no charge.
              </p>
            </div>
          </div>

          {/* Side card */}
          <div className="flex flex-col gap-6">
            <div className="rounded-3xl border border-zinc-200 p-6 dark:border-zinc-800">
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
                Things you won&apos;t pay for
              </span>
              <ul className="mt-4 flex flex-col gap-2">
                {NOT_INCLUDED.map((line) => (
                  <li key={line} className="flex items-start gap-2 text-sm">
                    <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-[10px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400">
                      ✗
                    </span>
                    <span className="text-zinc-700 dark:text-zinc-300">{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-3xl border border-zinc-200 bg-gradient-to-br from-amber-50 to-rose-50 p-6 dark:border-zinc-800 dark:from-amber-950/30 dark:to-rose-950/30">
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-700 dark:text-zinc-300">
                Volume discount
              </span>
              <p className="font-display mt-3 text-2xl font-semibold leading-tight tracking-tight">
                Building a series
              </p>
              <p className="mt-2 text-sm text-zinc-700 dark:text-zinc-300">
                Get in touch — we offer per-series pricing for authors planning
                three or more titles with a recurring cast.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Cost transparency */}
      <section className="border-y border-zinc-200 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-950/40">
        <div className="mx-auto w-full max-w-3xl px-4 py-16">
          <div className="flex flex-col items-center gap-3 text-center">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
              Where the money goes
            </span>
            <h2 className="font-display text-balance text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
              Honest pricing, fully itemized.
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              We&apos;d rather show you the math than pretend it&apos;s magic.
            </p>
          </div>
          <ul className="mt-10 flex flex-col gap-px overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-200 dark:border-zinc-800 dark:bg-zinc-800">
            {[
              { label: "Story (Anthropic Sonnet)", cost: "≈ $0.05" },
              { label: "Character refs (Nano Banana Pro × 2K)", cost: "≈ $0.36" },
              { label: "24 page images (Nano Banana Pro × 2K)", cost: "≈ $2.88" },
              { label: "Cover image (Nano Banana Pro)", cost: "≈ $0.12" },
              { label: "PDFs, hosting, and the actual product", cost: "Everything else" },
            ].map((row) => (
              <li
                key={row.label}
                className="flex items-center justify-between bg-white px-5 py-4 text-sm dark:bg-zinc-950"
              >
                <span className="text-zinc-700 dark:text-zinc-300">{row.label}</span>
                <span className="font-medium tabular-nums">{row.cost}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
            Generation cost ≈ $14.99 per book. The rest is the time we spent so
            you don&apos;t have to.
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto w-full max-w-3xl px-4 py-20">
        <h2 className="font-display text-3xl font-semibold tracking-tight">
          Pricing FAQ
        </h2>
        <dl className="mt-8 flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800">
          {[
            {
              q: "Do I keep the rights to the book",
              a: "Yes — story, illustrations, and cover are yours. Publish on Amazon KDP, give as gifts, or sell elsewhere.",
            },
            {
              q: "Can I edit after generation",
              a: "Title, author, dedication, blurb, page text, image prompt — all editable inline with auto-save. Regenerate any single page without touching the rest.",
            },
            {
              q: "Will Amazon KDP accept the PDFs",
              a: "Yes. We follow KDP's submission spec exactly: 0.125\" bleed, 0.375\" safe area, locked page count, white-paper spine formula. No upload-rejection loops.",
            },
            {
              q: "What payment methods will you accept",
              a: "All major cards via Stripe Checkout. We never see or store your card number.",
            },
            {
              q: "Can I get a refund",
              a: "If a download fails or the PDF is unusable, yes — just reach out. We don't refund finished, downloaded books.",
            },
          ].map((item) => (
            <div key={item.q} className="py-5">
              <dt className="font-medium">{item.q}</dt>
              <dd className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                {item.a}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Footer CTA */}
      <section className="border-t border-zinc-200 bg-gradient-to-br from-amber-50 via-rose-50 to-indigo-50 dark:border-zinc-800 dark:from-amber-950/20 dark:via-rose-950/20 dark:to-indigo-950/20">
        <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 px-4 py-20 text-center">
          <h2 className="font-display text-balance text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Your first book is free to draft.
          </h2>
          <p className="text-sm text-zinc-700 dark:text-zinc-300">
            See the whole thing before you ever pay anything.
          </p>
          <Link
            href="/dashboard"
            className="rounded-full bg-zinc-900 px-6 py-3 text-sm font-medium text-white shadow-lg hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Start writing
          </Link>
        </div>
      </section>
    </main>
  );
}
