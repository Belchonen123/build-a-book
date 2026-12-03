"use client";

import { useEffect, useRef, useState } from "react";

export function Hint({
  children,
  label = "",
  side = "right",
}: {
  children: React.ReactNode;
  label?: string;
  side?: "left" | "right" | "top" | "bottom";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  const popoverPos =
    side === "left"
      ? "right-full mr-2 top-1/2 -translate-y-1/2"
      : side === "top"
        ? "bottom-full mb-2 left-1/2 -translate-x-1/2"
        : side === "bottom"
          ? "top-full mt-2 left-1/2 -translate-x-1/2"
          : "left-full ml-2 top-1/2 -translate-y-1/2";

  return (
    <span ref={ref} className="relative inline-flex">
      <button
        type="button"
        aria-label="More info"
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-zinc-200 text-[10px] font-semibold text-zinc-600 transition hover:bg-zinc-900 hover:text-white dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-50 dark:hover:text-zinc-900"
      >
        {label}
      </button>
      {open && (
        <span
          role="tooltip"
          className={`absolute z-50 w-64 rounded-xl border border-zinc-200 bg-white p-3 text-xs leading-relaxed text-zinc-700 shadow-xl shadow-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 ${popoverPos}`}
        >
          {children}
        </span>
      )}
    </span>
  );
}
