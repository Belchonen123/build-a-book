"use client";

import { useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Doc, Id } from "@/convex/_generated/dataModel";
import { AiLoadingTile } from "@/app/components/AiLoadingTile";
import {
  VoiceMicButton,
  appendTranscript,
} from "@/app/components/VoiceMicButton";
import { CharacterReferenceUpload } from "@/app/components/CharacterReferenceUpload";

function SparkleIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 2l1.8 5.4L19 9l-5.2 1.6L12 16l-1.8-5.4L5 9l5.2-1.6L12 2zm6.5 11l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9.9-2.6zM5 14l.6 1.7 1.7.6-1.7.6L5 18.6l-.6-1.7-1.7-.6 1.7-.6L5 14z" />
    </svg>
  );
}

export function SeriesCharacters({ seriesId }: { seriesId: Id<"series"> }) {
  const characters = useQuery(api.series.listCharacters, { seriesId }) as
    | Doc<"seriesCharacters">[]
    | undefined;
  const addCharacter = useMutation(api.series.addCharacter);
  const generateUploadUrl = useMutation(api.files.generateUploadUrl);
  const repairDanglingReferences = useMutation(api.series.repairDanglingReferences);
  const draftCharacter = useAction(api.charGen.draftSeriesCharacter);

  const [busy, setBusy] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [name, setName] = useState("");
  const [hint, setHint] = useState("");
  const [description, setDescription] = useState("");
  const [characterFile, setCharacterFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [repairMessage, setRepairMessage] = useState<string | null>(null);

  async function onDraft() {
    setError(null);
    setDrafting(true);
    try {
      const result = await draftCharacter({
        seriesId,
        name: name.trim() || undefined,
        hint: hint.trim() || undefined,
      });
      if (!name.trim() && result.name) setName(result.name);
      setDescription(result.description);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setDrafting(false);
    }
  }

  async function onAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      let referenceImageStorageId: Id<"_storage"> | undefined;
      if (characterFile) {
        const uploadUrl = await generateUploadUrl();
        const result = await fetch(uploadUrl, {
          method: "POST",
          headers: { "Content-Type": characterFile.type },
          body: characterFile,
        });
        if (!result.ok) throw new Error("Character image upload failed");
        const json = (await result.json()) as { storageId: Id<"_storage"> };
        referenceImageStorageId = json.storageId;
      }
      await addCharacter({ seriesId, name, description, referenceImageStorageId });
      setName("");
      setHint("");
      setDescription("");
      setCharacterFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-semibold tracking-tight">Cast</h2>
          <button
            type="button"
            onClick={async () => {
              setError(null);
              setRepairMessage(null);
              try {
                const result = await repairDanglingReferences({ seriesId });
                setRepairMessage(
                  result.cleared === 0
                    ? "No broken saved references found."
                    : `Cleared ${result.cleared} broken saved reference${result.cleared === 1 ? "" : "s"}. Regenerate those refs below.`,
                );
              } catch (err) {
                setError(err instanceof Error ? err.message : "Failed");
              }
            }}
            className="rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            Repair missing refs
          </button>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          These characters appear in every book in the series. Their reference
          images are reused across books for identical identity.
        </p>
        {repairMessage && (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
            {repairMessage}
          </p>
        )}
      </div>

      {characters === undefined ? (
        <div className="h-24 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-900" />
      ) : characters.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          No characters yet - add your first below.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {characters.map((c) => (
            <SeriesCharacterRow
              key={c._id}
              character={c}
              seriesId={seriesId}
            />
          ))}
        </div>
      )}

      <form
        onSubmit={onAdd}
        className="flex flex-col gap-3 rounded-2xl border border-dashed border-zinc-300 p-5 dark:border-zinc-700"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium">Add a character</span>
          <button
            type="button"
            onClick={onDraft}
            disabled={drafting}
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-gradient-to-br from-amber-50 to-rose-50 px-3 py-1 text-[11px] font-medium text-amber-900 hover:from-amber-100 hover:to-rose-100 disabled:opacity-50 dark:border-amber-900/40 dark:from-amber-950/30 dark:to-rose-950/30 dark:text-amber-200"
          >
            {drafting ? (
              <>
                <svg className="h-3 w-3 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeOpacity="0.3"
                    strokeWidth="3"
                  />
                  <path
                    d="M22 12a10 10 0 0 1-10 10"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
                Drafting...
              </>
            ) : (
              <>
                <SparkleIcon />
                AI assist
              </>
            )}
          </button>
        </div>

        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name (e.g. Lily)"
          className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950"
        />
        <input
          value={hint}
          onChange={(e) => setHint(e.target.value)}
          placeholder="One-line hint (optional) - e.g. 'frum 9-year-old who loves science'"
          className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950"
        />
        <div className="relative">
          <textarea
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={5}
            placeholder="Visual description (hair, clothing, distinctive features). Hit AI assist above to draft from the name or hint, or use Voice to dictate."
            className="w-full resize-none rounded-md border border-zinc-200 bg-white px-3 py-2 pr-24 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950"
          />
          <VoiceMicButton
            position="bottom-right"
            onTranscript={(t) =>
              setDescription((v) => appendTranscript(v, t))
            }
          />
        </div>
        <CharacterReferenceUpload
          file={characterFile}
          onFileChange={setCharacterFile}
          label="Reference picture"
          helper="Optional. Upload your own picture instead of generating a reference later."
          compact
          disabled={busy}
        />
        {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
        <button
          type="submit"
          disabled={busy || !name.trim() || !description.trim()}
          className="self-end rounded-full bg-zinc-900 px-4 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          {busy ? "Adding..." : "Add character"}
        </button>
      </form>
    </div>
  );
}

function SeriesCharacterRow({
  character,
  seriesId,
}: {
  character: Doc<"seriesCharacters">;
  seriesId: Id<"series">;
}) {
  const update = useMutation(api.series.updateCharacter);
  const remove = useMutation(api.series.removeCharacter);
  const generateUploadUrl = useMutation(api.files.generateUploadUrl);
  const setUploadedRef = useMutation(api.series.setUploadedCharacterReference);
  const generateRef = useAction(api.imageGen.generateSeriesCharacterReference);
  const draftCharacter = useAction(api.charGen.draftSeriesCharacter);

  const [name, setName] = useState(character.name);
  const [description, setDescription] = useState(character.description);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const refFileMissing = !!character.referenceImageStorageId && refUrl === null;
  const refStale =
    !!character.referenceImageStorageId &&
    !refFileMissing &&
    description.trim() !== (character.referenceDescriptionSnapshot ?? "").trim();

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

  async function onUploadRef() {
    if (!uploadFile) return;
    setError(null);
    setUploading(true);
    try {
      if (name !== character.name || description !== character.description) {
        await update({ id: character._id, name, description });
      }
      const uploadUrl = await generateUploadUrl();
      const result = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": uploadFile.type },
        body: uploadFile,
      });
      if (!result.ok) throw new Error("Character image upload failed");
      const json = (await result.json()) as { storageId: Id<"_storage"> };
      await setUploadedRef({
        id: character._id,
        storageId: json.storageId,
        descriptionSnapshot: description,
      });
      setUploadFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setUploading(false);
    }
  }

  async function onRedraft() {
    setError(null);
    setDrafting(true);
    try {
      const result = await draftCharacter({
        seriesId,
        name,
        hint: name && name !== character.name ? name : undefined,
      });
      setDescription(result.description);
      await update({ id: character._id, name, description: result.description });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setDrafting(false);
    }
  }

  async function onRemove() {
    if (!confirm(`Remove ${character.name} from the series`)) return;
    await remove({ id: character._id });
  }

  return (
    <div className="grid grid-cols-1 gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 sm:grid-cols-[140px_1fr]">
      <div className="flex w-full max-w-[220px] flex-col items-start gap-2 justify-self-center sm:max-w-none sm:justify-self-auto">
        <div className="aspect-square w-full overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
          {busy ? (
            <AiLoadingTile rounded="rounded-none" />
          ) : character.referenceImageStorageId && refUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={refUrl}
              alt={character.name}
              className="h-full w-full object-cover"
            />
          ) : refFileMissing ? (
            <div className="flex h-full w-full items-center justify-center bg-amber-50 p-3 text-center text-[10px] leading-snug text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
              Saved ref file missing
            </div>
          ) : (
            <div className="flex h-full w-full items-center justify-center border-dashed bg-white text-[10px] text-zinc-400 dark:bg-zinc-950">
              No reference
            </div>
          )}
        </div>
        <button
          onClick={onGenerateRef}
          disabled={busy || uploading}
          className={`w-full rounded-full px-2 py-1 text-[11px] font-medium disabled:opacity-50 ${
            refStale
              ?
               "border border-amber-400 bg-amber-100 text-amber-900 hover:bg-amber-200 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
              : "border border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
          }`}
        >
          {busy
            ?
             "Generating..."
            : refStale
              ?
               "Regenerate to apply edits"
              : refFileMissing
                ? "Regenerate missing ref"
                : character.referenceImageStorageId
                ?
                 "Regenerate ref"
                : "Generate ref"}
        </button>
        <CharacterReferenceUpload
          file={uploadFile}
          onFileChange={setUploadFile}
          label="Upload ref"
          helper="Use your own picture for this character."
          compact
          disabled={busy || uploading}
        />
        {uploadFile && (
          <button
            type="button"
            onClick={onUploadRef}
            disabled={uploading}
            className="w-full rounded-full border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950 dark:hover:bg-zinc-900"
          >
            {uploading ? "Uploading..." : "Use uploaded ref"}
          </button>
        )}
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
                <SparkleIcon className="h-3 w-3" />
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
        <div className="flex items-center justify-between">
          <button
            onClick={onRemove}
            className="text-[11px] text-zinc-500 underline hover:text-red-600 dark:text-zinc-400"
          >
            Remove from series
          </button>
          {error && <span className="text-[10px] text-red-600 dark:text-red-400">{error}</span>}
        </div>
      </div>
    </div>
  );
}
