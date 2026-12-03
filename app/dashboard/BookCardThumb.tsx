"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";

export function BookCardThumb({
  storageId,
  title,
  fallback,
}: {
  storageId?: Id<"_storage">;
  title: string;
  fallback?: React.ReactNode;
}) {
  const url = useQuery(
    api.files.getUrl,
    storageId ? { storageId } : "skip",
  );

  if (storageId && url) {
    return (
      <div className="absolute inset-0 bg-gradient-to-br from-amber-50 via-rose-50 to-indigo-50 dark:from-zinc-900 dark:via-zinc-900 dark:to-zinc-900">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={title}
          className="absolute inset-0 h-full w-full object-contain"
        />
      </div>
    );
  }
  if (storageId && !url) {
    return (
      <div className="absolute inset-0 animate-pulse bg-zinc-200 dark:bg-zinc-800" />
    );
  }
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-amber-100 via-rose-100 to-indigo-100 p-4 text-center dark:from-amber-950/40 dark:via-rose-950/40 dark:to-indigo-950/40">
      {fallback ?? (
        <span className="font-display text-xl font-semibold leading-tight text-zinc-700 dark:text-zinc-300">
          {title || "Untitled"}
        </span>
      )}
    </div>
  );
}
