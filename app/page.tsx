import { Fragment } from "react";
import Link from "next/link";
import {
  Sparkles,
  Pencil,
  BookOpen,
  Library,
  PencilLine,
  RotateCcw,
} from "lucide-react";
import { BookMockup } from "./components/BookMockup";

const FEATURE_ICONS = {
  identity: Sparkles,
  reading: Pencil,
  pdf: BookOpen,
  series: Library,
  edit: PencilLine,
  regen: RotateCcw,
} as const;

const STEPS = [
  {
    n: "01",
    title: "Tell us your idea",
    body: "A sentence or two: character, setting, age range, art style. Think 'a brave hedgehog who's afraid of the dark.' We do the rest.",
  },
  {
    n: "02",
    title: "Watch it write itself",
    body: "Story, characters, page-by-page text and image prompts — all generated live in your dashboard. Edit anything inline.",
  },
  {
    n: "03",
    title: "Generate the art",
    body: "Nano Banana Pro illustrates every page with reference-image character consistency. Regenerate any spread until it's perfect.",
  },
  {
    n: "04",
    title: "Download KDP-ready PDFs",
    body: "Interior + cover with correct trim, bleed, and spine width. Upload to Amazon KDP and you're a published author by the weekend.",
  },
];

const FEATURES = [
  {
    icon: FEATURE_ICONS.identity,
    title: "Identity-locked characters",
    body: "Reference images keep the same kid in the same outfit on every spread. No more 'who is that' between page 7 and page 14.",
  },
  {
    icon: FEATURE_ICONS.reading,
    title: "Real reading-level calibration",
    body: "Picture-book voice for ages 3–5; literary middle-grade prose for 9–12. Not the same text in bigger words.",
  },
  {
    icon: FEATURE_ICONS.pdf,
    title: "KDP-spec PDFs, no rejections",
    body: "0.125\" bleed, 0.375\" safe area, locked page count, white-paper spine formula. Built to upload first try.",
  },
  {
    icon: FEATURE_ICONS.series,
    title: "Series mode",
    body: "Define a recurring cast once. Every book in the series reuses the exact same reference images — pixel-identical characters across titles.",
  },
  {
    icon: FEATURE_ICONS.edit,
    title: "Editable everything",
    body: "Title, author, dedication, blurb, page text, image prompt. Auto-save on every blur. You're always in control.",
  },
  {
    icon: FEATURE_ICONS.regen,
    title: "Regenerate anything",
    body: "One bad page Re-roll it without touching the rest. Bad cover Try the other model. Drift Re-roll the prompts.",
  },
];

const COMPARE = [
  {
    label: "Time to finished book",
    diy: "2–6 months",
    illustrator: "3–6 months",
    us: "An afternoon",
  },
  {
    label: "Cost",
    diy: "Free, but your nights",
    illustrator: "$2,000–$10,000",
    us: "$14.99",
  },
  {
    label: "Character consistency",
    diy: "Hand-drawn or cope",
    illustrator: "Yes, you pay for it",
    us: "Identity-locked",
  },
  {
    label: "KDP-spec PDFs",
    diy: "Trial and error",
    illustrator: "Usually",
    us: "Built in",
  },
  {
    label: "Make a sequel",
    diy: "Start over",
    illustrator: "Pay again",
    us: "1 click",
  },
];

const FAQ = [
  {
    q: "Do I keep the rights to the book",
    a: "Yes. The story, the illustrations, the cover — all yours. Publish on KDP, give as gifts, sell however you like.",
  },
  {
    q: "Will Amazon KDP accept the PDFs",
    a: "Yes. We follow the KDP submission spec exactly: 0.125\" bleed on every side, 0.375\" safe area, locked page count, correct spine formula for white-paper interiors. No upload-rejection loops.",
  },
  {
    q: "How are characters consistent across pages",
    a: "On the first generation each character gets a reference image (Nano Banana Pro at 2K). Every subsequent page is generated with that reference fed back in, plus a verbatim visual description. The same trick scales to whole series — once a character has a reference, every book in the series reuses it.",
  },
  {
    q: "Can I edit the story after it's generated",
    a: "Anything. Every field is inline-editable with auto-save: title, author, dedication, page text, image prompts. Regenerate single pages or the whole batch.",
  },
  {
    q: "What if I don't like the cover",
    a: "Toggle between Nano Banana Pro (best for character consistency) and GPT-image-1 (best for crisp title typography). Regenerate as many times as you need. Pay once on download.",
  },
  {
    q: "Is there a subscription",
    a: "No. One book, one price. Generate as many drafts as you want for free — pay only when you download print-ready PDFs.",
  },
];

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col">
      {/* ───────── Hero ───────── */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 marketing-grid opacity-60" />
        <div className="pointer-events-none absolute inset-0 glow-amber" />
        <div className="pointer-events-none absolute inset-0 glow-rose" />
        <div className="pointer-events-none absolute inset-0 glow-indigo" />

        <div className="relative mx-auto flex w-full max-w-6xl flex-col items-center gap-7 px-4 pt-14 pb-16 text-center sm:gap-8 sm:pt-28 sm:pb-28">
          <span className="rounded-full border border-zinc-200 bg-white/70 px-3 py-1 text-xs font-medium text-zinc-700 shadow-sm backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/70 dark:text-zinc-300">
            <Sparkles className="mr-1 inline h-3 w-3" aria-hidden="true" /> Now with multi-image character consistency
          </span>
          <h1 className="font-display max-w-4xl text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl md:text-7xl">
            From a one-line idea to a{" "}
            <span className="bg-gradient-to-br from-amber-500 via-rose-500 to-indigo-500 bg-clip-text text-transparent italic">
              children&apos;s book
            </span>{" "}
            on Amazon, in an afternoon.
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-zinc-600 sm:text-lg dark:text-zinc-400">
            Story, illustrations, cover, and print-ready PDFs — all from a
            single prompt. Designed to upload to Amazon KDP without a single
            rejection. Your characters stay consistent. Your sequels are one
            click away.
          </p>

          <div className="grid w-full max-w-sm grid-cols-1 gap-3 sm:flex sm:max-w-none sm:flex-wrap sm:items-center sm:justify-center">
            <Link
              href="/dashboard"
              className="group inline-flex items-center justify-center gap-2 rounded-full bg-zinc-900 px-6 py-3 text-sm font-medium text-white shadow-lg shadow-zinc-900/20 transition hover:bg-zinc-800 hover:shadow-xl dark:bg-zinc-50 dark:text-zinc-900 dark:shadow-zinc-50/20"
            >
              Start writing your first book
              <span className="transition group-hover:translate-x-0.5">→</span>
            </Link>
            <Link
              href="/pricing"
              className="inline-flex items-center justify-center rounded-full border border-zinc-300 bg-white/60 px-6 py-3 text-sm font-medium backdrop-blur hover:bg-white dark:border-zinc-700 dark:bg-zinc-950/60 dark:hover:bg-zinc-950"
            >
              See pricing
            </Link>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-4 text-xs text-zinc-500 dark:text-zinc-400">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              No subscription
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Free until you download
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              KDP-spec output
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              You own the rights
            </span>
          </div>

          {/* Floating book mockups — real Nano Banana Pro covers */}
          <div className="relative mt-6 flex w-full max-w-3xl flex-wrap items-end justify-center gap-3 sm:mt-10 sm:gap-6">
            <div className="animate-float-slower">
              <BookMockup
                title="The Brave Hedgehog"
                author="By Avery Chen"
                tone="amber"
                rotate={-8}
                imageSrc="/demo-covers/hedgehog.png"
              />
            </div>
            <div className="-mb-6 animate-float-slow">
              <BookMockup
                title="Mira and the Moon"
                author="By Jonas Pierce"
                tone="indigo"
                imageSrc="/demo-covers/moon.png"
              />
            </div>
            <div className="animate-float-slower">
              <BookMockup
                title="Rex Builds a Garden"
                author="By Lina Park"
                tone="emerald"
                rotate={8}
                imageSrc="/demo-covers/garden.png"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ───────── Stats / Trust strip ───────── */}
      <section className="border-y border-zinc-200 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-950/40">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-px bg-zinc-200 sm:grid-cols-3 dark:bg-zinc-800">
          {[
            { stat: "≈ 1 hr", label: "Idea → KDP-ready PDFs" },
            { stat: "$14.99", label: "Cost to generate a book" },
            { stat: "0.125\"", label: "KDP bleed, on every side" },
          ].map((s) => (
            <div
              key={s.label}
              className="flex flex-col items-center justify-center gap-1 bg-white px-4 py-8 text-center dark:bg-zinc-950"
            >
              <span className="font-display text-3xl font-semibold sm:text-4xl">
                {s.stat}
              </span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                {s.label}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* ───────── How it works ───────── */}
      <section className="relative mx-auto w-full max-w-6xl px-4 py-24">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
            How it works
          </span>
          <h2 className="font-display max-w-2xl text-balance text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            From idea to upload, in four moves.
          </h2>
          <p className="max-w-xl text-sm text-zinc-600 dark:text-zinc-400">
            Every step is editable. Nothing is locked in. Hit regenerate as
            often as you like.
          </p>
        </div>

        <ol className="mt-14 grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2">
          {STEPS.map((s, i) => (
            <li
              key={s.n}
              className="relative flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
            >
              <div className="absolute -top-4 left-6 flex h-8 w-12 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 via-rose-400 to-indigo-500 px-3 text-xs font-semibold text-white shadow-lg">
                {s.n}
              </div>
              <h3 className="font-display pt-2 text-2xl font-semibold tracking-tight">
                {s.title}
              </h3>
              <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                {s.body}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* ───────── Features grid ───────── */}
      <section className="border-t border-zinc-200 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-950/40">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:py-24">
          <div className="flex flex-col items-center gap-3 text-center">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
              Built to actually publish
            </span>
            <h2 className="font-display max-w-2xl text-balance text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
              Not a toy demo. A pipeline.
            </h2>
            <p className="max-w-xl text-sm text-zinc-600 dark:text-zinc-400">
              Every output is shaped by KDP&apos;s submission rules and the
              quirks of real publishing.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-6 transition hover:-translate-y-0.5 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-950"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 text-base font-semibold text-white dark:bg-zinc-50 dark:text-zinc-900">
                  <f.icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <h3 className="font-semibold tracking-tight">{f.title}</h3>
                <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {f.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ───────── Sample showcase ───────── */}
      <section className="mx-auto w-full max-w-6xl px-4 py-24">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
              Series mode
            </span>
            <h2 className="font-display text-balance text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
              Build a whole library around one cast.
            </h2>
            <p className="text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
              Define your characters once — name, look, signature outfit. Every
              new book in the series reuses the same reference image, so the
              same kid shows up on the same kind of bike across ten different
              adventures. The book Amazon&apos;s algorithm wants to surface
              isn&apos;t the one-off — it&apos;s the series.
            </p>
            <ul className="mt-2 flex flex-col gap-2 text-sm">
              {[
                "Define cast once, reuse across every book",
                "Pixel-identical reference images every title",
                "Per-series art style locks visual continuity",
                "One-click 'add a sequel'",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-rose-500 text-[10px] text-white">
                    ✓
                  </span>
                  <span className="text-zinc-700 dark:text-zinc-300">{line}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/dashboard"
              className="mt-2 inline-flex items-center gap-1 text-sm font-medium underline underline-offset-4 hover:text-zinc-600 dark:hover:text-zinc-300"
            >
              Try series mode →
            </Link>
          </div>

          <div className="relative">
            <div className="pointer-events-none absolute inset-0 -z-10 glow-amber" />
            <div className="grid grid-cols-2 gap-4 sm:gap-6">
              <BookMockup
                title="Lily and the Lighthouse"
                author="Series — Book 1"
                tone="rose"
                rotate={-3}
                imageSrc="/series-demo/01-lighthouse.png"
              />
              <BookMockup
                title="Lily Sails the Sound"
                author="Series — Book 2"
                tone="sky"
                rotate={3}
                imageSrc="/series-demo/02-sound.png"
              />
              <BookMockup
                title="Lily and the Storm"
                author="Series — Book 3"
                tone="indigo"
                rotate={2}
                imageSrc="/series-demo/03-storm.png"
              />
              <BookMockup
                title="Lily Comes Home"
                author="Series — Book 4"
                tone="emerald"
                rotate={-2}
                imageSrc="/series-demo/04-home.png"
              />
            </div>
            <p className="mt-4 text-center text-[11px] text-zinc-500 dark:text-zinc-400">
              Real Nano Banana Pro renders. The same Lily appears on all four —
              that&apos;s series mode in action.
            </p>
          </div>
        </div>
      </section>

      {/* ───────── Comparison ───────── */}
      <section className="border-t border-zinc-200 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-950/40">
        <div className="mx-auto w-full max-w-6xl px-4 py-24">
          <div className="flex flex-col items-center gap-3 text-center">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
              Why this exists
            </span>
            <h2 className="font-display max-w-2xl text-balance text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
              The other paths to a finished book.
            </h2>
          </div>

          <div className="mt-10 overflow-x-auto rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950 sm:mt-12">
            <div className="grid min-w-[680px] grid-cols-4 gap-px bg-zinc-200 text-sm dark:bg-zinc-800">
              <div className="bg-white p-4 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
                &nbsp;
              </div>
              <div className="bg-white p-4 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
                DIY
              </div>
              <div className="bg-white p-4 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
                Hire an illustrator
              </div>
              <div className="bg-gradient-to-br from-amber-50 to-rose-50 p-4 text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:from-amber-950/40 dark:to-rose-950/40 dark:text-zinc-100">
                Kids Book Generator
              </div>
              {COMPARE.map((row) => (
                <Fragment key={row.label}>
                  <div className="bg-white p-4 font-medium dark:bg-zinc-950">
                    {row.label}
                  </div>
                  <div className="bg-white p-4 text-zinc-600 dark:bg-zinc-950 dark:text-zinc-400">
                    {row.diy}
                  </div>
                  <div className="bg-white p-4 text-zinc-600 dark:bg-zinc-950 dark:text-zinc-400">
                    {row.illustrator}
                  </div>
                  <div className="bg-gradient-to-br from-amber-50 to-rose-50 p-4 font-medium dark:from-amber-950/40 dark:to-rose-950/40">
                    {row.us}
                  </div>
                </Fragment>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ───────── Pull quote ───────── */}
      <section className="mx-auto w-full max-w-3xl px-4 py-24 text-center">
        <p className="font-display text-balance text-3xl font-medium leading-snug tracking-tight sm:text-4xl">
          &ldquo;The hardest part of making a kids&apos; book has always been
          finishing one. This finishes one.&rdquo;
        </p>
        <p className="mt-6 text-xs uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
          — the design brief, basically
        </p>
      </section>

      {/* ───────── Pricing teaser ───────── */}
      <section className="border-y border-zinc-200 bg-gradient-to-br from-amber-50 via-rose-50 to-indigo-50 dark:border-zinc-800 dark:from-amber-950/20 dark:via-rose-950/20 dark:to-indigo-950/20">
        <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-6 px-4 py-20 text-center">
          <span className="rounded-full border border-zinc-200 bg-white/80 px-3 py-1 text-xs font-medium text-zinc-700 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80 dark:text-zinc-300">
            One price. One book. No catch.
          </span>
          <h2 className="font-display text-balance text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Free to draft. <br className="sm:hidden" />
            <span className="bg-gradient-to-br from-amber-500 via-rose-500 to-indigo-500 bg-clip-text text-transparent">
              $14.99 to publish.
            </span>
          </h2>
          <p className="max-w-xl text-base text-zinc-700 dark:text-zinc-300">
            Generate, edit, regenerate, and preview as many books as you want
            for free. Pay only when you&apos;re ready to download print-ready
            PDFs.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/dashboard"
              className="rounded-full bg-zinc-900 px-6 py-3 text-sm font-medium text-white shadow-lg hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Start a book
            </Link>
            <Link
              href="/pricing"
              className="rounded-full border border-zinc-300 bg-white/60 px-6 py-3 text-sm font-medium backdrop-blur hover:bg-white dark:border-zinc-700 dark:bg-zinc-950/60 dark:hover:bg-zinc-950"
            >
              Pricing details
            </Link>
          </div>
        </div>
      </section>

      {/* ───────── FAQ ───────── */}
      <section className="mx-auto w-full max-w-3xl px-4 py-24">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
            FAQ
          </span>
          <h2 className="font-display text-balance text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Questions, answered.
          </h2>
        </div>
        <dl className="mt-12 flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800">
          {FAQ.map((item) => (
            <div key={item.q} className="py-6">
              <dt className="font-display text-xl font-semibold tracking-tight">
                {item.q}
              </dt>
              <dd className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                {item.a}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ───────── Final CTA ───────── */}
      <section className="relative overflow-hidden border-t border-zinc-200 dark:border-zinc-800">
        <div className="pointer-events-none absolute inset-0 marketing-grid opacity-40" />
        <div className="pointer-events-none absolute inset-0 glow-rose" />
        <div className="relative mx-auto flex w-full max-w-4xl flex-col items-center gap-6 px-4 py-24 text-center">
          <h2 className="font-display text-balance text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
            Your kid&apos;s book is one prompt away.
          </h2>
          <p className="max-w-xl text-base text-zinc-600 dark:text-zinc-400">
            Stop drafting forever. Stop waiting on illustrators. Stop fighting
            KDP&apos;s upload validator. Start.
          </p>
          <Link
            href="/dashboard"
            className="group inline-flex items-center gap-2 rounded-full bg-zinc-900 px-8 py-4 text-base font-medium text-white shadow-xl shadow-zinc-900/20 transition hover:bg-zinc-800 hover:shadow-2xl dark:bg-zinc-50 dark:text-zinc-900 dark:shadow-zinc-50/20"
          >
            Start writing
            <span className="transition group-hover:translate-x-0.5">→</span>
          </Link>
        </div>
      </section>

    </main>
  );
}
