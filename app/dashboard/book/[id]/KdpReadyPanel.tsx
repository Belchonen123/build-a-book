"use client";

import { useEffect, useMemo, useState } from "react";
import { useAction, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Doc, Id } from "@/convex/_generated/dataModel";

const KDP_URL = "https://kdp.amazon.com/en_US/title-setup/paperback/new";

function readingAge(ageRange: string): { min: number; max: number } {
  if (ageRange.startsWith("3")) return { min: 3, max: 5 };
  if (ageRange.startsWith("6")) return { min: 6, max: 8 };
  if (ageRange.startsWith("13")) return { min: 13, max: 16 };
  return { min: 9, max: 12 };
}

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      disabled={!text.trim()}
      className="rounded-md border border-zinc-300 px-2 py-1 text-[11px] font-medium hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:hover:bg-zinc-900"
    >
      {copied ? "Copied" : label}
    </button>
  );
}

export function KdpReadyPanel({
  book,
  pages = [],
}: {
  book: Doc<"books">;
  pages?: Doc<"pages">[];
}) {
  const regenerateDescription = useAction(api.kdp.regenerateDescription);
  const regenerateAboutAuthor = useAction(api.kdp.regenerateAboutAuthor);
  const regenerateKdpMeta = useAction(api.kdp.regenerateKdpMeta);

  const updateBlurb = useMutation(api.books.updateBackCoverBlurb);
  const updateTitle = useMutation(api.books.updateTitle);
  const updateAuthor = useMutation(api.books.updateAuthor);
  const updatePrompt = useMutation(api.books.updatePrompt);
  const updateSubtitle = useMutation(api.books.updateSubtitle);
  const updateAuthorBioSeed = useMutation(api.books.updateAuthorBioSeed);
  const updateAboutAuthor = useMutation(api.books.updateAboutAuthor);
  const updateKeywords = useMutation(api.books.updateKdpKeywords);

  const [busy, setBusy] = useState<null | "interior" | "desc" | "bio" | "meta">(null);
  const [error, setError] = useState<string | null>(null);
  const [openSections, setOpenSections] = useState({
    description: false,
    author: false,
    fields: false,
  });

  const [description, setDescription] = useState(book.backCoverBlurb ?? "");
  const [title, setTitle] = useState(book.title ?? "");
  const [author, setAuthor] = useState(book.authorName ?? "");
  const [idea, setIdea] = useState(book.prompt ?? "");
  const [seed, setSeed] = useState(book.authorBioSeed ?? "");
  const [aboutAuthor, setAboutAuthor] = useState(book.aboutAuthor ?? "");
  const [subtitle, setSubtitle] = useState(book.subtitle ?? "");
  const [keywordsText, setKeywordsText] = useState(
    (book.kdpKeywords ?? []).join(", "),
  );
  useEffect(() => setTitle(book.title ?? ""), [book.title]);
  useEffect(() => setAuthor(book.authorName ?? ""), [book.authorName]);
  useEffect(() => setIdea(book.prompt ?? ""), [book.prompt]);
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    for (const page of pages) {
      const typedPage = page as Doc<"pages"> & {
        pageType?: string;
        baseImageStorageId?: Id<"_storage">;
      };
      if (typedPage.pageType === "infographic" && !typedPage.baseImageStorageId) {
        console.warn(
          `KDP handoff: infographic page ${page.pageNumber} is missing baseImageStorageId.`,
        );
      }
    }
  }, [pages]);

  async function onWriteDescription() {
    setError(null);
    setBusy("desc");
    try {
      const result = await regenerateDescription({ bookId: book._id });
      setDescription(result.description);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  async function onWriteBio() {
    setError(null);
    setBusy("bio");
    try {
      const result = await regenerateAboutAuthor({ bookId: book._id });
      setAboutAuthor(result.aboutAuthor);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  async function onWriteMeta() {
    setError(null);
    setBusy("meta");
    try {
      const result = await regenerateKdpMeta({ bookId: book._id });
      setSubtitle(result.subtitle ?? "");
      setKeywordsText((result.keywords ?? []).join(", "));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  function toggleSection(key: keyof typeof openSections) {
    setOpenSections((current) => ({
      ...current,
      [key]: !current[key],
    }));
  }

  const age = readingAge(book.ageRange);
  const today = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }, []);

  const trimLabel = book.trimSize.replace("x", " x ") + " in";
  const keywordsList = keywordsText
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);

  return (
    <div className="flex min-w-0 flex-col gap-5 overflow-hidden rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800 sm:gap-6 sm:p-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col">
          <span className="font-display text-xl font-semibold tracking-tight">
            Kindle Direct Publishing for Amazon
          </span>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Download the front cover + interior, then paste the rest into Amazon KDP.
            Amazon&apos;s Cover Creator fills in the spine and back from your
            front cover image.
          </span>
        </div>
      </div>

      {/* Critical upload setting */}
      <div className="rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 to-rose-50 p-4 dark:border-amber-700/60 dark:from-amber-950/40 dark:to-rose-950/40">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v4M12 16h.01" />
            </svg>
          </span>
          <div className="flex flex-1 flex-col gap-2">
            <span className="font-display text-base font-semibold text-amber-950 dark:text-amber-100">
              Important - set Bleed to &ldquo;Bleed (PDF)&rdquo; before previewing
            </span>
            <p className="text-xs leading-relaxed text-amber-900/90 dark:text-amber-200/90">
              When you upload to KDP, the upload page has a <strong>Bleed Settings</strong> dropdown.
              You MUST choose <strong>&ldquo;Bleed (PDF)&rdquo;</strong> - not the default &ldquo;No Bleed.&rdquo;
              The interior PDF below is sized with 0.125&quot; bleed on every side; KDP&apos;s previewer
              will flag every full-bleed page as &ldquo;image outside margins&rdquo; if it&apos;s in No Bleed mode.
              This is by far the #1 cause of false-positive margin errors.
            </p>
            <details className="text-xs text-amber-900/90 dark:text-amber-200/90">
              <summary className="cursor-pointer font-medium underline-offset-2 hover:underline">
                Where exactly is the Bleed dropdown
              </summary>
              <div className="mt-2 flex flex-col gap-1 pl-3">
                <span>1. KDP &rarr; Bookshelf &rarr; your book &rarr; <strong>Paperback Content</strong> tab</span>
                <span>2. Scroll to <strong>Print Options</strong></span>
                <span>3. Set <strong>Bleed Settings</strong> &rarr; <strong>Bleed (PDF)</strong></span>
                <span>4. Re-upload the interior PDF (or click Launch Previewer again)</span>
              </div>
            </details>
          </div>
        </div>
      </div>

      {/* Description */}
      <section className="flex flex-col gap-2">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            About the book - KDP &ldquo;Description&rdquo;
          </span>
          <div className="grid grid-cols-3 gap-1.5 sm:flex">
            <button
              type="button"
              onClick={() => toggleSection("description")}
              className="rounded-md border border-zinc-300 px-2 py-1 text-[11px] font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
            >
              {openSections.description ? "Hide" : "Open"}
            </button>
            <button
              onClick={onWriteDescription}
              disabled={busy !== null}
              className="rounded-md border border-zinc-300 px-2 py-1 text-[11px] font-medium hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
            >
              {busy === "desc" ? "Writing..." : "Auto-write"}
            </button>
            <CopyButton text={description} />
          </div>
        </div>
        {openSections.description ? (
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onBlur={() => {
              if (description !== (book.backCoverBlurb ?? "")) {
                updateBlurb({ id: book._id, blurb: description });
              }
            }}
            rows={8}
            placeholder="2 paragraphs. Hook + parent pitch. Click Auto-write to draft from your story."
            className="resize-none rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950"
          />
        ) : (
          <p className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            Collapsed. Open to edit the KDP description.
          </p>
        )}
      </section>

      {/* About the author */}
      <section className="flex flex-col gap-2">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            About the author - KDP &ldquo;Author bio&rdquo;
          </span>
          <div className="grid grid-cols-3 gap-1.5 sm:flex">
            <button
              type="button"
              onClick={() => toggleSection("author")}
              className="rounded-md border border-zinc-300 px-2 py-1 text-[11px] font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
            >
              {openSections.author ? "Hide" : "Open"}
            </button>
            <button
              onClick={onWriteBio}
              disabled={busy !== null}
              className="rounded-md border border-zinc-300 px-2 py-1 text-[11px] font-medium hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
            >
              {busy === "bio" ? "Writing..." : "Auto-write"}
            </button>
            <CopyButton text={aboutAuthor} />
          </div>
        </div>
        {openSections.author ? (
          <>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
                Tell us a few things about yourself (used as raw material for the bio)
              </span>
              <textarea
                value={seed}
                onChange={(e) => setSeed(e.target.value)}
                onBlur={() => {
                  if (seed !== (book.authorBioSeed ?? "")) {
                    updateAuthorBioSeed({ id: book._id, seed });
                  }
                }}
                rows={3}
                placeholder="e.g. I'm a kindergarten teacher in Brooklyn. I started writing for my niece who's terrified of the dark. I've worked with 3-6 year-olds for ten years and love stories where the small character is the brave one."
                className="resize-none rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950"
              />
            </label>
            <textarea
              value={aboutAuthor}
              onChange={(e) => setAboutAuthor(e.target.value)}
              onBlur={() => {
                if (aboutAuthor !== (book.aboutAuthor ?? "")) {
                  updateAboutAuthor({ id: book._id, aboutAuthor });
                }
              }}
              rows={4}
              placeholder="Generated bio appears here - feel free to edit."
              className="resize-none rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950"
            />
          </>
        ) : (
          <p className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            Collapsed. Open to edit the author bio.
          </p>
        )}
      </section>

      {/* KDP metadata block */}
      <section className="flex flex-col gap-3 rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            KDP fields - paste these in
          </span>
          <div className="grid grid-cols-2 gap-1.5 sm:flex">
          <button
            type="button"
            onClick={() => toggleSection("fields")}
            className="rounded-md border border-zinc-300 px-2 py-1 text-[11px] font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            {openSections.fields ? "Hide" : "Open"}
          </button>
          <button
            onClick={onWriteMeta}
            disabled={busy !== null}
            className="rounded-md border border-zinc-300 px-2 py-1 text-[11px] font-medium hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            {busy === "meta"
              ?
               "Generating..."
              : (book.kdpKeywords?.length ?? 0)
                ?
                 "Regenerate suggestions"
                : "Auto-fill"}
          </button>
          </div>
        </div>

        {openSections.fields ? (
          <>
        <KdpField label="Language" value="English" />
        <KdpFieldEditable
          label="Book title"
          value={title}
          onChange={setTitle}
          onCommit={() => {
            if (title !== book.title) updateTitle({ id: book._id, title });
          }}
          placeholder="Book title"
        />

        <KdpFieldEditable
          label="Subtitle (optional)"
          value={subtitle}
          onChange={setSubtitle}
          onCommit={() => {
            if (subtitle !== (book.subtitle ?? "")) {
              updateSubtitle({ id: book._id, subtitle });
            }
          }}
          placeholder="e.g. A bedtime story for curious kids"
        />

        <KdpFieldEditable
          label="Author"
          value={author}
          onChange={setAuthor}
          onCommit={() => {
            if (author !== (book.authorName ?? "")) {
              updateAuthor({ id: book._id, authorName: author });
            }
          }}
          placeholder="Author name"
        />

        <KdpFieldMultiEditable
          label="Original idea"
          value={idea}
          onChange={setIdea}
          onCommit={() => {
            if (idea !== book.prompt) updatePrompt({ id: book._id, prompt: idea });
          }}
          rows={4}
          placeholder="Edit the original book idea before regenerating story, cover, or metadata."
        />

        <KdpFieldMulti label="Description" value={description} rows={6} />

        <KdpField label="Publishing rights" value="I own the copyright and I hold necessary publishing rights." />
        <KdpField label="Sexually explicit" value="No" />

        <KdpField
          label="Reading age"
          value={`Min ${age.min} - Max ${age.max}`}
        />

        <KdpField label="Primary marketplace" value="Amazon.com" />

        <KdpFieldEditable
          label="Categories suggestion"
          value={book.kdpCategoriesSuggestion ?? ""}
          onChange={() => {}}
          onCommit={() => {}}
          readOnly
          placeholder="Click Auto-fill to suggest 1-2 KDP browse categories"
        />

        <KdpFieldEditable
          label="Keywords (max 7, comma-separated)"
          value={keywordsText}
          onChange={setKeywordsText}
          onCommit={() => {
            const next = keywordsText
              .split(",")
              .map((k) => k.trim())
              .filter(Boolean)
              .slice(0, 7);
            const same =
              JSON.stringify(next) === JSON.stringify(book.kdpKeywords ?? []);
            if (!same) updateKeywords({ id: book._id, keywords: next });
          }}
          placeholder="Click Auto-fill to suggest 7 KDP search keywords"
        />
        {keywordsList.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {keywordsList.slice(0, 7).map((k, i) => (
              <span
                key={`${k}-${i}`}
                className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
              >
                {k}
              </span>
            ))}
          </div>
        )}

          <KdpField
            label="Trim size"
            value={`${trimLabel} - ${book.pageCount + 4} total pages`}
          />
        <KdpField label="Interior color/paper" value="Premium color Â· White paper" />
        <KdpField label="Bleed setting (CRITICAL)" value="Bleed (PDF)" />
        <KdpField label="Cover finish" value="Glossy" />
        <KdpField label="Publication date" value={today} />

        <a
          href={KDP_URL}
          target="_blank"
          rel="noreferrer"
          className="self-start text-xs text-zinc-700 underline hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-50"
        >
          Open KDP paperback setup â†—
        </a>
          </>
        ) : (
          <p className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            Collapsed. Open to view and copy the KDP paste fields.
          </p>
        )}
      </section>

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}

function KdpField({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-md bg-zinc-50 px-3 py-2 dark:bg-zinc-900 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          {label}
        </span>
        <span className="break-words text-sm">{value}</span>
      </div>
      <CopyButton text={value} />
    </div>
  );
}

function KdpFieldEditable({
  label,
  value,
  onChange,
  onCommit,
  placeholder,
  readOnly = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onCommit: () => void;
  placeholder: string;
  readOnly?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-md bg-zinc-50 px-3 py-2 dark:bg-zinc-900 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          {label}
        </span>
        <input
          value={value}
          readOnly={readOnly}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onCommit}
          placeholder={placeholder}
          className="min-w-0 bg-transparent text-sm focus:outline-none"
        />
      </div>
      <CopyButton text={value} />
    </div>
  );
}

function KdpFieldMulti({
  label,
  value,
  rows = 4,
  }: {
    label: string;
    value: string;
    rows?: number;
  }) {
  return (
    <div className="flex flex-col gap-2 rounded-md bg-zinc-50 px-3 py-2 dark:bg-zinc-900 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          {label}
        </span>
        <textarea
          value={value}
          readOnly
          rows={rows}
          className="min-w-0 resize-none bg-transparent text-sm focus:outline-none"
        />
      </div>
      <CopyButton text={value} />
    </div>
  );
}

function KdpFieldMultiEditable({
  label,
  value,
  onChange,
  onCommit,
  rows = 4,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onCommit: () => void;
  rows?: number;
  placeholder: string;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-md bg-zinc-50 px-3 py-2 dark:bg-zinc-900 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          {label}
        </span>
        <textarea
          value={value}
          rows={rows}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onCommit}
          placeholder={placeholder}
          className="min-w-0 resize-none bg-transparent text-sm focus:outline-none"
        />
      </div>
      <CopyButton text={value} />
    </div>
  );
}
