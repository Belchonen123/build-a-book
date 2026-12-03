"use client";

import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

export function VoiceMicButton({
  onTranscript,
  className = "",
  position = "bottom-right",
  size = "sm",
}: {
  /** Called with each chunk of finalized speech. Append it to your current value. */
  onTranscript: (text: string) => void;
  className?: string;
  position?: "top-right" | "bottom-right" | "inline";
  size?: "sm" | "md";
}) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<any>(null);

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    setSupported(!!SR);
  }, []);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {}
    };
  }, []);

  function start() {
    setError(null);
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = navigator.language?.startsWith("en") ? navigator.language : "en-US";
    rec.onresult = (e: any) => {
      let finalText = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) {
          finalText += e.results[i][0].transcript;
        }
      }
      if (finalText.trim()) onTranscript(finalText.trim());
    };
    rec.onerror = (e: any) => {
      const msg =
        e.error === "not-allowed"
          ? "Microphone permission denied"
          : e.error === "no-speech"
            ? "Didn't catch that - try again"
            : `Voice error: ${e.error || "unknown"}`;
      setError(msg);
      setRecording(false);
    };
    rec.onend = () => setRecording(false);
    try {
      rec.start();
      recRef.current = rec;
      setRecording(true);
    } catch {
      // Already started - ignore
    }
  }

  function stop() {
    try {
      recRef.current?.stop();
    } catch {}
    setRecording(false);
  }

  if (supported === false) return null;

  const positionCls =
    position === "top-right"
      ? "absolute top-2 right-2"
      : position === "bottom-right"
        ? "absolute bottom-2 right-2"
        : "";

  const sizeCls =
    size === "md" ? "px-3 py-1.5 text-xs" : "px-2 py-1 text-[11px]";

  return (
    <div className={`${positionCls} flex flex-col items-end gap-1 ${className ?? ""}`}>
      <button
        type="button"
        onClick={recording ? stop : start}
        disabled={!supported}
        title={recording ? "Stop voice input" : "Speak your idea"}
        className={`inline-flex items-center gap-1.5 rounded-full font-medium transition ${sizeCls} ${
          recording
            ?
             "bg-rose-500 text-white shadow-lg shadow-rose-500/30"
            : "border border-zinc-300 bg-white/90 text-zinc-700 backdrop-blur hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950/90 dark:text-zinc-300 dark:hover:bg-zinc-900"
        }`}
      >
        {recording ? (
          <>
            <span className="relative flex h-2 w-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-white" />
              <span className="relative h-2 w-2 rounded-full bg-white" />
            </span>
            Listening - tap to stop
          </>
        ) : (
          <>
            <MicIcon />
            Voice
          </>
        )}
      </button>
      {error && (
        <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] text-red-600 dark:bg-red-950/30 dark:text-red-400">
          {error}
        </span>
      )}
    </div>
  );
}

function MicIcon() {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10v2a7 7 0 0 0 14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="23" />
      <line x1="8" y1="23" x2="16" y2="23" />
    </svg>
  );
}

/**
 * Helper to merge a transcript into an existing text value with a clean space.
 */
export function appendTranscript(prev: string, chunk: string): string {
  if (!prev.trim()) return chunk;
  const sep =
    /[.!?…]\s*$/.test(prev) || prev.endsWith("\n") ? " " : ". ";
  return prev.trimEnd() + sep + chunk;
}
