"use client";

import { useEffect, useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Doc, Id } from "@/convex/_generated/dataModel";
import { AiLoadingTile } from "@/app/components/AiLoadingTile";
import {
  VoiceMicButton,
  appendTranscript,
} from "@/app/components/VoiceMicButton";

function SparkleIcon({ className = "h-3 w-3" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 2l1.8 5.4L19 9l-5.2 1.6L12 16l-1.8-5.4L5 9l5.2-1.6L12 2zm6.5 11l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9.9-2.6zM5 14l.6 1.7 1.7.6-1.7.6L5 18.6l-.6-1.7-1.7-.6 1.7-.6L5 14z" />
    </svg>
  );
}

function readableScanError(err: unknown) {
  const message = err instanceof Error ? err.message : "Failed";
  return message.includes("529") || message.includes("Overloaded")
    ? "Character scan is busy right now. Use Recheck missing characters in a moment."
    : message;
}

export function CharactersPanel({
  bookId,
  autoGeneratingIds = [],
}: {
  bookId: Id<"books">;
  autoGeneratingIds?: string[];
}) {
  const characters = useQuery(api.characters.listForBook, { bookId }) as
    | Doc<"characters">[]
    | undefined;
  const pages = useQuery(api.pages.listForBook, { bookId }) as
    | Doc<"pages">[]
    | undefined;
  const regenerate = useAction(api.storyGen.regenerateImagePrompts);
  const findMissing = useAction(api.charGen.findMissingCharacters);
  const syncSeriesReferences = useMutation(api.characters.syncSeriesReferences);
  const [open, setOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncAttempted, setSyncAttempted] = useState(false);
  const [autoScanAttempted, setAutoScanAttempted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<string | null>(null);

  const missingReferences =
    characters?.filter((c) => !c.referenceImageStorageId).length ?? 0;

  useEffect(() => {
    if (!characters || missingReferences === 0 || syncing || syncAttempted) return;
    let cancelled = false;

    async function sync() {
      setSyncing(true);
      setSyncAttempted(true);
      try {
        const result = await syncSeriesReferences({ bookId });
        if (!cancelled && result.updated > 0) {
          setScanResult(`Imported ${result.updated} reference image${result.updated === 1 ? "" : "s"} from the series.`);
        }
      } catch {
        // Standalone books and books without available series refs simply no-op.
      } finally {
        if (!cancelled) setSyncing(false);
      }
    }

    void sync();
    return () => {
      cancelled = true;
    };
  }, [
    bookId,
    characters,
    missingReferences,
    syncAttempted,
    syncSeriesReferences,
    syncing,
  ]);

  useEffect(() => {
    if (!characters || !pages || pages.length === 0 || autoScanAttempted) return;
    const scanKey = `kbg-missing-character-scan:${bookId}:${pages.length}`;
    const existingScan = window.sessionStorage.getItem(scanKey);
    if (existingScan === "done") {
      setAutoScanAttempted(true);
      return;
    }
    if (existingScan?.startsWith("running:")) {
      const startedAt = Number(existingScan.split(":")[1]);
      if (Number.isFinite(startedAt) && Date.now() - startedAt < 120_000) {
        setAutoScanAttempted(true);
        return;
      }
      window.sessionStorage.removeItem(scanKey);
    }

    let cancelled = false;

    async function scanMissingCharacters() {
      setAutoScanAttempted(true);
      window.sessionStorage.setItem(scanKey, `running:${Date.now()}`);
      setScanBusy(true);
      setError(null);
      setScanResult("Checking story for missing named characters...");
      try {
        const result = await findMissing({ bookId });
        window.sessionStorage.setItem(scanKey, "done");
        if (cancelled) return;
        if (result.added === 0) {
          setScanResult("All named characters are already in the cast.");
        } else {
          setScanResult(
            `Added ${result.added}: ${(result.names ?? []).join(", ")}. Reference images will generate automatically.`,
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(readableScanError(err));
          setScanResult(null);
        }
        window.sessionStorage.removeItem(scanKey);
      } finally {
        if (!cancelled) setScanBusy(false);
      }
    }

    void scanMissingCharacters();
    return () => {
      cancelled = true;
    };
  }, [autoScanAttempted, bookId, characters, findMissing, pages]);

  if (!characters || characters.length === 0) return null;

  async function onRegenerate() {
    setError(null);
    setBusy(true);
    try {
      await regenerate({ bookId });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function onScanMissing() {
    setError(null);
    setScanResult(null);
    setScanBusy(true);
    try {
      const result = await findMissing({ bookId });
      if (result.added === 0) {
        setScanResult("All named characters are already in the cast.");
      } else {
        setScanResult(
          `Added ${result.added}: ${(result.names ?? []).join(", ")}. Generate refs for the new ones.`,
        );
      }
    } catch (err) {
      setError(readableScanError(err));
    } finally {
      setScanBusy(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left sm:px-5"
      >
        <span className="font-medium">
          Characters ({characters.length})
        </span>
        <span className="text-xs text-zinc-500 dark:text-zinc-400">
          {open ? "Hide" : "Show"}
        </span>
      </button>
      {open && (
        <div className="flex flex-col gap-4 border-t border-zinc-200 p-4 dark:border-zinc-800 sm:p-5">
          {characters.map((c) => (
            <CharacterRow
              key={c._id}
              character={c}
              bookId={bookId}
              autoGenerating={autoGeneratingIds.includes(c._id)}
            />
          ))}
          <div className="flex flex-col gap-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">
            <p className="rounded-md bg-amber-50/60 px-3 py-2 text-[11px] text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              Every named character in your pages — main cast plus side characters — should be here with a full visual description. Side characters mentioned in only one page still need a reference, or their look will drift each time you regenerate.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                After editing, re-roll image prompts so every page picks up the change.
              </p>
              <div className="flex flex-col items-end gap-1">
                <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto">
                  <button
                    onClick={async () => {
                      setError(null);
                      setScanResult(null);
                      setSyncing(true);
                      try {
                        const result = await syncSeriesReferences({ bookId });
                        setScanResult(
                          result.updated === 0
                            ? "No series reference images were available to import."
                            : `Imported ${result.updated} reference image${result.updated === 1 ? "" : "s"} from the series.`,
                        );
                      } catch (err) {
                        setError(err instanceof Error ? err.message : "Failed");
                      } finally {
                        setSyncing(false);
                      }
                    }}
                    disabled={syncing}
                    className="w-full rounded-full border border-indigo-200 bg-gradient-to-br from-indigo-50 to-sky-50 px-3 py-2 text-xs font-medium text-indigo-900 hover:from-indigo-100 hover:to-sky-100 disabled:opacity-50 dark:border-indigo-900/40 dark:from-indigo-950/30 dark:to-sky-950/30 dark:text-indigo-200 sm:w-auto sm:py-1.5"
                    title="Import reference images from the parent series for this book's cast"
                  >
                    {syncing ? "Importing..." : "Import series refs"}
                  </button>
                  <button
                    onClick={onScanMissing}
                    disabled={scanBusy}
                    className="w-full rounded-full border border-amber-200 bg-gradient-to-br from-amber-50 to-rose-50 px-3 py-2 text-xs font-medium text-amber-900 hover:from-amber-100 hover:to-rose-100 disabled:opacity-50 dark:border-amber-900/40 dark:from-amber-950/30 dark:to-rose-950/30 dark:text-amber-200 sm:w-auto sm:py-1.5"
                    title="Scan all pages for named characters who aren't in the cast yet, and add them"
                  >
                    {scanBusy ? "Scanning..." : "Recheck missing characters"}
                  </button>
                  <button
                    onClick={onRegenerate}
                    disabled={busy}
                    className="w-full rounded-full border border-zinc-300 px-3 py-2 text-xs font-medium hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900 sm:w-auto sm:py-1.5"
                  >
                    {busy ? "Rewriting..." : "Re-roll image prompts"}
                  </button>
                </div>
                {scanResult && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400">
                    {scanResult}
                  </p>
                )}
                {error && (
                  <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CharacterRow({
  character,
  bookId,
  autoGenerating,
}: {
  character: Doc<"characters">;
  bookId: Id<"books">;
  autoGenerating: boolean;
}) {
  const update = useMutation(api.characters.update);
  const remove = useMutation(api.characters.remove);
  const generateRef = useAction(api.imageGen.generateCharacterReference);
  const draftCharacter = useAction(api.charGen.draftBookCharacter);
  const [name, setName] = useState(character.name);
  const [description, setDescription] = useState(character.description);
  const [busy, setBusy] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onRemove() {
    if (
      !confirm(
        `Remove ${character.name} from this book's cast Page art that already shows this character won't change until you regenerate those pages.`,
      )
    ) {
      return;
    }
    try {
      await remove({ id: character._id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    }
  }

  const refUrl = useQuery(
    api.files.getUrl,
    character.referenceImageStorageId
      ?
      { storageId: character.referenceImageStorageId }
      : "skip",
  );

  function save() {
    if (name === character.name && description === character.description) return;
    update({ id: character._id, name, description });
  }

  // Detect when the description has drifted from what the reference image was
  // generated with. Page art uses the reference IMAGE, not the description, so
  // until the user regenerates the ref the new description has no effect.
  const refStale =
    !!character.referenceImageStorageId &&
    description.trim() !== (character.referenceDescriptionSnapshot ?? "").trim();
  const hasReference = !!character.referenceImageStorageId;
  const showingGeneration = (busy || autoGenerating) && !(hasReference && refUrl);
  const loadingReferenceUrl = hasReference && refUrl === undefined;

  async function onGenerateRef() {
    setError(null);
    setBusy(true);
    try {
      await generateRef({ characterId: character._id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function onRedraft() {
    setError(null);
    setDrafting(true);
    try {
      const result = await draftCharacter({
        bookId,
        name,
      });
      setDescription(result.description);
      await update({ id: character._id, name, description: result.description });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setDrafting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[140px_1fr]">
      <div className="flex w-full max-w-[220px] flex-col items-start gap-2 justify-self-center sm:max-w-none sm:justify-self-auto">
        <div className="aspect-square w-full overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
          {showingGeneration || loadingReferenceUrl ? (
            <AiLoadingTile rounded="rounded-none" />
          ) : character.referenceImageStorageId && refUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={refUrl}
              alt={character.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-white text-[10px] text-zinc-400 dark:bg-zinc-950">
              {autoGenerating ? "Auto-generating..." : "No reference"}
            </div>
          )}
        </div>
        <button
          onClick={onGenerateRef}
          disabled={showingGeneration || loadingReferenceUrl}
          className={`w-full rounded-full px-2 py-1 text-[11px] font-medium disabled:opacity-50 ${
            refStale
              ?
               "border border-amber-400 bg-amber-100 text-amber-900 hover:bg-amber-200 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
              : "border border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
          }`}
        >
          {showingGeneration || loadingReferenceUrl
            ? loadingReferenceUrl
              ? "Loading ref..."
              : "Auto-generating..."
            : refStale
              ?
               "Regenerate to apply edits"
              : character.referenceImageStorageId
                ?
                 "Regenerate ref"
                : "Generate ref"}
        </button>
        {refStale && (
          <p className="w-full break-words rounded-md bg-amber-50 px-2 py-1.5 text-[10px] leading-snug text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
            Edits need a new reference before page art updates.
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={save}
          className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950"
        />
        <div className="relative">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onBlur={save}
            rows={5}
            placeholder="Visual description (hair, clothing, distinctive features)…"
            className="w-full resize-none rounded-md border border-zinc-200 bg-white px-3 py-2 pb-14 pr-3 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 sm:pb-12 sm:pr-28"
          />
          <button
            type="button"
            onClick={onRedraft}
            disabled={drafting}
            className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full border border-amber-200 bg-gradient-to-br from-amber-50 to-rose-50 px-2 py-1 text-[10px] font-medium text-amber-900 hover:from-amber-100 hover:to-rose-100 disabled:opacity-50 dark:border-amber-900/40 dark:from-amber-950/30 dark:to-rose-950/30 dark:text-amber-200"
            title="Rewrite this character's description with AI"
          >
            {drafting ? "Drafting..." : (
              <>
                <SparkleIcon />
                AI rewrite
              </>
            )}
          </button>
          <VoiceMicButton
            position="bottom-right"
            onTranscript={(t) => {
              const next = appendTranscript(description, t);
              setDescription(next);
              update({ id: character._id, name, description: next });
            }}
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onRemove}
            className="text-[11px] text-zinc-500 underline hover:text-red-600 dark:text-zinc-400"
          >
            Remove from book
          </button>
          {error && <p className="text-[10px] text-red-600 dark:text-red-400">{error}</p>}
        </div>
      </div>
    </div>
  );
}
