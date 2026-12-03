"use client";

import { useEffect, useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Doc } from "@/convex/_generated/dataModel";
import { AiLoadingTile } from "@/app/components/AiLoadingTile";

type CoverModel = "gpt-image-1" | "nano-banana-pro";
type CoverFormat = "print" | "ebook";

function downloadName(book: Doc<"books">, format: CoverFormat) {
  const base = (book.title || "book").replace(/[^a-z0-9-_]+/gi, "-");
  return `${base}-${format === "ebook" ? "ebook-cover" : "front-cover"}.png`;
}

function trimShape(book: Doc<"books">) {
  if (book.trimSize === "8.5x8.5") return "Square print cover - 8.5 x 8.5";
  if (book.trimSize === "8x10") return "Portrait print cover - 8 x 10";
  if (book.trimSize === "8.5x11") return "Tall print cover - 8.5 x 11";
  return `Print cover - ${book.trimSize.replace("x", " x ")}`;
}

function previewClass(book: Doc<"books">, format: CoverFormat) {
  if (format === "ebook") return "aspect-[2/3] max-w-[380px]";
  if (book.trimSize === "8.5x8.5") return "aspect-square max-w-[460px]";
  return "aspect-[3/4] max-w-[380px]";
}

async function forceDownload(url: string, filename: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed: ${res.status}`);
  const blob = new Blob([await res.arrayBuffer()], {
    type: res.headers.get("content-type") ?? "image/png",
  });
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
}

export function CoverSection({ book }: { book: Doc<"books"> }) {
  const generateCover = useAction(api.imageGen.generateCover);
  const applyCoverTypography = useAction(api.imageGen.applyCoverTypography);
  const updateCoverPrompt = useMutation(api.books.updateCoverPrompt);
  const url = useQuery(
    api.files.getUrl,
    book.coverStorageId ? { storageId: book.coverStorageId } : "skip",
  );
  const ebookUrl = useQuery(
    api.files.getUrl,
    book.ebookCoverStorageId
      ? { storageId: book.ebookCoverStorageId }
      : "skip",
  );
  const [model, setModel] = useState<CoverModel>("nano-banana-pro");
  const [format, setFormat] = useState<CoverFormat>("print");
  const [prompt, setPrompt] = useState(book.coverPrompt ?? "");
  const [busy, setBusy] = useState(false);
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPrompt(book.coverPrompt ?? "");
  }, [book.coverPrompt]);

  const activeUrl = format === "ebook" ? ebookUrl : url;
  const activeHasCover =
    format === "ebook" ? !!book.ebookCoverStorageId : !!book.coverStorageId;

  async function onGenerate() {
    setError(null);
    setBusy(true);
    try {
      await generateCover({
        bookId: book._id,
        model,
        format,
        promptOverride: prompt,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function onDownloadCover() {
    if (!activeUrl) return;
    setError(null);
    setDownloadBusy(true);
    try {
      await forceDownload(activeUrl, downloadName(book, format));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed");
    } finally {
      setDownloadBusy(false);
    }
  }

  async function onApplyTypography() {
    setError(null);
    setBusy(true);
    try {
      await applyCoverTypography({ bookId: book._id, format });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to apply title and author");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
        <div className="flex flex-col">
          <span className="text-sm font-medium">Cover</span>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Print cover uses the selected trim shape. Ebook cover is a separate
            portrait asset.
          </span>
          <span className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">
            The final PNG includes title and author typography.
          </span>
        </div>
        <div className="flex w-full flex-col items-stretch gap-3 sm:w-auto sm:items-end">
          <fieldset className="grid grid-cols-1 gap-2 text-xs min-[460px]:grid-cols-2 sm:flex sm:flex-wrap sm:justify-end">
            {(
              [
                { v: "print", label: trimShape(book) },
                { v: "ebook", label: "Ebook cover - portrait" },
              ] as { v: CoverFormat; label: string }[]
            ).map((opt) => (
              <label key={opt.v} className="flex items-center gap-2 rounded-full border border-zinc-200 bg-white/70 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950/70 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 sm:dark:bg-transparent">
                <input
                  type="radio"
                  name="cover-format"
                  checked={format === opt.v}
                  onChange={() => setFormat(opt.v)}
                />
                {opt.label}
              </label>
            ))}
          </fieldset>
          <fieldset className="grid grid-cols-1 gap-2 text-xs min-[460px]:grid-cols-2 sm:flex sm:justify-end">
            {(
              [
                { v: "gpt-image-1", label: "GPT-image-1" },
                { v: "nano-banana-pro", label: "Nano Banana Pro" },
              ] as { v: CoverModel; label: string }[]
            ).map((opt) => (
              <label key={opt.v} className="flex items-center gap-2 rounded-full border border-zinc-200 bg-white/70 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950/70 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 sm:dark:bg-transparent">
                <input
                  type="radio"
                  name="cover-model"
                  checked={model === opt.v}
                  onChange={() => setModel(opt.v)}
                />
                {opt.label}
              </label>
            ))}
          </fieldset>
          <button
            onClick={onGenerate}
            disabled={busy}
            className="w-full rounded-md bg-zinc-900 px-3 py-2.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200 sm:w-auto sm:py-1.5"
          >
            {busy
              ? "Generating..."
              : activeHasCover
                ? `Regenerate ${format === "ebook" ? "Ebook" : "Print"} Cover`
                : `Generate ${format === "ebook" ? "Ebook" : "Print"} Cover`}
          </button>
          {activeHasCover && (
            <button
              type="button"
              onClick={onApplyTypography}
              disabled={busy}
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2.5 text-xs font-medium text-zinc-900 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50 dark:hover:bg-zinc-900 sm:w-auto sm:py-1.5"
            >
              Apply title + author
            </button>
          )}
        </div>
      </div>

      <label className="mt-4 flex flex-col gap-1">
        <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
          Cover art prompt
        </span>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onBlur={() => {
            if (prompt !== (book.coverPrompt ?? "")) {
              updateCoverPrompt({ id: book._id, coverPrompt: prompt });
            }
          }}
          rows={4}
          placeholder="Describe the cover scene, pose, background, mood, props, or what to avoid. The app will bake clean title and author typography into the final PNG."
          className="resize-none rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950"
        />
      </label>

      {(busy || activeHasCover) && (
        <div className="mt-4 flex flex-col items-center gap-3">
          {busy ? (
            <div
              className={`${previewClass(book, format)} h-64 overflow-hidden rounded-md border border-zinc-200 dark:border-zinc-800 sm:h-80`}
            >
              <AiLoadingTile rounded="rounded-none" variant="cover" />
            </div>
          ) : activeUrl ? (
            <div
              className={`relative max-h-[72vh] w-full ${previewClass(book, format)} overflow-hidden rounded-md border border-zinc-200 bg-zinc-100 shadow-sm dark:border-zinc-800 sm:max-h-[560px]`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeUrl}
                alt={`${format} book cover`}
                className="absolute inset-0 h-full w-full object-cover"
              />
            </div>
          ) : (
            <div
              className={`${previewClass(book, format)} h-64 animate-pulse rounded-md bg-zinc-100 dark:bg-zinc-900 sm:h-80`}
            />
          )}
          {activeUrl && (
            <p className="-mt-1 text-center text-[11px] text-zinc-500 dark:text-zinc-400">
              Regenerate the cover after changing the title or author.
            </p>
          )}
          {activeUrl && (
            <button
              type="button"
              onClick={onDownloadCover}
              disabled={downloadBusy}
              className="w-full rounded-md bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200 sm:w-auto sm:py-2"
            >
              {downloadBusy
                ? "Downloading..."
                : `Download ${format === "ebook" ? "ebook cover" : "front cover"} PNG`}
            </button>
          )}
        </div>
      )}

      {error && (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}
