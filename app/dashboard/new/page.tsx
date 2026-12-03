"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { useUser } from "@clerk/nextjs";
import { api } from "@/convex/_generated/api";
import { Doc, Id } from "@/convex/_generated/dataModel";
import { Hint } from "@/app/components/Hint";
import {
  VoiceMicButton,
  appendTranscript,
} from "@/app/components/VoiceMicButton";

const AGE_RANGES = ["3–5", "6–8", "9–12", "13-16"] as const;
const ART_STYLES = [
  "Watercolor",
  "Cartoon",
  "Storybook Classic",
  "Pencil Sketch",
  "Pixar-style 3D",
] as const;
const TRIM_SIZES = [
  { value: "8.5x8.5", label: "8.5 x 8.5", sub: "Square - classic picture book" },
] as const;
const PAGE_COUNTS = [
  { value: 20, label: "24 total pages", sub: "KDP-aligned text-left / image-right spreads" },
  { value: 28, label: "32 total pages", sub: "KDP-aligned text-left / image-right spreads" },
  { value: 36, label: "40 total pages", sub: "KDP-aligned text-left / image-right spreads" },
] as const;
const BOOK_STYLES = [
  { value: "auto", label: "Let AI decide", sub: "Picks based on your idea" },
  {
    value: "narrative",
    label: "Story",
    sub: "Classic storybook art, no labels in the picture",
  },
  {
    value: "infographic",
    label: "Explainer",
    sub: "Auto-labeled diagram pages where they fit",
  },
] as const;
type BookStyleChoice = (typeof BOOK_STYLES)[number]["value"];

function isAgeRange(value: unknown): value is (typeof AGE_RANGES)[number] {
  return typeof value === "string" && (AGE_RANGES as readonly string[]).includes(value);
}

function isArtStyle(value: unknown): value is (typeof ART_STYLES)[number] {
  return typeof value === "string" && (ART_STYLES as readonly string[]).includes(value);
}

function isBookStyle(value: unknown): value is BookStyleChoice {
  return typeof value === "string" && (BOOK_STYLES as readonly { value: string }[]).some((b) => b.value === value);
}

export default function NewBookPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-6 sm:p-10">
          <div className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
        </main>
      }
    >
      <NewBookForm />
    </Suspense>
  );
}

function NewBookForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialSeriesId = searchParams.get("seriesId") || "";
  const sourceBookId = searchParams.get("bookId") || "";
  const createBook = useMutation(api.books.create);
  const seriesList = useQuery(api.series.listMine) as
    | Doc<"series">[]
    | undefined;
  const sourceBook = useQuery(
    api.books.get,
    sourceBookId ? { id: sourceBookId as Id<"books"> } : "skip",
  ) as Doc<"books"> | null | undefined;
  const { user } = useUser();
  const hydratedSourceBookId = useRef<string | null>(null);

  const [prompt, setPrompt] = useState("");
  const [title, setTitle] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [seriesId, setSeriesId] = useState<string>(initialSeriesId);
  const [ageRange, setAgeRange] = useState<(typeof AGE_RANGES)[number]>("6–8");
  const [artStyle, setArtStyle] = useState<(typeof ART_STYLES)[number]>("Watercolor");
  const [trimSize, setTrimSize] = useState<string>("8.5x8.5");
  const [pageCount, setPageCount] = useState<number>(20);
  const [bookStyle, setBookStyle] = useState<BookStyleChoice>("auto");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (sourceBookId) return;
    setPrompt("");
    setTitle("");
    setSeriesId(initialSeriesId);
    setAgeRange("6–8");
    setArtStyle("Watercolor");
    setTrimSize("8.5x8.5");
    setPageCount(20);
    setBookStyle("auto");
  }, [initialSeriesId, sourceBookId]);

  useEffect(() => {
    if (!sourceBookId || !sourceBook || hydratedSourceBookId.current === sourceBookId) {
      return;
    }
    hydratedSourceBookId.current = sourceBookId;
    setPrompt(sourceBook.prompt ?? "");
    setTitle(sourceBook.title ?? "");
    setAuthorName(sourceBook.authorName ?? "");
    setSeriesId(sourceBook.seriesId ? String(sourceBook.seriesId) : initialSeriesId);
    if (isAgeRange(sourceBook.ageRange)) setAgeRange(sourceBook.ageRange);
    if (isArtStyle(sourceBook.artStyle)) setArtStyle(sourceBook.artStyle);
    setTrimSize(sourceBook.trimSize || "8.5x8.5");
    setPageCount(sourceBook.pageCount || 20);
    setBookStyle(isBookStyle(sourceBook.bookStyle) ? sourceBook.bookStyle : "auto");
  }, [initialSeriesId, sourceBook, sourceBookId]);

  // When the user picks a series, default art style to the series' default.
  useEffect(() => {
    if (!seriesId || !seriesList) return;
    const s = seriesList.find((x) => x._id === seriesId);
    if (!s) return;
    if (s.artStyle) setArtStyle(s.artStyle as (typeof ART_STYLES)[number]);
  }, [seriesId, seriesList]);

  useEffect(() => {
    if (authorName || !user) return;
    const fromClerk =
      user.fullName ?? [user.firstName, user.lastName].filter(Boolean).join(" ");
    if (fromClerk) setAuthorName(fromClerk);
  }, [user, authorName]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const id = await createBook({
        prompt,
        ageRange,
        artStyle,
        trimSize,
        pageCount,
        title: title.trim() || undefined,
        authorName: authorName.trim(),
        seriesId: seriesId ? (seriesId as Id<"series">) : undefined,
        bookStyle: bookStyle === "auto" ? undefined : bookStyle,
      });
      router.push(`/dashboard/book/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  }

  return (
    <main className="relative flex flex-1 flex-col">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px] glow-amber opacity-60" />
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px] marketing-grid opacity-40" />

      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8 sm:gap-8 sm:py-14">
        <header className="flex flex-col gap-3 text-center">
          <span className="self-center rounded-full border border-zinc-200 bg-white/70 px-3 py-1 text-xs font-medium text-zinc-700 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/70 dark:text-zinc-300">
            Step 1 - Come up with an idea
          </span>
          <h1 className="font-display text-balance text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Tell us your idea.
          </h1>
          <p className="text-sm text-zinc-600 sm:text-base dark:text-zinc-400">
            One sentence is enough. We&apos;ll auto-generate the story, characters,
            and page beats after this.
          </p>
        </header>

      <form onSubmit={onSubmit} className="flex flex-col gap-5 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xl shadow-zinc-900/5 dark:border-zinc-800 dark:bg-zinc-950 sm:gap-6 sm:rounded-3xl sm:p-8">
        {seriesList && seriesList.length > 0 && (
          <div className="flex flex-col gap-2">
            <label htmlFor="series" className="text-sm font-medium">
              Add to series <span className="text-zinc-400">(optional)</span>
            </label>
            <select
              id="series"
              value={seriesId}
              onChange={(e) => setSeriesId(e.target.value)}
              className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            >
              <option value="">Standalone book</option>
              {seriesList.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
            {seriesId && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Cast and reference images will carry over from the series. The
                story prompt should be a NEW adventure for them.
              </p>
            )}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <label htmlFor="prompt" className="flex items-center gap-1.5 text-sm font-medium">
            Book idea
            <Hint side="right">
              The seed for the whole story. One sentence is plenty. Examples: <em>&ldquo;A brave hedgehog who&apos;s afraid of the dark.&rdquo;</em> or <em>&ldquo;A girl named Mira who finds a moon hidden in her grandmother&apos;s attic.&rdquo;</em> Claude turns this into a title, characters, and every page of text.
            </Hint>
          </label>
          <div className="relative">
            <textarea
              id="prompt"
              required
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="A brave hedgehog who's afraid of the dark..."
              rows={5}
              className="w-full resize-none rounded-md border border-zinc-300 bg-white px-3 py-2 pr-16 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 sm:pr-24"
            />
            <VoiceMicButton
              position="bottom-right"
              onTranscript={(t) => setPrompt((v) => appendTranscript(v, t))}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label htmlFor="title" className="flex items-center gap-1.5 text-sm font-medium">
              Title <span className="text-zinc-400">(optional)</span>
              <Hint side="bottom">
                Leave blank and Claude will write a catchy title. Type one in and we&apos;ll keep it exactly. Editable later.
              </Hint>
            </label>
            <input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Leave blank - we'll write one for you"
              className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="author" className="flex items-center gap-1.5 text-sm font-medium">
              Author name
              <Hint side="bottom">
                Goes on the cover, the title page, and the copyright page. Pre-filled from your account but you can use a pen name.
              </Hint>
            </label>
            <input
              id="author"
              required
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Appears on the cover and copyright page"
              className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label htmlFor="age" className="flex items-center gap-1.5 text-sm font-medium">
              Age range
              <Hint side="bottom">
                Drives the prose voice. <strong>3-5</strong> is picture-book voice (1-2 short sentences/page). <strong>6-8</strong> is early reader. <strong>9-12</strong> is middle-grade - richer vocabulary, real dialogue, longer pages.
              </Hint>
            </label>
            <select
              id="age"
              value={ageRange}
              onChange={(e) => setAgeRange(e.target.value as (typeof AGE_RANGES)[number])}
              className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            >
              {AGE_RANGES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="art" className="flex items-center gap-1.5 text-sm font-medium">
              Art style
              <Hint side="left">
                The look of the illustrations. Watercolor and Storybook Classic feel traditional; Cartoon and Pixar-style 3D are punchier; Pencil Sketch is moody and intimate.
              </Hint>
            </label>
            <select
              id="art"
              value={artStyle}
              onChange={(e) => setArtStyle(e.target.value as (typeof ART_STYLES)[number])}
              className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            >
              {ART_STYLES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="flex items-center gap-1.5 text-sm font-medium">
            Trim size
            <Hint side="right">
              The physical size of the printed book. <strong>8.5x8.5 square</strong> is the classic picture-book shape.
            </Hint>
          </legend>
          <div className="grid grid-cols-1 gap-2">
            {TRIM_SIZES.map((t) => (
              <label
                key={t.value}
                className={`flex cursor-pointer flex-col gap-0.5 rounded-md border p-3 text-sm transition ${
                  trimSize === t.value
                    ? "border-zinc-900 bg-zinc-50 dark:border-zinc-50 dark:bg-zinc-900"
                    : "border-zinc-200 hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
                }`}
              >
                <input
                  type="radio"
                  name="trim"
                  value={t.value}
                  checked={trimSize === t.value}
                  onChange={() => setTrimSize(t.value)}
                  className="sr-only"
                />
                <span className="font-medium">{t.label}</span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">{t.sub}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="flex items-center gap-1.5 text-sm font-medium">
            Page count
            <Hint side="right">
              The final KDP PDF alternates one text page and one picture page.
              Pick the total KDP file length: 24, 32, or 40 pages including
              the 4 front matter pages.
            </Hint>
          </legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {PAGE_COUNTS.map((p) => (
              <label
                key={p.value}
                className={`flex cursor-pointer flex-col gap-0.5 rounded-md border p-3 text-sm transition ${
                  pageCount === p.value
                    ? "border-zinc-900 bg-zinc-50 dark:border-zinc-50 dark:bg-zinc-900"
                    : "border-zinc-200 hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
                }`}
              >
                <input
                  type="radio"
                  name="pageCount"
                  value={p.value}
                  checked={pageCount === p.value}
                  onChange={() => setPageCount(p.value)}
                  className="sr-only"
                />
                <span className="font-medium">{p.label}</span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">{p.sub}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="flex items-center gap-1.5 text-sm font-medium">
            Book style
            <Hint side="right">
              <strong>Story</strong> books are narrative — illustrations include text where it belongs in the scene (signs, book covers, letters, sound effects), but no educational labels. <strong>Explainer</strong> books can include programmatic labels and arrows on diagram-like pages. <strong>Let AI decide</strong> reads your idea and picks for you.
            </Hint>
          </legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {BOOK_STYLES.map((b) => (
              <label
                key={b.value}
                className={`flex cursor-pointer flex-col gap-0.5 rounded-md border p-3 text-sm transition ${
                  bookStyle === b.value
                    ? "border-zinc-900 bg-zinc-50 dark:border-zinc-50 dark:bg-zinc-900"
                    : "border-zinc-200 hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
                }`}
              >
                <input
                  type="radio"
                  name="bookStyle"
                  value={b.value}
                  checked={bookStyle === b.value}
                  onChange={() => setBookStyle(b.value)}
                  className="sr-only"
                />
                <span className="font-medium">{b.label}</span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">{b.sub}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {error && (
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        )}

        <div className="grid grid-cols-1 gap-3 pt-2 sm:flex sm:flex-wrap sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={() => router.back()}
            className="w-full rounded-full border border-zinc-300 px-5 py-3 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900 sm:w-auto sm:py-2.5"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !prompt.trim() || !authorName.trim()}
            className="group inline-flex w-full items-center justify-center gap-2 rounded-full bg-zinc-900 px-6 py-3 text-sm font-medium text-white shadow-lg shadow-zinc-900/20 transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:shadow-zinc-50/20 sm:w-auto sm:py-2.5"
          >
            {submitting ? (
              <span className="flex items-center gap-2">
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
                  <path d="M22 12a10 10 0 0 1-10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
                Starting your book...
              </span>
            ) : (
              <>
                Start building book
                <span className="transition group-hover:translate-x-0.5">-&gt;</span>
              </>
            )}
          </button>
        </div>
      </form>

      <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
        Your book is free to generate. Pay only when you download.
      </p>
      </div>
    </main>
  );
}
