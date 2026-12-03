"use client";

import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Doc, Id } from "@/convex/_generated/dataModel";

// react-pageflip uses class components + DOM measurement â†’ ssr:false
const HTMLFlipBook = dynamic(() => import("react-pageflip"), { ssr: false }) as any;

function aspectFor(trimSize: string): { w: number; h: number } {
  if (trimSize === "8x10") return { w: 4, h: 5 };
  if (trimSize === "8.5x11") return { w: 17, h: 22 };
  return { w: 1, h: 1 };
}

const SOFT_PALETTE = "bg-[#fdfaf3] text-zinc-900 dark:bg-zinc-100";

const Sheet = forwardRef<HTMLDivElement, { children: React.ReactNode }>(
  function Sheet({ children }, ref) {
    return (
      <div
        ref={ref}
        className={`flex h-full w-full flex-col overflow-hidden ${SOFT_PALETTE}`}
      >
        {children}
      </div>
    );
  },
);

function StoredImg({
  storageId,
  alt,
  fit = "cover",
}: {
  storageId: Id<"_storage">;
  alt: string;
  fit?: "cover" | "contain";
}) {
  const url = useQuery(api.files.getUrl, { storageId });
  if (!url) {
    return <div className="flex h-full w-full animate-pulse bg-zinc-200" />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      src={url}
      alt={alt}
      className={`h-full w-full ${fit === "contain" ? "object-contain" : "object-cover"}`}
    />
  );
}

function storyBeatGroups<T>(pages: T[], storySlots: number): T[][] {
  const pairs = Math.max(1, Math.floor(storySlots / 2));
  const groupCount = Math.min(pairs, Math.max(1, pages.length));
  const groups: T[][] = [];
  for (let i = 0; i < groupCount; i++) {
    const start = Math.floor((i * pages.length) / groupCount);
    const end = Math.floor(((i + 1) * pages.length) / groupCount);
    groups.push(pages.slice(start, Math.max(start + 1, end)));
  }
  return groups;
}

function storyParagraphs(text: string): string[] {
  const explicit = text
    .split(/\n\s*\n/g)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (explicit.length > 1) return explicit;

  const sentences = text
    .replace(/\s+/g, " ")
    .trim()
    .match(/[^.!?]+[.!?]+["']?|[^.!?]+$/g)
    ?.map((s) => s.trim())
    .filter(Boolean);
  if (!sentences || sentences.length <= 2) return explicit.length ? explicit : [text.trim()];

  const paragraphs: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    const candidate = current ? `${current} ${sentence}` : sentence;
    if (candidate.length > 250 && current) {
      paragraphs.push(current);
      current = sentence;
    } else {
      current = candidate;
    }
  }
  if (current) paragraphs.push(current);
  return paragraphs;
}

function initialStoryFontSize(textLength: number) {
  if (textLength > 1500) return 10;
  if (textLength > 1150) return 11;
  if (textLength > 850) return 13;
  if (textLength > 600) return 16;
  return 22;
}

function storyLineHeight(fontSize: number) {
  if (fontSize <= 7) return 1;
  if (fontSize <= 10) return 1.06;
  return 1.14;
}

function storyParagraphGap(fontSize: number, textLength: number) {
  if (fontSize <= 7) return "0.16em";
  if (fontSize <= 10) return "0.28em";
  return textLength > 850 ? "0.38em" : "0.56em";
}

function TextPage({ text, beatNumber }: { text: string; beatNumber: number }) {
  void beatNumber;
  const paragraphs = storyParagraphs(text);
  const textRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = textRef.current;
    if (!el) return;

    let frame = 0;
    const fitText = () => {
      if (el.clientHeight < 20 || el.clientWidth < 20) return;
      const max = initialStoryFontSize(text.length);
      const min = 4.5;

      const applySize = (fontSize: number) => {
        el.style.fontSize = `${fontSize}px`;
        el.style.lineHeight = String(storyLineHeight(fontSize));
        el.style.gap = storyParagraphGap(fontSize, text.length);
      };

      const fits = () =>
        el.scrollHeight <= el.clientHeight + 1 &&
        el.scrollWidth <= el.clientWidth + 1;

      applySize(max);
      if (fits()) return;

      let low = min;
      let high = max;
      for (let i = 0; i < 14; i++) {
        const mid = (low + high) / 2;
        applySize(mid);
        if (fits()) {
          low = mid;
        } else {
          high = mid;
        }
      }
      applySize(low);
    };

    const scheduleFit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fitText);
    };

    scheduleFit();
    const timers = [80, 240, 600, 1200].map((delay) =>
      window.setTimeout(scheduleFit, delay),
    );
    document.fonts?.ready.then(scheduleFit).catch(() => {});
    const observer = new ResizeObserver(scheduleFit);
    observer.observe(el);
    if (el.parentElement) observer.observe(el.parentElement);
    const visibilityObserver = new IntersectionObserver(scheduleFit, {
      threshold: [0, 0.25, 0.5, 1],
    });
    visibilityObserver.observe(el);
    window.addEventListener("resize", scheduleFit);

    return () => {
      cancelAnimationFrame(frame);
      timers.forEach((timer) => window.clearTimeout(timer));
      observer.disconnect();
      visibilityObserver.disconnect();
      window.removeEventListener("resize", scheduleFit);
    };
  }, [text]);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#fff8eb] p-[4%]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_12%,rgba(251,191,36,0.20),transparent_30%),radial-gradient(circle_at_90%_86%,rgba(99,102,241,0.10),transparent_34%)]" />
      <div className="relative flex h-full flex-col overflow-hidden rounded-[1.2rem] border border-amber-200/70 bg-white/82 px-[6%] py-[5%] shadow-inner">
        <span className="mb-[3%] h-px w-full bg-amber-300/70" />
        <div
          ref={textRef}
          className="flex min-h-0 flex-1 flex-col justify-start overflow-hidden font-serif text-zinc-950"
          style={{
            fontSize: `${initialStoryFontSize(text.length)}px`,
            lineHeight: storyLineHeight(initialStoryFontSize(text.length)),
          }}
        >
          {paragraphs.map((paragraph, index) => (
            <p
              key={index}
              className={
                index === 0 && text.length < 650
                  ? "w-full first-letter:float-left first-letter:mr-2 first-letter:font-display first-letter:text-[2.9em] first-letter:font-semibold first-letter:leading-[0.88] first-letter:text-amber-700"
                  : "w-full text-balance"
              }
            >
              {paragraph}
            </p>
          ))}
        </div>
        <span className="mt-[3%] h-px w-full bg-amber-200/80" />
      </div>
    </div>
  );
}

function ImagePage({
  page,
  beatNumber,
}: {
  page: Doc<"pages"> | undefined;
  beatNumber: number;
}) {
  return (
    <div className="flex h-full w-full items-center justify-center bg-white p-[4%]">
      {page?.imageStorageId ? (
        <StoredImg
          storageId={page.imageStorageId}
          alt={`Illustration ${beatNumber}`}
          fit="contain"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-zinc-50 text-xs text-zinc-500">
          No image yet
        </div>
      )}
    </div>
  );
}

export function PreviewClient({ bookId }: { bookId: Id<"books"> }) {
  const book = useQuery(api.books.get, { id: bookId });
  const pages = useQuery(api.pages.listForBook, { bookId });

  const [size, setSize] = useState({ w: 480, h: 480 });

  useEffect(() => {
    function recalc() {
      if (!book) return;
      const aspect = aspectFor(book.trimSize);
      const isMobile = window.innerWidth < 768;
      const padding = 32;
      const navH = 56;
      const availH = window.innerHeight - navH - padding * 2 - 80;
      // On desktop two pages are visible; allocate per-page width as half.
      const widthBudget = isMobile
        ? window.innerWidth - padding * 2
        : (window.innerWidth - padding * 2) / 2;
      let pageW = Math.min(widthBudget, 600);
      let pageH = (pageW * aspect.h) / aspect.w;
      if (pageH > availH) {
        pageH = availH;
        pageW = (pageH * aspect.w) / aspect.h;
      }
      setSize({ w: Math.floor(pageW), h: Math.floor(pageH) });
    }
    recalc();
    window.addEventListener("resize", recalc);
    return () => window.removeEventListener("resize", recalc);
  }, [book]);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" || !pages) return;
    for (const page of pages) {
      const typedPage = page as Doc<"pages"> & {
        pageType?: string;
        baseImageStorageId?: Id<"_storage">;
      };
      if (typedPage.pageType === "infographic" && !typedPage.baseImageStorageId) {
        console.warn(
          `Infographic page ${page.pageNumber} is missing baseImageStorageId.`,
        );
      }
    }
  }, [pages]);

  const sheets = useMemo(() => {
    if (!book || !pages) return null;
    const sortedPages = [...pages].sort((a, b) => a.pageNumber - b.pageNumber);
    const author = book.authorName?.trim() || "Anonymous";
    const dedication = book.dedication?.trim() || "For my favorite reader.";
    const year = new Date().getFullYear();

    const elements: React.ReactNode[] = [];

    // Printed-book preview: front cover opens to a blank inside cover, then
    // the interior title page. The downloadable KDP interior remains separate.
    elements.push(
      <Sheet key="cover">
        {book.coverStorageId ? (
          <StoredImg storageId={book.coverStorageId} alt="Front cover" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <span className="text-xs uppercase tracking-wider text-zinc-500">
              Cover not generated yet
            </span>
            <h1 className="text-3xl font-bold tracking-tight">
              {book.title || "Untitled"}
            </h1>
            <p className="text-sm text-zinc-600">by {author}</p>
          </div>
        )}
      </Sheet>,
    );

    // Blank inside cover. With showCover=true this lands on the left side of
    // the first open spread, keeping the title page on the right.
    elements.push(
      <Sheet key="inside-cover-blank">
        <div className="flex flex-1 bg-[#fdfaf3]" />
      </Sheet>,
    );

    // Title page
    elements.push(
      <Sheet key="title">
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
          <h1 className="text-3xl font-bold leading-tight">
            {book.title || "Untitled"}
          </h1>
          <p className="text-base text-zinc-600">by {author}</p>
        </div>
      </Sheet>,
    );

    // Copyright
    elements.push(
      <Sheet key="copyright">
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center text-xs text-zinc-700">
          <p>Â© {year} {author}. All rights reserved.</p>
          <p>
            No part of this book may be reproduced or used in any manner without
            the prior written permission of the copyright owner.
          </p>
          <p>Illustrations created with AI assistance.</p>
        </div>
      </Sheet>,
    );

    // Dedication
    elements.push(
      <Sheet key="dedication">
        <div className="flex flex-1 items-center justify-center p-10 text-center">
          <p className="text-lg italic text-zinc-700">{dedication}</p>
        </div>
      </Sheet>,
    );

    // Story pages: cover + blank + 3 front-matter pages means the first story
    // text page lands on the left and its matching image lands on the right.
    const groups = storyBeatGroups(sortedPages, book.pageCount);
    for (let i = 0; i < groups.length; i++) {
      const group = groups[i];
      const text = group.map((p) => p.text).join("\n\n");
      const imageSource =
        [...group].reverse().find((p) => p.imageStorageId) ?? group[0];
      elements.push(
        <Sheet key={`beat-${i + 1}-text`}>
          <TextPage text={text} beatNumber={i + 1} />
        </Sheet>,
      );
      elements.push(
        <Sheet key={`beat-${i + 1}-image`}>
          <ImagePage page={imageSource} beatNumber={i + 1} />
        </Sheet>,
      );
    }
    // Pad to even count by adding "The End" + blank if odd, so the spread closes cleanly
    if (elements.length % 2 === 1) {
      elements.push(
        <Sheet key="the-end">
          <div className="flex flex-1 items-center justify-center p-8">
            <span className="text-3xl font-bold tracking-tight">The End</span>
          </div>
        </Sheet>,
      );
    }

    return elements;
  }, [book, pages]);

  if (!book || !pages || sheets === null) {
    return (
      <div className="flex flex-1 items-center justify-center p-8 text-sm text-zinc-500">
        Loading previewâ€¦
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4 sm:p-6">
      <HTMLFlipBook
        width={size.w}
        height={size.h}
        size="stretch"
        minWidth={240}
        maxWidth={800}
        minHeight={240}
        maxHeight={1100}
        showCover={true}
        mobileScrollSupport={true}
        usePortrait={true}
        flippingTime={600}
        drawShadow={true}
        className="shadow-2xl"
      >
        {sheets}
      </HTMLFlipBook>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        Tap or swipe to turn the page - printed-book preview
      </p>
    </div>
  );
}

