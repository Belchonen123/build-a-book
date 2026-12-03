"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Doc, Id } from "@/convex/_generated/dataModel";
import { AiLoadingTile } from "@/app/components/AiLoadingTile";
import { Hint } from "@/app/components/Hint";
import { GenerationFeed } from "./GenerationFeed";
import { PageImage } from "./PageImage";
import { isValidAnchorDescription } from "@/convex/lib/pageTypes";

const STATUS_TONES: Record<
  string,
  { dot: string; text: string; bg: string; label: string }
> = {
  draft: {
    dot: "bg-zinc-400",
    text: "text-zinc-700 dark:text-zinc-300",
    bg: "bg-zinc-100/80 dark:bg-zinc-800/80",
    label: "Draft",
  },
  generating: {
    dot: "bg-blue-500 animate-pulse",
    text: "text-blue-700 dark:text-blue-300",
    bg: "bg-blue-100/80 dark:bg-blue-950/40",
    label: "Generating",
  },
  complete: {
    dot: "bg-emerald-500",
    text: "text-emerald-700 dark:text-emerald-300",
    bg: "bg-emerald-100/80 dark:bg-emerald-950/40",
    label: "Complete",
  },
  failed: {
    dot: "bg-red-500",
    text: "text-red-700 dark:text-red-300",
    bg: "bg-red-100/80 dark:bg-red-950/40",
    label: "Failed",
  },
};

export default function BookPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const bookId = params.id as Id<"books">;
  const book = useQuery(api.books.get, { id: bookId }) as
    | Doc<"books">
    | null
    | undefined;
  const pages = useQuery(api.pages.listForBook, { bookId }) as
    | Doc<"pages">[]
    | undefined;
  const generateStory = useAction(api.storyGen.generateStory);
  const [autoStoryStarted, setAutoStoryStarted] = useState(false);

  useEffect(() => {
    if (!book || !pages || autoStoryStarted) return;
    if (book.status !== "draft" || pages.length > 0) return;
    setAutoStoryStarted(true);
    generateStory({ bookId }).catch((err) => {
      console.error("Auto story generation failed", err);
    });
  }, [autoStoryStarted, book, bookId, generateStory, pages]);

  useEffect(() => {
    if (!book || !pages || pages.length === 0) return;
    router.replace(`/dashboard/book/${book._id}/characters`);
  }, [book, pages, router]);

  if (book === undefined || pages === undefined) {
    return (
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-6 sm:p-10">
        <div className="h-40 animate-pulse rounded-3xl bg-zinc-100 dark:bg-zinc-900" />
        <div className="h-64 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
      </main>
    );
  }

  if (book === null) {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-2 p-12 text-center">
        <h1 className="font-display text-4xl font-semibold tracking-tight">
          Book not found
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          It may have been deleted, or you don&apos;t have access.
        </p>
        <Link
          href="/dashboard"
          className="mt-4 rounded-full border border-zinc-300 px-4 py-2 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
        >
          Back to dashboard
        </Link>
      </main>
    );
  }

  return (
    <main className="relative flex flex-1 flex-col overflow-x-hidden bg-[linear-gradient(180deg,#fff7ed_0%,#ffffff_34%,#f8fafc_100%)] dark:bg-[linear-gradient(180deg,#111111_0%,#09090b_44%,#050505_100%)]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[620px] bg-[radial-gradient(circle_at_24%_8%,rgba(251,191,36,0.24),transparent_34%),radial-gradient(circle_at_78%_12%,rgba(99,102,241,0.20),transparent_32%),radial-gradient(circle_at_54%_18%,rgba(244,114,182,0.18),transparent_36%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[720px] marketing-grid opacity-45" />

      <div className="relative mx-auto flex w-full max-w-7xl flex-col gap-5 px-3 py-4 sm:gap-8 sm:p-8 lg:p-10">
        <GenerationFeed bookId={book._id} />

        {pages.length === 0 ? (
          <div id="step-story" />
        ) : (
          <section className="rounded-3xl border border-zinc-200 bg-white/85 p-6 shadow-xl shadow-zinc-900/5 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80 sm:p-8">
            <div className="flex flex-col gap-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
                Step 2 complete
              </span>
              <h1 className="font-display text-3xl font-semibold tracking-tight">
                Story generated. Setting character references next.
              </h1>
              <p className="max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
                The next step auto-generates character reference images. Review
                them, edit the character prompt if needed, and regenerate before
                continuing to book pages.
              </p>
              <Link
                href={`/dashboard/book/${book._id}/characters`}
                className="mt-2 inline-flex w-full items-center justify-center rounded-full bg-zinc-950 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-zinc-950/10 hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200 sm:w-auto sm:self-start"
              >
                Continue to character references
              </Link>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function Section({
  eyebrow,
  hint,
  children,
  id,
}: {
  eyebrow: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className="flex min-w-0 scroll-mt-20 flex-col gap-3 sm:scroll-mt-24 sm:gap-4">
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="min-w-0 break-words text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500 dark:text-zinc-400 sm:text-[11px] sm:tracking-[0.22em]">
          {eyebrow}
        </span>
        {hint && <Hint side="right">{hint}</Hint>}
      </div>
      {children}
    </section>
  );
}

function PackedStoryRepairBanner({
  bookId,
  pages,
}: {
  bookId: Id<"books">;
  pages: Doc<"pages">[];
}) {
  const unpack = useMutation(api.pages.unpackJsonStoryPage);
  const [busy, setBusy] = useState(false);
  const [attemptedAutoRepair, setAttemptedAutoRepair] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onlyPage = pages.length === 1 ? pages[0] : null;
  const looksPacked =
    !!onlyPage &&
    onlyPage.text.trim().startsWith("[") &&
    onlyPage.text.includes('"text"') &&
    onlyPage.text.includes('"imagePrompt"');

  useEffect(() => {
    if (!looksPacked || attemptedAutoRepair) return;
    let cancelled = false;
    const timeoutId = window.setTimeout(() => {
      if (!cancelled) {
        setBusy(false);
        setError("Automatic unpack is taking too long. Click Unpack story beats to retry.");
      }
    }, 15000);
    setAttemptedAutoRepair(true);
    setBusy(true);
    setError(null);
    unpack({ bookId })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to unpack story");
        }
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
        if (!cancelled) setBusy(false);
      });
    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [attemptedAutoRepair, bookId, looksPacked, unpack]);

  if (!looksPacked) return null;

  async function onUnpack() {
    setError(null);
    setBusy(true);
    try {
      await unpack({ bookId });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to unpack story");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-950 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-100">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="font-semibold">Story beats were packed into one page.</span>
          <span className="text-xs text-red-900/80 dark:text-red-100/80">
            The model returned the page list as JSON inside page 1. Unpack it to
            restore the individual text/image beats.
          </span>
        </div>
        <button
          type="button"
          onClick={onUnpack}
          disabled={busy}
          className="rounded-full bg-red-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-red-800 disabled:opacity-50"
        >
          {busy ? "Unpacking..." : "Unpack story beats"}
        </button>
      </div>
      {error && <p className="mt-2 text-xs font-medium">{error}</p>}
    </div>
  );
}

export function PagesList({
  pages,
  blocked,
}: {
  pages: Doc<"pages">[];
  blocked: boolean;
}) {
  const sorted = [...pages].sort((a, b) => a.pageNumber - b.pageNumber);
  return (
    <div className="flex flex-col gap-3">
      {sorted.map((page) => (
        <PageRow key={page._id} page={page} blocked={blocked} />
      ))}
    </div>
  );
}

function PageRow({
  page,
  blocked,
}: {
  page: Doc<"pages">;
  blocked: boolean;
}) {
  const updateText = useMutation(api.pages.updateText);
  const updatePrompt = useMutation(api.pages.updateImagePrompt);
  const updateLabel = useMutation((api.pages as any).updateLabel);
  const addInfographicLabel = useMutation((api.pages as any).addInfographicLabel);
  const removeInfographicLabel = useMutation(
    (api.pages as any).removeInfographicLabel,
  );
  const setLabelPositionOverride = useMutation(
    (api.pages as any).setLabelPositionOverride,
  );
  const setInfographicLabels = useMutation((api.pages as any).setInfographicLabels);
  const setNarrativePageType = useMutation((api.pages as any).setNarrativePageType);
  const recoverImageGeneration = useMutation(api.pages.recoverImageGeneration);
  const regenerate = useAction(api.imageGen.generatePageImage);
  const rerenderOverlay = useAction((api as any).infographicActions.rerenderOverlay);
  const draftInfographicLabels = useAction((api as any).infographicDrafts.draftLabels);

  const [text, setText] = useState(page.text);
  const [prompt, setPrompt] = useState(page.imagePrompt);
  const [labelDrafts, setLabelDrafts] = useState<Record<string, string>>({});
  const [anchorDrafts, setAnchorDrafts] = useState<Record<string, string>>({});
  const [newLabel, setNewLabel] = useState({ text: "", anchorDescription: "" });
  const [repositionLabelId, setRepositionLabelId] = useState<string | null>(null);
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [overrideLabels, setOverrideLabels] = useState([
    { text: "", anchorDescription: "" },
    { text: "", anchorDescription: "" },
    { text: "", anchorDescription: "" },
  ]);
  const [editingPrompt, setEditingPrompt] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draftingLabels, setDraftingLabels] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => setText(page.text), [page.text]);
  useEffect(() => setPrompt(page.imagePrompt), [page.imagePrompt]);
  useEffect(() => {
    const labels = ((page as any).labels ?? []) as Array<{
      id: string;
      text: string;
      anchorDescription: string;
    }>;
    setLabelDrafts(Object.fromEntries(labels.map((label) => [label.id, label.text])));
    setAnchorDrafts(
      Object.fromEntries(
        labels.map((label) => [label.id, label.anchorDescription]),
      ),
    );
  }, [page]);
  useEffect(() => {
    if (page.status !== "generating") return;
    const id = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, [page.status]);

  const generationAge = page.generationStartedAt
    ? now - page.generationStartedAt
    : Number.POSITIVE_INFINITY;
  const staleGenerating =
    page.status === "generating" && generationAge > 60_000;
  const generating = (page.status === "generating" && !staleGenerating) || busy;
  const tone = STATUS_TONES[page.status] ?? STATUS_TONES.draft;
  const pageType = ((page as any).pageType ?? "narrative") as
    | "narrative"
    | "infographic";
  const labels = (((page as any).labels ?? []) as Array<{
    id: string;
    text: string;
    anchorDescription: string;
    positionOverride?: { x: number; y: number };
    detectedPosition?: { x: number; y: number };
  }>);

  async function onRegenerate() {
    setError(null);
    setBusy(true);
    try {
      if (staleGenerating) {
        await recoverImageGeneration({ id: page._id });
      }
      await regenerate({ pageId: page._id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function onSaveInfographicOverride() {
    const cleaned = overrideLabels
      .map((label, index) => ({
        id: `manual-${Date.now()}-${index + 1}`,
        text: label.text.trim(),
        anchorDescription: label.anchorDescription.trim(),
      }))
      .filter((label) => label.text && label.anchorDescription);
    if (cleaned.length < 3 || cleaned.length > 6) {
      setError("Add 3 to 6 labels.");
      return;
    }
    const invalid = cleaned.find(
      (label) => !isValidAnchorDescription(label.anchorDescription).valid,
    );
    if (invalid) {
      const result = isValidAnchorDescription(invalid.anchorDescription);
      setError(`${invalid.text}: ${result.reason ?? "invalid anchor"}`);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await setInfographicLabels({ pageId: page._id, labels: cleaned });
      setShowTypeModal(false);
      if ((page as any).baseImageStorageId) {
        await rerenderOverlay({ pageId: page._id });
      } else {
        await regenerate({ pageId: page._id });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function onDraftInfographicLabels() {
    setError(null);
    setDraftingLabels(true);
    try {
      const result = (await draftInfographicLabels({ pageId: page._id })) as {
        labels: Array<{ text: string; anchorDescription: string }>;
      };
      setOverrideLabels(
        result.labels.map((label) => ({
          text: label.text,
          anchorDescription: label.anchorDescription,
        })),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to draft labels");
    } finally {
      setDraftingLabels(false);
    }
  }

  async function onSetNarrative() {
    if (!window.confirm("Switch this page to narrative and remove labels?")) return;
    setError(null);
    setBusy(true);
    try {
      await setNarrativePageType({ pageId: page._id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function onAddLabel() {
    const text = newLabel.text.trim();
    const anchorDescription = newLabel.anchorDescription.trim();
    if (!text || !anchorDescription) {
      setError("Add label text and an anchor description.");
      return;
    }
    const validity = isValidAnchorDescription(anchorDescription);
    if (!validity.valid) {
      setError(`${text}: ${validity.reason ?? "invalid anchor"}`);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await addInfographicLabel({ pageId: page._id, text, anchorDescription });
      setNewLabel({ text: "", anchorDescription: "" });
      await rerenderOverlay({ pageId: page._id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function onRemoveLabel(labelId: string) {
    setError(null);
    setBusy(true);
    try {
      await removeInfographicLabel({ pageId: page._id, labelId });
      await rerenderOverlay({ pageId: page._id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-3 overflow-hidden rounded-2xl border border-white/70 bg-white/88 p-3 shadow-lg shadow-zinc-900/5 backdrop-blur-xl dark:border-white/10 dark:bg-zinc-950/75 sm:gap-4 sm:rounded-[1.5rem] sm:p-5 sm:shadow-xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2">
        <div className="flex items-center gap-2">
          <span className="font-display text-sm font-semibold tracking-tight">
            Page {page.pageNumber}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider ${tone.bg} ${tone.text}`}
          >
            <span className={`h-1 w-1 rounded-full ${tone.dot}`} />
            {tone.label}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:flex sm:items-center">
          <button
            type="button"
            onClick={() => {
              if (pageType === "infographic") {
                void onSetNarrative();
              } else {
                setOverrideLabels([
                  { text: "", anchorDescription: "" },
                  { text: "", anchorDescription: "" },
                  { text: "", anchorDescription: "" },
                ]);
                setShowTypeModal(true);
              }
            }}
            disabled={generating}
            className="min-w-0 rounded-full border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200 sm:py-1"
          >
            Page type: {pageType === "infographic" ? "Infographic" : "Narrative"}
          </button>
          <button
            onClick={onRegenerate}
            disabled={generating}
            className="rounded-full border border-zinc-300 bg-white/70 px-3 py-2 text-xs font-semibold shadow-sm transition hover:-translate-y-0.5 hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-950/70 dark:hover:bg-zinc-900 sm:py-1"
          >
            {generating
              ?
               "..."
              : staleGenerating
                ? "Retry"
              : page.imageStorageId
                  ?
                   "Regenerate"
                  : "Generate"}
          </button>
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 shadow-inner dark:border-zinc-800 dark:bg-zinc-900 sm:rounded-2xl">
            {generating ? (
              <AiLoadingTile
                rounded="rounded-md"
                variant={pageType === "infographic" ? "infographic" : "page"}
              />
            ) : (
              <PageImage
                storageId={page.imageStorageId}
                alt={`Page ${page.pageNumber}`}
                dirty={page.imageDirty}
                pageType={pageType}
                onInfographicClick={
                  repositionLabelId
                    ? async (position) => {
                        setError(null);
                        try {
                          await setLabelPositionOverride({
                            pageId: page._id,
                            labelId: repositionLabelId,
                            position,
                          });
                          setRepositionLabelId(null);
                          await rerenderOverlay({ pageId: page._id });
                        } catch (err) {
                          setError(err instanceof Error ? err.message : "Failed");
                        }
                      }
                    : undefined
                }
              />
            )}
          </div>
          <button
            type="button"
            onClick={() => setEditingPrompt((v) => !v)}
            className="w-full rounded-full border border-zinc-300 bg-white/80 px-3 py-2 text-xs font-semibold text-zinc-700 shadow-sm hover:bg-white dark:border-zinc-700 dark:bg-zinc-950/70 dark:text-zinc-200 dark:hover:bg-zinc-900 sm:w-auto sm:self-start sm:py-1"
          >
            {editingPrompt ? "Hide image prompt" : "Edit image prompt"}
          </button>
          {editingPrompt && (
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onBlur={() => {
                if (prompt !== page.imagePrompt)
                  updatePrompt({ id: page._id, imagePrompt: prompt });
              }}
              rows={4}
              placeholder="Image prompt - edit then regenerate to use the new prompt"
              className="min-h-28 resize-none rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700 shadow-inner focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
            />
          )}
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            if (text !== page.text) updateText({ id: page._id, text });
          }}
          rows={6}
          className="min-h-40 resize-none rounded-xl border border-zinc-200 bg-white/90 px-3 py-3 text-sm leading-relaxed shadow-inner focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950/90 sm:min-h-56 sm:rounded-2xl sm:px-4"
        />
      </div>

      {pageType === "infographic" && (
        <div className="rounded-2xl border border-amber-200/70 bg-amber-50/70 p-3 dark:border-amber-900/40 dark:bg-amber-950/20">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-900 dark:text-amber-200">
              Labels
            </span>
            {repositionLabelId && (
              <span className="text-[11px] font-medium text-amber-900 dark:text-amber-200">
                Click the image to place the arrow.
              </span>
            )}
            <button
              type="button"
              onClick={onRegenerate}
              disabled={generating}
              className="rounded-full border border-amber-300 bg-white/80 px-3 py-1 text-[11px] font-semibold text-amber-900 hover:bg-white disabled:opacity-50 dark:border-amber-800 dark:bg-zinc-950/70 dark:text-amber-200"
            >
              Regenerate base illustration
            </button>
          </div>
          <div className="flex flex-col gap-2">
            {labels.length === 0 ? (
              <span className="text-xs text-amber-900/75 dark:text-amber-200/75">
                No labels on this page.
              </span>
            ) : (
              labels.map((label) => {
                const anchored = !!label.positionOverride || !!label.detectedPosition;
                return (
                  <div
                    key={label.id}
                    className="grid grid-cols-1 gap-2 rounded-xl bg-white/75 p-2 dark:bg-zinc-950/50 sm:grid-cols-2 lg:grid-cols-[0.55fr_1fr_auto_auto_auto]"
                  >
                    <input
                      value={labelDrafts[label.id] ?? label.text}
                      onChange={(event) =>
                        setLabelDrafts((drafts) => ({
                          ...drafts,
                          [label.id]: event.target.value,
                        }))
                      }
                      onBlur={async () => {
                        const next = (labelDrafts[label.id] ?? label.text).trim();
                        if (!next || next === label.text) return;
                        try {
                          await updateLabel({
                            pageId: page._id,
                            labelId: label.id,
                            text: next,
                          });
                          await rerenderOverlay({ pageId: page._id });
                        } catch (err) {
                          setError(err instanceof Error ? err.message : "Failed");
                        }
                      }}
                      className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs font-medium text-zinc-900 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                    />
                    <input
                      value={anchorDrafts[label.id] ?? label.anchorDescription}
                      onChange={(event) =>
                        setAnchorDrafts((drafts) => ({
                          ...drafts,
                          [label.id]: event.target.value,
                        }))
                      }
                      onBlur={async () => {
                        const next = (
                          anchorDrafts[label.id] ?? label.anchorDescription
                        ).trim();
                        if (!next || next === label.anchorDescription) return;
                        const validity = isValidAnchorDescription(next);
                        if (!validity.valid) {
                          setError(`${label.text}: ${validity.reason ?? "invalid anchor"}`);
                          return;
                        }
                        try {
                          await updateLabel({
                            pageId: page._id,
                            labelId: label.id,
                            anchorDescription: next,
                          });
                          await rerenderOverlay({ pageId: page._id });
                        } catch (err) {
                          setError(err instanceof Error ? err.message : "Failed");
                        }
                      }}
                      placeholder="Anchor description"
                      className="min-w-0 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-700 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
                    />
                    <span
                      className={`shrink-0 text-[11px] font-medium ${
                        anchored
                          ? "text-emerald-700 dark:text-emerald-300"
                          : "text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      {anchored ? "anchored" : "could not locate"}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setRepositionLabelId((current) =>
                          current === label.id ? null : label.id,
                        )
                      }
                      className="w-full shrink-0 rounded-full border border-zinc-300 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700 hover:bg-white dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-900 lg:w-auto lg:py-1"
                    >
                      {repositionLabelId === label.id ? "Cancel" : "Reposition"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void onRemoveLabel(label.id)}
                      disabled={generating}
                      className="w-full shrink-0 rounded-full border border-red-200 px-2.5 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/30 lg:w-auto lg:py-1"
                    >
                      Remove
                    </button>
                  </div>
                );
              })
            )}
            {labels.length < 6 && (
              <div className="grid grid-cols-1 gap-2 rounded-xl border border-dashed border-amber-300 bg-white/50 p-2 dark:border-amber-900/60 dark:bg-zinc-950/30 lg:grid-cols-[0.55fr_1fr_auto]">
                <input
                  value={newLabel.text}
                  onChange={(event) =>
                    setNewLabel((current) => ({
                      ...current,
                      text: event.target.value,
                    }))
                  }
                  placeholder="New label"
                  className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs font-medium focus:outline-none dark:border-zinc-800 dark:bg-zinc-950"
                />
                <input
                  value={newLabel.anchorDescription}
                  onChange={(event) =>
                    setNewLabel((current) => ({
                      ...current,
                      anchorDescription: event.target.value,
                    }))
                  }
                  placeholder="Specific visible part to locate"
                  className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs focus:outline-none dark:border-zinc-800 dark:bg-zinc-950"
                />
                <button
                  type="button"
                  onClick={onAddLabel}
                  disabled={generating || busy}
                className="rounded-full border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200 lg:py-1"
                >
                  Add label
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {showTypeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-zinc-950/45 p-3 sm:p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950 sm:rounded-3xl sm:p-5">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-semibold">
                  AI fill infographic labels
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Generate 3 to 6 labels from this page, then save and render.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTypeModal(false)}
                className="rounded-full border border-zinc-300 px-3 py-1 text-xs font-semibold dark:border-zinc-700"
              >
                Close
              </button>
            </div>
            <button
              type="button"
              onClick={onDraftInfographicLabels}
              disabled={draftingLabels || busy}
              className="mb-3 w-full rounded-2xl border border-amber-300 bg-gradient-to-br from-amber-50 to-rose-50 px-4 py-3 text-sm font-semibold text-amber-950 shadow-sm hover:from-amber-100 hover:to-rose-100 disabled:opacity-50 dark:border-amber-900/50 dark:from-amber-950/40 dark:to-rose-950/30 dark:text-amber-100"
            >
              {draftingLabels ? "Generating labels..." : "AI generate labels"}
            </button>
            <div className="flex min-w-0 flex-col gap-2">
              {overrideLabels.map((label, index) => (
                <div key={index} className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-[0.6fr_1fr]">
                  <input
                    value={label.text}
                    onChange={(event) =>
                      setOverrideLabels((labels) =>
                        labels.map((item, i) =>
                          i === index ? { ...item, text: event.target.value } : item,
                        ),
                      )
                    }
                    placeholder="Label text"
                    className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                  />
                  <input
                    value={label.anchorDescription}
                    onChange={(event) =>
                      setOverrideLabels((labels) =>
                        labels.map((item, i) =>
                          i === index
                            ? { ...item, anchorDescription: event.target.value }
                            : item,
                        ),
                      )
                    }
                    placeholder="Anchor description, e.g. the bird's left wing feathers"
                    className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                  />
                </div>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() =>
                  setOverrideLabels((labels) =>
                    labels.length >= 6
                      ? labels
                      : [...labels, { text: "", anchorDescription: "" }],
                  )
                }
                className="rounded-full border border-zinc-300 px-3 py-2 text-xs font-semibold dark:border-zinc-700"
              >
                Add label
              </button>
              <button
                type="button"
                onClick={onSaveInfographicOverride}
                disabled={busy}
                className="rounded-full bg-zinc-950 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-950"
              >
                {busy ? "Saving..." : "Save and render"}
              </button>
            </div>
          </div>
        </div>
      )}

      {staleGenerating && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Image generation is taking unusually long. No duplicate request has
          been started; click Retry to reset this page and try again.
        </p>
      )}

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}
