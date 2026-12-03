"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAction, useMutation, useQuery } from "convex/react";
import { BookOpen, ExternalLink } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Doc } from "@/convex/_generated/dataModel";

function fileBase(book: Doc<"books">) {
  return (book.title || "book").replace(/[^a-z0-9-_]+/gi, "-");
}

async function forcePdfDownload(url: string, filename: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed: ${res.status}`);
  const blob = new Blob([await res.arrayBuffer()], { type: "application/pdf" });
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
}

export function InteriorPdfSection({ book }: { book: Doc<"books"> }) {
  const startInteriorBuild = useAction(api.pdf.startInteriorBuild);
  const updateDedication = useMutation(api.books.updateDedication);
  const meta = useQuery(
    api.files.getMeta,
    book.interiorPdfStorageId ? { storageId: book.interiorPdfStorageId } : "skip",
  );
  const pdfJob = useQuery(api.jobs.latestForBookType, {
    bookId: book._id,
    jobType: "pdf",
  });

  const [dedication, setDedication] = useState(book.dedication ?? "");
  const [busy, setBusy] = useState(false);
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const spreadCount = Math.floor(book.pageCount / 2);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, []);

  async function onBuild() {
    setError(null);
    setBusy(true);
    try {
      await startInteriorBuild({ bookId: book._id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function onDownload() {
    if (!meta?.url) return;
    setError(null);
    setDownloadBusy(true);
    try {
      await forcePdfDownload(meta.url, `${fileBase(book)}-interior.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed");
    } finally {
      setDownloadBusy(false);
    }
  }

  const jobAgeMs = pdfJob?.createdAt ? now - pdfJob.createdAt : 0;
  const jobAgeSeconds = Math.max(0, Math.floor(jobAgeMs / 1000));
  const stale = !!pdfJob && pdfJob.status === "running" && jobAgeMs > 120_000;
  const building =
    busy ||
    (!!pdfJob && !stale && (pdfJob.status === "running" || pdfJob.status === "pending"));
  const failed = pdfJob?.jobType === "pdf" && pdfJob.status === "failed";

  return (
    <div className="overflow-hidden rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-sm font-medium">Interior PDF</span>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            KDP-aligned: 3 front matter pages, then story starts on page 4
            with {spreadCount} left-text/right-image spreads ={" "}
            {book.pageCount + 4} total pages.
          </span>
        </div>
      </div>

      {building && (
        <div className="mt-3 flex flex-col gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Building in the background. The download button will appear here
              when the PDF is ready.
            </span>
            <span className="font-medium">
              {pdfJob?.progress ?? 0}% - {jobAgeSeconds}s
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-amber-100 dark:bg-amber-950">
            <div
              className="h-full rounded-full bg-amber-500 transition-all"
              style={{ width: `${Math.max(5, pdfJob?.progress ?? 0)}%` }}
            />
          </div>
        </div>
      )}
      {stale && (
        <div className="mt-3 rounded-md border border-orange-200 bg-orange-50 px-3 py-2 text-xs text-orange-800 dark:border-orange-900/40 dark:bg-orange-950/30 dark:text-orange-200">
          That PDF build has not updated for over 2 minutes. Click{" "}
          <strong>Restart PDF build</strong> to start a fresh one.
        </div>
      )}
      {failed && (
        <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
          PDF build failed: {pdfJob?.error || "Unknown error"}. Try Rebuild
          Interior PDF.
        </div>
      )}

      <div className="mt-3 flex flex-col gap-2">
        <label
          htmlFor="dedication"
          className="text-xs font-medium text-zinc-600 dark:text-zinc-300"
        >
          Dedication
        </label>
        <input
          id="dedication"
          value={dedication}
          onChange={(e) => setDedication(e.target.value)}
          onBlur={() => {
            if (dedication !== (book.dedication ?? "")) {
              updateDedication({ id: book._id, dedication });
            }
          }}
          placeholder="For my favorite reader."
          className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950"
        />
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
        <Link
          href={`/dashboard/book/${book._id}/preview`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-900 sm:w-auto sm:py-1.5"
        >
          <BookOpen className="h-3.5 w-3.5" />
          Preview book
          <ExternalLink className="h-3 w-3" />
        </Link>
        {book.interiorPdfStorageId && meta?.url && (
          <button
            type="button"
            onClick={onDownload}
            disabled={downloadBusy}
            className="w-full rounded-md bg-emerald-700 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50 sm:w-auto sm:py-1.5"
          >
            {downloadBusy ? "Downloading..." : "Download interior PDF"}
          </button>
        )}
        <button
          type="button"
          onClick={onBuild}
          disabled={busy}
          className="w-full rounded-md bg-zinc-900 px-3 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200 sm:w-auto sm:py-1.5"
        >
          {busy
            ? "Starting..."
            : building || stale
              ? "Restart PDF build"
              : book.interiorPdfStorageId
                ? "Rebuild Interior PDF"
                : "Build Interior PDF"}
        </button>
      </div>

      {book.interiorPdfStorageId && meta?.url && (
        <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
          Interior built. Use the download button below the dedication, then continue to
          Kindle Direct Publishing for Amazon.
        </p>
      )}
      {error && (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}
