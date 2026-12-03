"use node";

import { v } from "convex/values";
import {
  PDFDocument,
  PDFFont,
  PDFPage,
  StandardFonts,
  degrees,
  rgb,
} from "pdf-lib";
import Anthropic from "@anthropic-ai/sdk";
import jpeg from "jpeg-js";
import { PNG } from "pngjs";
import { action, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { requireBookOwner } from "./authz";

const PT_PER_INCH = 72;
const BLEED_IN = 0.125; // KDP requires 0.125" bleed per side
const SAFE_MARGIN_IN = 0.375; // KDP safe area inside trim
type InteriorLayout = "alternating_text_image" | "image_above_text" | "overlay";

function interiorLayoutFor(book: { interiorLayout?: string }): InteriorLayout {
  void book;
  return "alternating_text_image";
}

function trimDimsIn(trimSize: string): { wIn: number; hIn: number } {
  if (trimSize === "8x10") return { wIn: 8, hIn: 10 };
  if (trimSize === "8.5x11") return { wIn: 8.5, hIn: 11 };
  return { wIn: 8.5, hIn: 8.5 };
}

function pageDimsPt(trimSize: string): { wPt: number; hPt: number } {
  const { wIn, hIn } = trimDimsIn(trimSize);
  return {
    wPt: (wIn + 2 * BLEED_IN) * PT_PER_INCH,
    hPt: (hIn + 2 * BLEED_IN) * PT_PER_INCH,
  };
}

/** Declare the trim box on every interior page so KDP knows the outer 0.125"
 * is bleed, not part of the live area. Without this, KDP's previewer reports
 * "image outside margins" for every full-bleed image. */
function applyBoxes(page: PDFPage, trimSize: string) {
  const { wPt, hPt } = pageDimsPt(trimSize);
  const bleedPt = BLEED_IN * PT_PER_INCH;
  const trimW = wPt - 2 * bleedPt;
  const trimH = hPt - 2 * bleedPt;
  page.setMediaBox(0, 0, wPt, hPt);
  page.setBleedBox(0, 0, wPt, hPt);
  page.setTrimBox(bleedPt, bleedPt, trimW, trimH);
}

function safeBoxPt(trimSize: string): {
  x: number;
  y: number;
  w: number;
  h: number;
} {
  const { wPt, hPt } = pageDimsPt(trimSize);
  const inset = (BLEED_IN + SAFE_MARGIN_IN) * PT_PER_INCH; // bleed + safe margin
  return {
    x: inset,
    y: inset,
    w: wPt - 2 * inset,
    h: hPt - 2 * inset,
  };
}

function bodyFontSize(ageRange: string): number {
  if (ageRange.startsWith("3")) return 30;
  if (ageRange.startsWith("6")) return 24;
  if (ageRange.startsWith("13")) return 16;
  return 19;
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawCenteredText(
  page: PDFPage,
  text: string,
  font: PDFFont,
  size: number,
  centerX: number,
  baselineY: number,
) {
  const w = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: centerX - w / 2, y: baselineY, size, font, color: rgb(0, 0, 0) });
}

function drawImageContained(
  page: PDFPage,
  imageEmbed: any,
  box: { x: number; y: number; w: number; h: number },
) {
  const imageWidth = Number(imageEmbed.width || box.w);
  const imageHeight = Number(imageEmbed.height || box.h);
  const scale = Math.min(box.w / imageWidth, box.h / imageHeight);
  const width = imageWidth * scale;
  const height = imageHeight * scale;
  page.drawImage(imageEmbed, {
    x: box.x + (box.w - width) / 2,
    y: box.y + (box.h - height) / 2,
    width,
    height,
  });
}

function drawParagraphText(
  page: PDFPage,
  text: string,
  font: PDFFont,
  box: { x: number; y: number; w: number; h: number },
  options: {
    startSize: number;
    minSize: number;
    color?: ReturnType<typeof rgb>;
    align?: "left" | "center";
  },
) {
  let size = options.startSize;
  let lines = wrapText(text, font, size, box.w);
  while (lines.length * size * 1.32 > box.h && size > options.minSize) {
    size -= 1;
    lines = wrapText(text, font, size, box.w);
  }

  const lineHeight = size * 1.32;
  const blockHeight = lines.length * lineHeight;
  let y = box.y + Math.max(0, (box.h - blockHeight) / 2) + blockHeight - size;
  for (const line of lines) {
    const lineWidth = font.widthOfTextAtSize(line, size);
    page.drawText(line, {
      x: options.align === "center" ? box.x + (box.w - lineWidth) / 2 : box.x,
      y,
      size,
      font,
      color: options.color ?? rgb(0.08, 0.08, 0.08),
    });
    y -= lineHeight;
  }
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
  if (!sentences || sentences.length <= 2) {
    return explicit.length ? explicit : [text.trim()].filter(Boolean);
  }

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

async function embedImageFromStorage(
  ctx: any,
  pdf: PDFDocument,
  storageId: Id<"_storage">,
) {
  const blob = await ctx.storage.get(storageId);
  if (!blob) return null;
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const mimeFromBlob = (blob as any).type as string | undefined;
  // Convex storage exposes Blob; pdf-lib accepts PNG or JPG bytes
  if (mimeFromBlob?.includes("jpeg") || mimeFromBlob?.includes("jpg")) {
    return await pdf.embedJpg(bytes);
  }
  // Try PNG first; fall back to JPG
  try {
    return await pdf.embedPng(bytes);
  } catch {
    return await pdf.embedJpg(bytes);
  }
}

async function embedPrintSizedImageFromStorage(
  ctx: any,
  pdf: PDFDocument,
  storageId: Id<"_storage">,
  trimSize: string,
) {
  const blob = await ctx.storage.get(storageId);
  if (!blob) return null;
  const input = Buffer.from(await blob.arrayBuffer());
  const mimeFromBlob = (blob as any).type as string | undefined;
  if (mimeFromBlob?.includes("jpeg") || mimeFromBlob?.includes("jpg")) {
    return await pdf.embedJpg(input);
  }

  const { wIn, hIn } = trimDimsIn(trimSize);
  const width = Math.round((wIn + 2 * BLEED_IN) * 144);
  const height = Math.round((hIn + 2 * BLEED_IN) * 144);

  try {
    const png = PNG.sync.read(input);
    const data = Buffer.alloc(width * height * 4);
    for (let y = 0; y < height; y++) {
      const srcY = Math.min(png.height - 1, Math.floor((y / height) * png.height));
      for (let x = 0; x < width; x++) {
        const srcX = Math.min(png.width - 1, Math.floor((x / width) * png.width));
        const src = (srcY * png.width + srcX) * 4;
        const dst = (y * width + x) * 4;
        const alpha = png.data[src + 3] / 255;
        data[dst] = Math.round(png.data[src] * alpha + 255 * (1 - alpha));
        data[dst + 1] = Math.round(png.data[src + 1] * alpha + 255 * (1 - alpha));
        data[dst + 2] = Math.round(png.data[src + 2] * alpha + 255 * (1 - alpha));
        data[dst + 3] = 255;
      }
    }
    const encoded = jpeg.encode({ data, width, height }, 80).data;
    return await pdf.embedJpg(encoded);
  } catch {
    return await embedImageFromStorage(ctx, pdf, storageId);
  }
}

function drawTitlePage(
  page: PDFPage,
  trimSize: string,
  title: string,
  author: string,
  fontBold: PDFFont,
  fontRegular: PDFFont,
) {
  const { wPt, hPt } = pageDimsPt(trimSize);
  const safe = safeBoxPt(trimSize);
  const titleSize = 36;
  const authorSize = 18;

  // Wrap within safe width so the title never crosses the margin.
  const titleLines = wrapText(title || "Untitled", fontBold, titleSize, safe.w);
  const lineHeight = titleSize * 1.2;
  const totalHeight = titleLines.length * lineHeight + 24 + authorSize;
  let y = hPt / 2 + totalHeight / 2 - lineHeight;
  for (const line of titleLines) {
    drawCenteredText(page, line, fontBold, titleSize, wPt / 2, y);
    y -= lineHeight;
  }
  y -= 12;
  drawCenteredText(page, `by ${author}`, fontRegular, authorSize, wPt / 2, y);
  void safe; // referenced for clarity
}

function drawCopyrightPage(
  page: PDFPage,
  trimSize: string,
  author: string,
  fontRegular: PDFFont,
) {
  const { wPt } = pageDimsPt(trimSize);
  const safe = safeBoxPt(trimSize);
  const size = 11;
  const year = new Date().getFullYear();
  const lines = [
    `Â© ${year} ${author}. All rights reserved.`,
    "",
    "No part of this book may be reproduced or used in any manner without",
    "the prior written permission of the copyright owner.",
    "",
    "Illustrations created with AI assistance.",
  ];
  let y = safe.y + safe.h - 24;
  for (const line of lines) {
    drawCenteredText(page, line, fontRegular, size, wPt / 2, y);
    y -= size * 1.4;
  }
}

function drawDedicationPage(
  page: PDFPage,
  trimSize: string,
  dedication: string,
  fontItalic: PDFFont,
) {
  const { wPt, hPt } = pageDimsPt(trimSize);
  const safe = safeBoxPt(trimSize);
  const size = 18;
  const lines = wrapText(dedication, fontItalic, size, safe.w);
  const lineHeight = size * 1.4;
  let y = hPt / 2 + (lines.length * lineHeight) / 2;
  for (const line of lines) {
    drawCenteredText(page, line, fontItalic, size, wPt / 2, y);
    y -= lineHeight;
  }
}

function drawTheEndPage(page: PDFPage, trimSize: string, fontBold: PDFFont) {
  const { wPt, hPt } = pageDimsPt(trimSize);
  drawCenteredText(page, "The End", fontBold, 36, wPt / 2, hPt / 2);
}

function drawStoryPageOverlay(
  page: PDFPage,
  trimSize: string,
  imageEmbed: any | null,
  text: string,
  fontBody: PDFFont,
  bodySize: number,
) {
  const { wPt, hPt } = pageDimsPt(trimSize);
  const safe = safeBoxPt(trimSize);

  if (imageEmbed) {
    // Fill the page exactly - no overflow past the MediaBox, ever.
    // KDP rejects any content past the page bounds even with a declared
    // TrimBox. Image is drawn edge-to-edge, filling the full bleed area.
    // If the source image's aspect doesn't match, this introduces a small
    // proportional stretch - typically <5% on supported trims, invisible
    // in print. Generation requests the correct aspect ratio so this is
    // rarely meaningful in practice.
    page.drawImage(imageEmbed, {
      x: 0,
      y: 0,
      width: wPt,
      height: hPt,
    });
  }

  // Keep the narration readable without hiding the illustration. The panel is
  // translucent and narrower than the safe area so the art remains visible at
  // the sides and underneath.
  const paddingX = 12;
  const paddingY = 9;
  const rectWidth = safe.w * 0.82;
  const rectX = safe.x + (safe.w - rectWidth) / 2;
  const innerWidth = rectWidth - paddingX * 2;
  let effectiveSize = bodySize;
  let lines = wrapText(text, fontBody, effectiveSize, innerWidth);
  const maxRectHeight = safe.h * 0.72;
  while (
    lines.length * effectiveSize * 1.28 + paddingY * 2 > maxRectHeight &&
    effectiveSize > 10
  ) {
    effectiveSize -= 1;
    lines = wrapText(text, fontBody, effectiveSize, innerWidth);
  }
  const lineHeight = effectiveSize * 1.28;
  const textBlockHeight = lines.length * lineHeight;

  const rectY = safe.y;
  const rectHeight = Math.min(
    maxRectHeight,
    textBlockHeight + paddingY * 2,
  );
  page.drawRectangle({
    x: rectX,
    y: rectY,
    width: rectWidth,
    height: rectHeight,
    color: rgb(1, 1, 1),
    opacity: 0.68,
    borderColor: rgb(1, 1, 1),
    borderOpacity: 0.8,
    borderWidth: 0.75,
  });

  let y = rectY + rectHeight - paddingY - effectiveSize;
  for (const line of lines) {
    const lineWidth = fontBody.widthOfTextAtSize(line, effectiveSize);
    page.drawText(line, {
      x: rectX + (rectWidth - lineWidth) / 2,
      y,
      size: effectiveSize,
      font: fontBody,
      color: rgb(0, 0, 0),
    });
    y -= lineHeight;
  }
}

function drawStoryPageImageAboveText(
  page: PDFPage,
  trimSize: string,
  imageEmbed: any | null,
  text: string,
  fontBody: PDFFont,
  bodySize: number,
) {
  const safe = safeBoxPt(trimSize);
  page.drawRectangle({
    x: 0,
    y: 0,
    width: pageDimsPt(trimSize).wPt,
    height: pageDimsPt(trimSize).hPt,
    color: rgb(1, 1, 1),
  });

  const gap = 18;
  const textStartSize = Math.max(17, Math.min(bodySize, 24));
  let imageRatio = 0.58;
  let textBox = {
    x: safe.x + 14,
    y: safe.y + 12,
    w: safe.w - 28,
    h: safe.h * (1 - imageRatio) - gap,
  };
  let lines = wrapText(text, fontBody, textStartSize, textBox.w);
  while (
    lines.length * textStartSize * 1.32 > textBox.h &&
    imageRatio > 0.47
  ) {
    imageRatio -= 0.03;
    textBox = {
      x: safe.x + 14,
      y: safe.y + 12,
      w: safe.w - 28,
      h: safe.h * (1 - imageRatio) - gap,
    };
    lines = wrapText(text, fontBody, textStartSize, textBox.w);
  }
  void lines;

  const imageBox = {
    x: safe.x,
    y: textBox.y + textBox.h + gap,
    w: safe.w,
    h: safe.y + safe.h - (textBox.y + textBox.h + gap),
  };

  if (imageEmbed) {
    drawImageContained(page, imageEmbed, imageBox);
  } else {
    page.drawRectangle({
      x: imageBox.x,
      y: imageBox.y,
      width: imageBox.w,
      height: imageBox.h,
      color: rgb(0.97, 0.97, 0.97),
      borderColor: rgb(0.85, 0.85, 0.85),
      borderWidth: 1,
    });
  }

  page.drawLine({
    start: { x: textBox.x, y: textBox.y + textBox.h + 6 },
    end: { x: textBox.x + textBox.w, y: textBox.y + textBox.h + 6 },
    thickness: 1,
    color: rgb(0.88, 0.82, 0.72),
  });
  drawParagraphText(page, text, fontBody, textBox, {
    startSize: textStartSize,
    minSize: 11,
    align: "left",
  });
}

function drawAlternatingTextPage(
  page: PDFPage,
  trimSize: string,
  text: string,
  beatNumber: number,
  fontBody: PDFFont,
  fontBold: PDFFont,
  bodySize: number,
) {
  void beatNumber;
  void fontBold;
  const { wPt, hPt } = pageDimsPt(trimSize);
  const safe = safeBoxPt(trimSize);
  page.drawRectangle({ x: 0, y: 0, width: wPt, height: hPt, color: rgb(1, 0.985, 0.95) });
  page.drawRectangle({
    x: safe.x - 14,
    y: safe.y - 14,
    width: safe.w + 28,
    height: safe.h + 28,
    color: rgb(1, 1, 1),
    opacity: 0.82,
  });
  page.drawLine({
    start: { x: safe.x + safe.w * 0.12, y: safe.y + safe.h - 18 },
    end: { x: safe.x + safe.w * 0.88, y: safe.y + safe.h - 18 },
    thickness: 1.4,
    color: rgb(0.93, 0.64, 0.22),
  });
  page.drawLine({
    start: { x: safe.x + safe.w * 0.18, y: safe.y + 18 },
    end: { x: safe.x + safe.w * 0.82, y: safe.y + 18 },
    thickness: 0.8,
    color: rgb(0.88, 0.78, 0.58),
  });

  const paragraphs = storyParagraphs(text);
  const box = {
    x: safe.x + 8,
    y: safe.y + 26,
    w: safe.w - 16,
    h: safe.h - 54,
  };
  let effectiveSize = Math.max(19, Math.min(bodySize + 2, 27));
  let paragraphGap = effectiveSize * 0.58;
  let laidOut = paragraphs.map((p) => wrapText(p, fontBody, effectiveSize, box.w));
  const measureHeight = () =>
    laidOut.reduce((sum, lines) => sum + lines.length * effectiveSize * 1.26, 0) +
    Math.max(0, laidOut.length - 1) * paragraphGap;
  while (measureHeight() > box.h && effectiveSize > 10) {
    effectiveSize -= 1;
    paragraphGap = effectiveSize * 0.46;
    laidOut = paragraphs.map((p) => wrapText(p, fontBody, effectiveSize, box.w));
  }

  const lineHeight = effectiveSize * 1.26;
  let y = box.y + box.h - effectiveSize;
  for (const lines of laidOut) {
    for (const line of lines) {
      page.drawText(line, {
        x: box.x,
        y,
        size: effectiveSize,
        font: fontBody,
        color: rgb(0.06, 0.055, 0.05),
      });
      y -= lineHeight;
    }
    y -= paragraphGap;
  }
}

function drawAlternatingImagePage(
  page: PDFPage,
  trimSize: string,
  imageEmbed: any | null,
  beatNumber: number,
  fontBody: PDFFont,
) {
  const { wPt, hPt } = pageDimsPt(trimSize);
  const safe = safeBoxPt(trimSize);
  page.drawRectangle({ x: 0, y: 0, width: wPt, height: hPt, color: rgb(1, 1, 1) });
  const imageBox = {
    x: safe.x - 10,
    y: safe.y - 10,
    w: safe.w + 20,
    h: safe.h + 20,
  };
  if (imageEmbed) {
    drawImageContained(page, imageEmbed, imageBox);
  } else {
    page.drawRectangle({
      x: imageBox.x,
      y: imageBox.y,
      width: imageBox.w,
      height: imageBox.h,
      color: rgb(0.96, 0.96, 0.96),
      borderColor: rgb(0.82, 0.82, 0.82),
      borderWidth: 1,
    });
    drawCenteredText(
      page,
      "Image pending",
      fontBody,
      16,
      wPt / 2,
      hPt / 2,
    );
  }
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

async function ensureBlurb(ctx: any, bookId: Id<"books">) {
  const book = await ctx.runQuery(internal.books.getInternal, { id: bookId });
  if (!book) throw new Error("Book not found");
  if (book.backCoverBlurb?.trim()) return book.backCoverBlurb as string;

  const pages = await ctx.runQuery(internal.pages.listForBookInternal, { bookId });
  const sorted = [...pages].sort((a: any, b: any) => a.pageNumber - b.pageNumber);
  const storyText = sorted.map((p: any) => p.text).join("\n");
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const message = await client.messages.create({
    model: "claude-sonnet-4-5",
    max_tokens: 400,
    messages: [
      {
        role: "user",
        content: `Write a short, captivating back-cover blurb (1 paragraph, 60-100 words) for this children's book. Hook the reader, tease the central question or stakes, and end on a beat that makes a parent want to flip it open. Do NOT use spoilers or summarize the ending. Plain prose only - no quotes, no marketing bullets.\n\nTitle: ${book.title || "Untitled"}\nAge range: ${book.ageRange}\n\nStory text:\n${storyText}`,
      },
    ],
  });
  const blurb = message.content
    .map((c: any) => (c.type === "text" ? c.text : ""))
    .join("")
    .trim();
  if (!blurb) throw new Error("Blurb generation returned empty text");
  await ctx.runMutation(internal.books.setBackCoverBlurb, { id: bookId, blurb });
  return blurb;
}

export const regenerateBlurb: ReturnType<typeof action> = action({
  args: { bookId: v.id("books") },
  handler: async (ctx, { bookId }) => {
    // force overwrite by clearing first via direct call
    const book = await requireBookOwner(ctx, bookId);
    const pages = await ctx.runQuery(internal.pages.listForBookInternal, { bookId });
    const sorted = [...pages].sort((a: any, b: any) => a.pageNumber - b.pageNumber);
    const storyText = sorted.map((p: any) => p.text).join("\n");
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const message = await client.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 400,
      messages: [
        {
          role: "user",
          content: `Write a short, captivating back-cover blurb (1 paragraph, 60-100 words) for this children's book. Hook the reader, tease the central question or stakes, and end on a beat that makes a parent want to flip it open. Do NOT use spoilers. Plain prose only.\n\nTitle: ${book.title || "Untitled"}\nAge range: ${book.ageRange}\n\nStory text:\n${storyText}`,
        },
      ],
    });
    const blurb = message.content
      .map((c: any) => (c.type === "text" ? c.text : ""))
      .join("")
      .trim();
    await ctx.runMutation(internal.books.setBackCoverBlurb, { id: bookId, blurb });
    return { blurb };
  },
});

export const buildCover: ReturnType<typeof action> = action({
  args: { bookId: v.id("books") },
  handler: async (ctx, { bookId }) => {
    const book = await requireBookOwner(ctx, bookId);
    if (!book.coverStorageId) {
      throw new Error("Generate the cover image first (Cover section).");
    }

    const blurb = await ensureBlurb(ctx, bookId);
    const author = book.authorName?.trim() || "Anonymous";

    const { wIn: trimWIn, hIn: trimHIn } = trimDimsIn(book.trimSize);
    const spineIn = book.pageCount * 0.0025; // KDP white-paper formula, â‰¤108 pages
    const fullWIn = 2 * trimWIn + spineIn + 2 * BLEED_IN;
    const fullHIn = trimHIn + 2 * BLEED_IN;
    const wPt = fullWIn * PT_PER_INCH;
    const hPt = fullHIn * PT_PER_INCH;
    const bleedPt = BLEED_IN * PT_PER_INCH;
    const spinePt = spineIn * PT_PER_INCH;
    const trimWPt = trimWIn * PT_PER_INCH;

    const pdf = await PDFDocument.create();
    const page = pdf.addPage([wPt, hPt]);
    // Declare cover page boxes: MediaBox/BleedBox = full size, TrimBox = inset by 0.125" all sides
    const coverTrimW = wPt - 2 * bleedPt;
    const coverTrimH = hPt - 2 * bleedPt;
    page.setMediaBox(0, 0, wPt, hPt);
    page.setBleedBox(0, 0, wPt, hPt);
    page.setTrimBox(bleedPt, bleedPt, coverTrimW, coverTrimH);
    const fontRegular = await pdf.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);

    // Background fill so spine + back have a colour even before art
    page.drawRectangle({
      x: 0,
      y: 0,
      width: wPt,
      height: hPt,
      color: rgb(0.96, 0.94, 0.9),
    });

    // ---- Front cover: right third ----
    const frontX = bleedPt + trimWPt + spinePt;
    const frontWidth = trimWPt + bleedPt; // extends to right edge incl. bleed
    const coverEmbed = await embedImageFromStorage(ctx, pdf, book.coverStorageId);
    if (coverEmbed) {
      // Cover full-bleed within the front panel, extending top & bottom into bleed
      page.drawImage(coverEmbed, {
        x: frontX - 0, // start at start of front panel (no spine overlap)
        y: 0,
        width: frontWidth,
        height: hPt,
      });
    }

    // ---- Spine ----
    const spineX = bleedPt + trimWPt;
    const spineCenterX = spineX + spinePt / 2;
    if (book.title) {
      const spineFontSize = Math.min(18, Math.max(8, spinePt - 6));
      // Rotate 90Â° so title reads bottom-to-top
      const titleWidth = fontBold.widthOfTextAtSize(book.title, spineFontSize);
      page.drawText(book.title, {
        x: spineCenterX + spineFontSize / 3,
        y: hPt / 2 - titleWidth / 2,
        size: spineFontSize,
        font: fontBold,
        color: rgb(0.1, 0.1, 0.1),
        rotate: degrees(90),
      });
    }

    // ---- Back cover: left third ----
    const backInset = (BLEED_IN + SAFE_MARGIN_IN) * PT_PER_INCH;
    const backX = backInset;
    const backWidth = trimWPt - 2 * SAFE_MARGIN_IN * PT_PER_INCH;
    const blurbSize = 12;
    const blurbLineHeight = blurbSize * 1.4;
    const blurbLines = wrapText(blurb, fontRegular, blurbSize, backWidth);
    let y = hPt - backInset - blurbSize;
    for (const line of blurbLines) {
      page.drawText(line, {
        x: backX,
        y,
        size: blurbSize,
        font: fontRegular,
        color: rgb(0.15, 0.15, 0.15),
      });
      y -= blurbLineHeight;
    }
    // Author tag at bottom-left of back cover
    page.drawText(`- ${author}`, {
      x: backX,
      y: backInset + 6,
      size: 10,
      font: fontRegular,
      color: rgb(0.3, 0.3, 0.3),
    });

    const bytes = await pdf.save();
    const blob = new Blob([Buffer.from(bytes)], { type: "application/pdf" });
    const storageId = await ctx.storage.store(blob);
    await ctx.runMutation(internal.books.setCoverPdf, { id: bookId, storageId });
    return {
      storageId,
      spineWidthIn: spineIn,
      fullWidthIn: fullWIn,
      fullHeightIn: fullHIn,
    };
  },
});

async function buildInteriorImpl(
  ctx: any,
  bookId: Id<"books">,
  jobId?: Id<"jobs">,
) {
    const book = await ctx.runQuery(internal.books.getInternal, { id: bookId });
    if (!book) throw new Error("Book not found");

    const pages = await ctx.runQuery(internal.pages.listForBookInternal, { bookId });
    const sorted = [...pages].sort((a, b) => a.pageNumber - b.pageNumber);

    const pdf = await PDFDocument.create();
    const fontRegular = await pdf.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const fontItalic = await pdf.embedFont(StandardFonts.HelveticaOblique);

    const { wPt, hPt } = pageDimsPt(book.trimSize);
    const author = book.authorName?.trim() || "Anonymous";
    const dedication = book.dedication?.trim() || "For my favorite reader.";
    const bodySize = bodyFontSize(book.ageRange);

    const addPage = () => {
      const p = pdf.addPage([wPt, hPt]);
      applyBoxes(p, book.trimSize);
      return p;
    };

    const interiorLayout = interiorLayoutFor(book);

    // ---- Front matter (3 pages) ----
    // KDP starts page 1 on the right, so page 4 is a left-side page. Start the
    // alternating story there: text on the left, matching image on the right.
    drawTitlePage(addPage(), book.trimSize, book.title || "Untitled", author, fontBold, fontRegular);
    drawCopyrightPage(addPage(), book.trimSize, author, fontRegular);
    drawDedicationPage(addPage(), book.trimSize, dedication, fontItalic);
    if (jobId) {
      await ctx.runMutation(internal.jobs.setProgress, { id: jobId, progress: 20 });
    }

    // ---- Story pages ----
    if (interiorLayout === "alternating_text_image" && sorted.length > 0) {
      const groups = storyBeatGroups(sorted, book.pageCount);
      for (let i = 0; i < groups.length; i++) {
        const group = groups[i];
        const text = group.map((sp: any) => sp.text).join("\n\n");
        const imageSource =
          [...group].reverse().find((sp: any) => sp.imageStorageId) ?? group[0];
        // For infographic pages, imageStorageId is the final labeled composite.
        // baseImageStorageId is only the clean illustration cache for re-rendering.
        const imageEmbed = imageSource?.imageStorageId
          ? await embedPrintSizedImageFromStorage(
              ctx,
              pdf,
              imageSource.imageStorageId,
              book.trimSize,
            )
          : null;
        drawAlternatingTextPage(
          addPage(),
          book.trimSize,
          text,
          i + 1,
          fontRegular,
          fontBold,
          bodySize,
        );
        drawAlternatingImagePage(
          addPage(),
          book.trimSize,
          imageEmbed,
          i + 1,
          fontRegular,
        );
        if (jobId) {
          await ctx.runMutation(internal.jobs.setProgress, {
            id: jobId,
            progress: 20 + Math.round(((i + 1) / Math.max(1, groups.length)) * 65),
          });
        }
      }
    } else {
      for (let i = 0; i < sorted.length; i++) {
        const sp = sorted[i];
        // For infographic pages, imageStorageId is the final labeled composite.
        // baseImageStorageId is only the clean illustration cache for re-rendering.
        const imageEmbed = sp.imageStorageId
          ? await embedPrintSizedImageFromStorage(
              ctx,
              pdf,
              sp.imageStorageId,
              book.trimSize,
            )
          : null;
        if (interiorLayout === "image_above_text") {
          drawStoryPageImageAboveText(
            addPage(),
            book.trimSize,
            imageEmbed,
            sp.text,
            fontRegular,
            bodySize,
          );
        } else {
          drawStoryPageOverlay(
            addPage(),
            book.trimSize,
            imageEmbed,
            sp.text,
            fontRegular,
            bodySize,
          );
        }
        if (jobId) {
          await ctx.runMutation(internal.jobs.setProgress, {
            id: jobId,
            progress: 20 + Math.round(((i + 1) / Math.max(1, sorted.length)) * 65),
          });
        }
      }
    }

    // ---- Pad / cap to exact total = book.pageCount alternating story slots + 4 front matter ----
    // KDP requires an exact page count. Final PDF = front matter (4) + alternating text/image slots.
    const target = book.pageCount + 4;
    const current = pdf.getPageCount();
    if (current < target) {
      drawTheEndPage(addPage(), book.trimSize, fontBold);
      while (pdf.getPageCount() < target) {
        addPage();
      }
    } else if (current > target) {
      throw new Error(
        `Generated ${current} PDF pages but target is ${target}. Reduce story beats.`,
      );
    }

    if (jobId) {
      await ctx.runMutation(internal.jobs.setProgress, { id: jobId, progress: 90 });
    }
    const bytes = await pdf.save({ useObjectStreams: true });
    if (jobId) {
      await ctx.runMutation(internal.jobs.setProgress, { id: jobId, progress: 96 });
    }
    const blob = new Blob([Buffer.from(bytes)], { type: "application/pdf" });
    const storageId = await ctx.storage.store(blob);
    await ctx.runMutation(internal.books.setInteriorPdf, { id: bookId, storageId });
    return { storageId, pageCount: pdf.getPageCount() };
}

export const buildInterior: ReturnType<typeof action> = action({
  args: { bookId: v.id("books") },
  handler: async (ctx, { bookId }) => {
    await requireBookOwner(ctx, bookId);
    return await buildInteriorImpl(ctx, bookId);
  },
});

export const startInteriorBuild: ReturnType<typeof action> = action({
  args: { bookId: v.id("books") },
  handler: async (ctx, { bookId }) => {
    await requireBookOwner(ctx, bookId);
    const jobId = await ctx.runMutation(internal.jobs.create, {
      bookId,
      jobType: "pdf",
    });
    await ctx.scheduler.runAfter(0, internal.pdf.runInteriorBuildJob, {
      bookId,
      jobId,
    });
    return { jobId };
  },
});

export const runInteriorBuildJob: ReturnType<typeof internalAction> = internalAction({
  args: { bookId: v.id("books"), jobId: v.id("jobs") },
  handler: async (ctx, { bookId, jobId }) => {
    try {
      await ctx.runMutation(internal.jobs.appendMessage, {
        id: jobId,
        message: "Building KDP interior PDF...",
      });
      await ctx.runMutation(internal.jobs.setProgress, { id: jobId, progress: 15 });
      const result = await buildInteriorImpl(ctx, bookId, jobId);
      await ctx.runMutation(internal.jobs.appendMessage, {
        id: jobId,
        message: `Interior PDF ready (${result.pageCount} pages).`,
      });
      await ctx.runMutation(internal.jobs.finish, {
        id: jobId,
        status: "complete",
      });
      return { ok: true as const };
    } catch (err) {
      await ctx.runMutation(internal.jobs.finish, {
        id: jobId,
        status: "failed",
        error: err instanceof Error ? err.message : String(err),
      });
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  },
});
