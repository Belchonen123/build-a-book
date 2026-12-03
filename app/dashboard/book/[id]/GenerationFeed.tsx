"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Doc, Id } from "@/convex/_generated/dataModel";

const TIPS = [
  "Tip - You can edit any page after generation; every field auto-saves.",
  "Tip - Characters with specific outfits stay consistent across pages.",
  "Tip - Tap Edit prompt on any page to refine its illustration.",
  "Tip - Series mode reuses character refs across every book.",
  "Tip - KDP requires 0.125\" bleed on every side; we add it for you.",
  "Tip - A bad reference image is worse than no reference. Always review refs.",
  "Tip - 13-16 uses teen/YA pacing. 9-12 uses middle-grade voice.",
  "Tip - You can swap your cover model between Nano Banana Pro and GPT-image-1.",
  "Tip - Trim, page count, and bleed are wired up to KDP's exact spec.",
  "Tip - Hit Regenerate on any page to roll a new illustration.",
  "Tip - The Preview button shows a live book-flip of your draft.",
  "Tip - The KDP panel writes your back-cover description and author bio.",
  "Tip - Front cover downloads as PNG. KDP Cover Creator handles the spine.",
  "Tip - Re-roll image prompts after editing a character to update every page.",
  "Tip - Series characters are fed verbatim to the image model; be specific.",
  "Tip - Generation usually takes 2-3 minutes depending on page count.",
];

function cleanFeedText(text: string): string {
  return text
    .replaceAll("â€¦", "...")
    .replaceAll("…", "...")
    .replaceAll("â€”", "-")
    .replaceAll("â€“", "-")
    .replaceAll("—", "-")
    .replaceAll("–", "-")
    .replaceAll("â†’", "->")
    .replaceAll("→", "->")
    .replaceAll("âœ¦", "*")
    .replaceAll("✦", "*")
    .replace(/\s+/g, " ")
    .trim();
}

export function GenerationFeed({ bookId }: { bookId: Id<"books"> }) {
  const job = useQuery(api.jobs.latestForBook, { bookId });
  const [tipIndex, setTipIndex] = useState(0);

  useEffect(() => {
    const t = setInterval(() => {
      setTipIndex((i) => (i + 1) % TIPS.length);
    }, 3500);
    return () => clearInterval(t);
  }, []);

  if (!job || job.status !== "running") return null;

  return <FeedCard job={job} tip={TIPS[tipIndex]} />;
}

function FeedCard({
  job,
  tip,
}: {
  job: Doc<"jobs">;
  tip: string;
}) {
  const messages = job.messages ?? [];
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length]);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-zinc-200 bg-white p-6 shadow-xl shadow-zinc-900/5 dark:border-zinc-800 dark:bg-zinc-950 sm:p-8">
      <div className="pointer-events-none absolute inset-0 -z-10 glow-amber opacity-50" />
      <div className="pointer-events-none absolute inset-0 -z-10 marketing-grid opacity-40" />

      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 via-rose-500 to-indigo-500">
              <span className="absolute inset-0 animate-ping rounded-full bg-amber-400/40" />
              <svg
                className="relative h-4 w-4 animate-spin text-white"
                viewBox="0 0 24 24"
                fill="none"
              >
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
            </span>
            <div className="flex flex-col">
              <span className="font-display text-lg font-semibold leading-tight tracking-tight">
                {job.jobType === "images"
                  ? "Generating page art"
                  : job.jobType === "pdf"
                    ? "Building files"
                    : "Writing your story"}
              </span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                Live progress - usually 2-3 minutes
              </span>
            </div>
          </div>
          <span className="font-display text-3xl font-semibold tabular-nums">
            {job.progress}%
          </span>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-900">
          <div
            className="h-full bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 transition-all duration-500"
            style={{ width: `${Math.max(2, job.progress)}%` }}
          />
        </div>

        <div
          ref={scrollRef}
          className="flex max-h-[260px] flex-col gap-2 overflow-y-auto rounded-2xl bg-zinc-50/60 p-4 dark:bg-zinc-900/40"
        >
          {messages.length === 0 ? (
            <FeedLine text="Warming up..." pulse />
          ) : (
            messages.map((m, i) => {
              const isLast = i === messages.length - 1;
              return (
                <FeedLine
                  key={`${i}-${m}`}
                  text={cleanFeedText(m)}
                  pulse={isLast}
                />
              );
            })
          )}
        </div>

        <div className="flex items-center gap-2 rounded-full bg-zinc-50 px-3 py-2 dark:bg-zinc-900">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            *
          </span>
          <span
            key={tip}
            className="text-xs text-zinc-700 dark:text-zinc-300"
            style={{
              animation: "fadeIn 0.6s ease",
            }}
          >
            {cleanFeedText(tip)}
          </span>
        </div>
      </div>

      <style jsx>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(2px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}

function FeedLine({ text, pulse }: { text: string; pulse: boolean }) {
  return (
    <div className="flex items-start gap-2.5 text-sm">
      <span
        className={`mt-1.5 flex h-1.5 w-1.5 shrink-0 rounded-full ${
          pulse ? "bg-amber-500" : "bg-zinc-300 dark:bg-zinc-700"
        }`}
      >
        {pulse && (
          <span className="absolute h-1.5 w-1.5 animate-ping rounded-full bg-amber-500/80" />
        )}
      </span>
      <span
        className={`flex-1 ${
          pulse
            ?
             "text-zinc-900 dark:text-zinc-50"
            : "text-zinc-600 dark:text-zinc-400"
        }`}
        style={{ animation: "feedIn 0.4s ease" }}
      >
        {text}
      </span>
      <style jsx>{`
        @keyframes feedIn {
          from {
            opacity: 0;
            transform: translateY(2px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}
