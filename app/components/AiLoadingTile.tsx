"use client";

import { useEffect, useState } from "react";

const DEFAULT_MESSAGES = [
  "Starting the request...",
  "Checking the inputs...",
  "Preparing the next step...",
  "Saving progress...",
  "Wrapping up...",
];

const STORY_MESSAGES = [
  "Building the story spine...",
  "Locking character identities...",
  "Drafting page prose...",
  "Checking continuity...",
  "Saving the book...",
];

const PAGE_MESSAGES = [
  "Pulling in character references...",
  "Composing the scene...",
  "Painting the background...",
  "Posing the characters...",
  "Tuning the lighting...",
  "Final brushstrokes...",
];

const COVER_MESSAGES = [
  "Sketching the cover layout...",
  "Painting the hero scene...",
  "Tuning colors for shelf appeal...",
  "Polishing the finish...",
];

const CHARACTER_MESSAGES = [
  "Reading the character description...",
  "Building the identity reference...",
  "Checking pose and outfit consistency...",
  "Saving the reference...",
];

const PDF_MESSAGES = [
  "Collecting finished pages...",
  "Laying out front matter...",
  "Building the KDP interior...",
  "Saving the PDF...",
];

const INFOGRAPHIC_MESSAGES = [
  "Painting the scene...",
  "Looking for the parts to label...",
  "Placing the arrows...",
  "Compositing the final image...",
];

export const AI_TILE_MESSAGE_PRESETS = {
  default: DEFAULT_MESSAGES,
  story: STORY_MESSAGES,
  page: PAGE_MESSAGES,
  cover: COVER_MESSAGES,
  character: CHARACTER_MESSAGES,
  pdf: PDF_MESSAGES,
  infographic: INFOGRAPHIC_MESSAGES,
};

type AiLoadingVariant = keyof typeof AI_TILE_MESSAGE_PRESETS;

export function AiLoadingTile({
  rounded = "rounded-md",
  variant = "default",
  intervalMs = 5000,
  showShimmer = true,
  currentStep,
  provider,
}: {
  rounded?: string;
  variant?: AiLoadingVariant;
  intervalMs?: number;
  showShimmer?: boolean;
  currentStep?: string;
  provider?: string;
}) {
  const messages = AI_TILE_MESSAGE_PRESETS[variant];
  const safeIntervalMs = Math.max(5000, intervalMs);
  const [i, setI] = useState(0);

  useEffect(() => {
    if (currentStep) return;
    const t = setInterval(() => {
      setI((x) => (x + 1) % messages.length);
    }, safeIntervalMs);
    return () => clearInterval(t);
  }, [currentStep, messages, safeIntervalMs]);

  const message = currentStep || messages[i];

  return (
    <div
      className={`relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-amber-50 via-rose-50 to-indigo-50 dark:from-amber-950/30 dark:via-rose-950/30 dark:to-indigo-950/30 ${rounded}`}
    >
      {showShimmer && (
        <div
          className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/40 to-transparent dark:via-white/10"
          style={{ animation: "shimmer 1.6s linear infinite" }}
        />
      )}

      <div className="relative flex flex-col items-center gap-3 px-3 text-center">
        <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 via-rose-500 to-indigo-500 shadow-lg shadow-rose-500/20">
          <span className="absolute inset-0 animate-ping rounded-full bg-amber-400/40" />
          <svg
            className="relative h-5 w-5 animate-spin text-white"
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
        <span
          key={i}
          className="text-[11px] font-medium leading-snug text-zinc-700 dark:text-zinc-200"
          style={{ animation: "fadeUp 0.5s ease" }}
        >
          {provider ? `${message} (${provider})` : message}
        </span>
      </div>

      <style jsx>{`
        @keyframes shimmer {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(400%);
          }
        }
        @keyframes fadeUp {
          from {
            opacity: 0;
            transform: translateY(4px);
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
