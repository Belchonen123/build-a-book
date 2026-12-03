"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAction, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { TagInput } from "./TagInput";
import {
  VoiceMicButton,
  appendTranscript,
} from "@/app/components/VoiceMicButton";
import { CharacterReferenceUpload } from "@/app/components/CharacterReferenceUpload";

const ART_STYLES = [
  "",
  "Watercolor",
  "Cartoon",
  "Storybook Classic",
  "Pencil Sketch",
  "Pixar-style 3D",
] as const;

const AGE_RANGES = ["", "3–5", "6–8", "9–12", "13-16"] as const;

export default function NewSeriesPage() {
  const router = useRouter();
  const generate = useAction(api.seriesGen.generateFromSeed);
  const generateUploadUrl = useMutation(api.files.generateUploadUrl);

  const [premise, setPremise] = useState("");
  const [locations, setLocations] = useState<string[]>([]);
  const [objects, setObjects] = useState<string[]>([]);
  const [themes, setThemes] = useState<string[]>([]);
  const [ageRange, setAgeRange] = useState<string>("");
  const [artStyle, setArtStyle] = useState<string>("");
  const [nameHint, setNameHint] = useState("");
  const [characterFile, setCharacterFile] = useState<File | null>(null);
  const [characterName, setCharacterName] = useState("");
  const [characterDescription, setCharacterDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (
        characterFile &&
        (!characterName.trim() || !characterDescription.trim())
      ) {
        throw new Error("Add a character name and visual description for the uploaded picture.");
      }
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
      const { seriesId } = await generate({
        premise: premise.trim(),
        nameHint: nameHint.trim() || undefined,
        locations,
        recurringObjects: objects,
        themes,
        ageRange: ageRange || undefined,
        artStyleHint: artStyle || undefined,
        uploadedCharacter:
          referenceImageStorageId && characterName.trim() && characterDescription.trim()
            ? {
                name: characterName.trim(),
                description: characterDescription.trim(),
                referenceImageStorageId,
              }
            : undefined,
      });
      router.push(`/dashboard/series/${seriesId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
      setBusy(false);
    }
  }

  return (
    <main className="relative flex flex-1 flex-col">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px] glow-amber opacity-60" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px] marketing-grid opacity-40" />

      <div className="relative mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:gap-10 sm:py-16">
        <header className="flex flex-col gap-3 text-center">
          <span className="self-center rounded-full border border-zinc-200 bg-white/70 px-3 py-1 text-xs font-medium text-zinc-700 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/70 dark:text-zinc-300">
            New series
          </span>
          <h1 className="font-display text-balance text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Tell us about your series. <br className="hidden sm:block" />
            <span className="bg-gradient-to-br from-amber-500 via-rose-500 to-indigo-500 bg-clip-text text-transparent italic">
              AI handles the rest.
            </span>
          </h1>
          <p className="text-sm text-zinc-600 sm:text-base dark:text-zinc-400">
            One paragraph is enough. We&apos;ll generate the title, the
            description, the cast, and the art style - all editable.
          </p>
        </header>

        <form
          onSubmit={onSubmit}
          className="flex flex-col gap-5 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xl shadow-zinc-900/5 dark:border-zinc-800 dark:bg-zinc-950 sm:gap-6 sm:rounded-3xl sm:p-8"
        >
          {/* Premise - the only required field */}
          <div className="flex flex-col gap-2">
            <label htmlFor="premise" className="text-sm font-medium">
              Premise <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <textarea
                id="premise"
                required
                rows={6}
                value={premise}
                onChange={(e) => setPremise(e.target.value)}
                placeholder={`A few sentences about the world, the characters, what each book might explore. Example:\n\nA brother and sister discover their grandmother's lighthouse hides a different magical realm behind every door - every book is a new doorway, with the same kids and the same loyal dog along for the ride.`}
                className="w-full resize-none rounded-md border border-zinc-300 bg-white px-3 py-3 pr-16 text-sm leading-relaxed focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 sm:pr-24"
              />
              <VoiceMicButton
                position="bottom-right"
                onTranscript={(t) => setPremise((v) => appendTranscript(v, t))}
              />
            </div>
          </div>

          {/* Optional details - collapsible feel via section */}
          <div className="flex flex-col gap-5 rounded-2xl bg-zinc-50/60 p-5 dark:bg-zinc-900/40">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500 dark:text-zinc-400">
              Optional details - the more you give, the more on-target the blueprint
            </span>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Title hint (optional)
                </label>
                <input
                  value={nameHint}
                  onChange={(e) => setNameHint(e.target.value)}
                  placeholder="Leave blank - we'll write one"
                  className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Audience age range
                </label>
                <select
                  value={ageRange}
                  onChange={(e) => setAgeRange(e.target.value)}
                  className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                >
                  {AGE_RANGES.map((a) => (
                    <option key={a} value={a}>
                      {a || "Let AI pick"}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Art style
              </label>
              <select
                value={artStyle}
                onChange={(e) => setArtStyle(e.target.value)}
                className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              >
                {ART_STYLES.map((s) => (
                  <option key={s} value={s}>
                    {s || "Let AI pick"}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Recurring character picture
                </span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  Upload a main character once. Every book in the series will reuse this reference.
                </span>
              </div>
              <CharacterReferenceUpload
                file={characterFile}
                onFileChange={setCharacterFile}
                compact
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  value={characterName}
                  onChange={(e) => setCharacterName(e.target.value)}
                  placeholder="Character name"
                  className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950"
                />
                <input
                  value={characterDescription}
                  onChange={(e) => setCharacterDescription(e.target.value)}
                  placeholder="Visual description: hair, outfit, features..."
                  className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Recurring locations
              </label>
              <TagInput
                values={locations}
                onChange={setLocations}
                placeholder="lighthouse, treehouse, Grandma's attic... (comma to add)"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Recurring objects
              </label>
              <TagInput
                values={objects}
                onChange={setObjects}
                placeholder="brass compass, family dog, magic crayon..."
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Themes / values
              </label>
              <TagInput
                values={themes}
                onChange={setThemes}
                placeholder="courage, curiosity, gentleness, problem-solving..."
              />
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => router.back()}
              className="w-full rounded-full border border-zinc-300 px-5 py-3 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900 sm:w-auto sm:py-2.5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || !premise.trim()}
              className="group inline-flex w-full items-center justify-center gap-2 rounded-full bg-zinc-900 px-6 py-3 text-sm font-medium text-white shadow-lg shadow-zinc-900/20 transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:shadow-zinc-50/20 sm:w-auto sm:py-2.5"
            >
              {busy ? (
                <span className="flex items-center gap-2">
                  <svg
                    className="h-4 w-4 animate-spin"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <circle
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeOpacity="0.25"
                      strokeWidth="3"
                    />
                    <path
                      d="M22 12a10 10 0 0 1-10 10"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  </svg>
                  Generating blueprint...
                </span>
              ) : (
                <>
                  Generate series
                  <span className="transition group-hover:translate-x-0.5">-&gt;</span>
                </>
              )}
            </button>
          </div>
        </form>

        <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
          You can edit, add to, or regenerate everything once the blueprint is in.
        </p>
      </div>
    </main>
  );
}
