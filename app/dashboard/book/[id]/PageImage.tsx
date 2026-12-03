"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";

export function PageImage({
  storageId,
  alt,
  dirty = false,
  pageType = "narrative",
  onInfographicClick,
}: {
  storageId: Id<"_storage"> | undefined;
  alt: string;
  dirty?: boolean;
  pageType?: "narrative" | "infographic";
  onInfographicClick?: (position: { x: number; y: number }) => void;
}) {
  const url = useQuery(
    api.files.getUrl,
    storageId ? { storageId } : "skip",
  );

  if (!storageId) {
    return (
      <div className="flex h-full min-h-48 w-full items-center justify-center rounded-md border border-dashed border-zinc-300 text-xs text-zinc-400 dark:border-zinc-700">
        No image yet
      </div>
    );
  }
  if (!url) {
    return (
      <div className="h-full min-h-48 w-full animate-pulse rounded-md bg-zinc-100 dark:bg-zinc-900" />
    );
  }
  return (
    <div className="group relative h-full w-full">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt={alt}
        onClick={(event) => {
          if (!onInfographicClick) return;
          const rect = event.currentTarget.getBoundingClientRect();
          onInfographicClick({
            x: (event.clientX - rect.left) / rect.width,
            y: (event.clientY - rect.top) / rect.height,
          });
        }}
        className="h-full w-full rounded-md object-cover"
      />
      {pageType === "infographic" && (
        <button
          type="button"
          title="Auto-labeled - click to edit labels"
          className="absolute right-2 top-2 rounded-full border border-amber-200 bg-amber-50/95 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-900 opacity-0 shadow-sm transition group-hover:opacity-100"
        >
          Infographic
        </button>
      )}
      {dirty && (
        <div className="absolute inset-x-2 bottom-2 rounded-md bg-amber-50/95 px-2 py-1 text-center text-[11px] font-medium text-amber-900 shadow-sm ring-1 ring-amber-200">
          Image out of date - regenerate
        </div>
      )}
    </div>
  );
}
