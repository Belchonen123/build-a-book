"use client";

import { ImagePlus, X } from "lucide-react";
import { useEffect, useMemo } from "react";

type Props = {
  file?: File | null;
  onFileChange: (file: File | null) => void;
  label?: string;
  helper?: string;
  compact?: boolean;
  disabled?: boolean;
};

export function CharacterReferenceUpload({
  file,
  onFileChange,
  label = "Character picture",
  helper = "Upload a clear front-facing picture. This becomes the character reference used for generated art.",
  compact = false,
  disabled = false,
}: Props) {
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  return (
    <div className="flex w-full flex-col gap-2">
      <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
        {label}
      </span>
      <label
        className={`group relative flex cursor-pointer rounded-md border border-dashed border-zinc-300 bg-zinc-50/70 transition hover:border-zinc-500 hover:bg-white dark:border-zinc-700 dark:bg-zinc-900/50 dark:hover:border-zinc-500 dark:hover:bg-zinc-900 ${
          disabled ? "pointer-events-none opacity-50" : ""
        } ${
          compact
            ? "min-h-0 w-full flex-col items-center gap-2 p-2 text-center"
            : "min-h-28 items-center gap-3 p-3"
        }`}
      >
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          disabled={disabled}
          onChange={(e) => onFileChange(e.currentTarget.files?.[0] ?? null)}
        />
        <div
          className={`shrink-0 overflow-hidden rounded-md border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 ${
            compact ? "h-12 w-full" : "h-20 w-20"
          }`}
        >
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt="Uploaded character preview"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-zinc-400">
              <ImagePlus className={compact ? "h-5 w-5" : "h-7 w-7"} />
            </div>
          )}
        </div>
        <span
          className={`flex min-w-0 flex-1 flex-col gap-0.5 ${
            compact ? "w-full items-center" : ""
          }`}
        >
          <span
            className={
              compact
                ?
                 "max-w-full break-words text-[11px] font-medium leading-tight"
                : "truncate text-sm font-medium"
            }
          >
            {file ? file.name : "Choose image"}
          </span>
          <span
            className={
              compact
                ?
                 "max-w-full break-words text-[10px] leading-snug text-zinc-500 dark:text-zinc-400"
                : "text-xs leading-snug text-zinc-500 dark:text-zinc-400"
            }
          >
            {helper}
          </span>
        </span>
        {file && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onFileChange(null);
            }}
            className="rounded-full border border-zinc-300 bg-white p-1 text-zinc-500 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:hover:text-zinc-50"
            aria-label="Remove uploaded image"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </label>
    </div>
  );
}
