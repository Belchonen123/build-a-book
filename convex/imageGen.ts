"use node";

import { v } from "convex/values";
import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import sharp from "sharp";
import { action, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { Doc, Id } from "./_generated/dataModel";
import {
  requireBookOwner,
  requireCharacterOwner,
  requirePageOwner,
} from "./authz";
import { compositeOverlay, renderOverlaySvg } from "./lib/infographicOverlay";

const MODEL = "gemini-3-pro-image-preview";
const GEMINI_FALLBACK_MODELS = [
  "gemini-3.1-flash-image-preview",
  "gemini-2.5-flash-image",
] as const;
const OPENAI_IMAGE_MODEL = "gpt-image-1";
const GEMINI_IMAGE_TIMEOUT_MS = 45_000;
const OPENAI_IMAGE_TIMEOUT_MS = 90_000;
type CoverFormat = "print" | "ebook";

async function withTimeout<T>(
  label: string,
  ms: number,
  fn: () => Promise<T>,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s`)),
      ms,
    );
  });
  try {
    return await Promise.race([fn(), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function aspectRatioFor(
  trimSize: string,
  format: CoverFormat = "print",
): "1:1" | "2:3" | "3:4" {
  // Nano Banana Pro supports 1:1, 2:3, 3:2, 3:4, 4:3, 9:16, 16:9, 21:9.
  if (format === "ebook") return "2:3";
  // 4:5 / 17:22 are not supported, so we round to the nearest portrait.
  if (trimSize === "8x10") return "3:4"; // close enough - PDF step cover-fits to exact 4:5
  if (trimSize === "8.5x11") return "3:4";
  return "1:1";
}

function trimHintFor(
  trimSize: string,
  format: CoverFormat = "print",
): { label: string; aspect: string } {
  if (format === "ebook") {
    return { label: "ebook cover", aspect: "2:3 portrait" };
  }
  if (trimSize === "8x10") return { label: "8 x 10 inch", aspect: "3:4 portrait" };
  if (trimSize === "8.5x11") return { label: "8.5 x 11 inch", aspect: "3:4 portrait" };
  return { label: "8.5 x 8.5 inch square", aspect: "1:1 square" };
}

function openaiSizeFor(
  trimSize: string,
  format: CoverFormat = "print",
): "1024x1024" | "1024x1536" {
  if (format === "ebook") return "1024x1536";
  // Matches aspectRatioFor: 1:1 for square trim, taller portrait otherwise.
  return trimSize === "8.5x8.5" ? "1024x1024" : "1024x1536";
}

function clampNumber(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function escapeSvg(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapCoverLine(text: string, maxChars: number, maxLines: number) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length <= maxChars || !line) {
      line = candidate;
      continue;
    }
    lines.push(line);
    line = word;
    if (lines.length === maxLines) break;
  }

  if (line && lines.length < maxLines) lines.push(line);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/\s+\S*$/, "")}...`;
  }
  return lines.length > 0 ? lines : ["Untitled"];
}

function coverTypographySvg(args: {
  width: number;
  height: number;
  title: string;
  author: string;
  format: CoverFormat;
}) {
  const { width, height, title, author, format } = args;
  const safeX = width * 0.075;
  const safeW = width - safeX * 2;
  const titleLines = wrapCoverLine(title || "Untitled", format === "ebook" ? 15 : 18, 3);
  const titleBase = clampNumber(width * (format === "ebook" ? 0.087 : 0.076), 42, 128);
  const titleSize =
    titleBase * (titleLines.length >= 3 ? 0.82 : titleLines.length === 2 ? 0.92 : 1);
  const titleLineH = titleSize * 0.98;
  const titleTop = height * 0.055;
  const titlePlateY = titleTop - titleSize * 0.2;
  const titlePlateH = titleLines.length * titleLineH + titleSize * 0.55;

  const authorLines = wrapCoverLine(author || "Anonymous", format === "ebook" ? 24 : 28, 2);
  const authorBase = clampNumber(width * (format === "ebook" ? 0.046 : 0.04), 28, 72);
  const authorSize = authorLines.length > 1 ? authorBase * 0.86 : authorBase;
  const authorLineH = authorSize * 1.05;
  const authorPlateH = authorLines.length * authorLineH + authorSize * 0.75;
  const authorPlateY = height - height * 0.065 - authorPlateH;

  const stroke = clampNumber(width * 0.006, 4, 10);
  const shadowOffset = Math.max(2, width * 0.004);
  const renderTextLayers = (options: {
    lines: string[];
    firstBaseline: number;
    lineHeight: number;
    fontSize: number;
    weight: number;
    fill: string;
    strokeWidth: number;
  }) => {
    const { lines, firstBaseline, lineHeight, fontSize, weight, fill, strokeWidth } = options;
    const attrs = `font-family="Georgia, Times New Roman, serif" font-size="${fontSize}" font-weight="${weight}" text-anchor="middle"`;
    const x = width / 2;

    const render = (
      line: string,
      y: number,
      extraAttrs: string,
      xOffset = 0,
      yOffset = 0,
    ) =>
      `<text x="${x + xOffset}" y="${y + yOffset}" ${attrs} ${extraAttrs}>${escapeSvg(line)}</text>`;

    const shadows = lines
      .map((line, index) =>
        render(
          line,
          firstBaseline + index * lineHeight,
          `fill="#0f172a" opacity="0.3"`,
          shadowOffset,
          shadowOffset,
        ),
      )
      .join("");
    const strokes = lines
      .map((line, index) =>
        render(
          line,
          firstBaseline + index * lineHeight,
          `fill="none" stroke="#ffffff" stroke-opacity="0.92" stroke-width="${strokeWidth}" stroke-linejoin="round"`,
        ),
      )
      .join("");
    const fills = lines
      .map((line, index) =>
        render(line, firstBaseline + index * lineHeight, `fill="${fill}"`),
      )
      .join("");

    return `${shadows}${strokes}${fills}`;
  };

  const titleText = renderTextLayers({
    lines: titleLines,
    firstBaseline: titleTop + titleSize * 0.78,
    lineHeight: titleLineH,
    fontSize: titleSize,
    weight: 900,
    fill: "#172554",
    strokeWidth: stroke,
  });
  const authorText = renderTextLayers({
    lines: authorLines,
    firstBaseline: authorPlateY + authorSize * 1.02,
    lineHeight: authorLineH,
    fontSize: authorSize,
    weight: 800,
    fill: "#111827",
    strokeWidth: Math.max(3, stroke * 0.72),
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect x="${safeX + shadowOffset}" y="${titlePlateY + shadowOffset}" width="${safeW}" height="${titlePlateH}" rx="${titleSize * 0.32}" fill="#0f172a" opacity="0.12"/>
  <rect x="${safeX}" y="${titlePlateY}" width="${safeW}" height="${titlePlateH}" rx="${titleSize * 0.32}" fill="#ffffff" opacity="0.38"/>
  ${titleText}
  <rect x="${safeX + shadowOffset}" y="${authorPlateY + shadowOffset}" width="${safeW}" height="${authorPlateH}" rx="${authorSize * 0.4}" fill="#0f172a" opacity="0.12"/>
  <rect x="${safeX}" y="${authorPlateY}" width="${safeW}" height="${authorPlateH}" rx="${authorSize * 0.4}" fill="#ffffff" opacity="0.36"/>
  ${authorText}
</svg>`;
}

async function bakeCoverTypography(
  basePng: Buffer,
  args: { title: string; author: string; format: CoverFormat },
) {
  const meta = await sharp(basePng).metadata();
  const width = meta.width ?? 1024;
  const height = meta.height ?? 1024;
  const overlay = coverTypographySvg({ width, height, ...args });
  return await sharp(basePng)
    .composite([{ input: Buffer.from(overlay), blend: "over" }])
    .png()
    .toBuffer();
}

function isGeminiQuotaError(err: unknown): boolean {
  const status =
    typeof err === "object" && err !== null && "status" in err
      ?
      String((err as { status: unknown }).status ?? "")
      : "";
  const raw =
    err instanceof Error
      ?
       `${err.name} ${err.message} ${status}`
      : String(err);
  return (
    raw.includes("429") ||
    raw.includes("RESOURCE_EXHAUSTED") ||
    raw.includes("Quota exceeded") ||
    raw.includes("generate_requests_per_model_per_day")
  );
}

function isTransientProviderError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return /429|500|502|503|504|UNAVAILABLE|RESOURCE_EXHAUSTED|timeout|timed out|DEADLINE_EXCEEDED|ECONNRESET|ETIMEDOUT/i.test(
    raw,
  );
}

function isOpenAIHardLimitError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return /billing hard limit|insufficient_quota|billing|credit/i.test(raw);
}

function isOpenAISafetyError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return /safety system|safety|policy|rejected/i.test(raw);
}

function extractPromptSection(prompt: string, heading: string): string {
  const start = prompt.indexOf(`${heading}:\n`);
  if (start === -1) return "";
  const afterHeading = start + heading.length + 2;
  const rest = prompt.slice(afterHeading);
  const nextHeading = rest.search(/\n[A-Z][A-Z\s&-]+:\n/);
  return (nextHeading === -1 ? rest : rest.slice(0, nextHeading)).trim();
}

function buildOpenAISafePrompt(args: {
  prompt: string;
  trimSize: string;
  format?: CoverFormat;
}): string {
  const scene = extractPromptSection(args.prompt, "SCENE") || args.prompt;
  const emotionalBeat = extractPromptSection(args.prompt, "EMOTIONAL BEAT");
  const sensoryAnchors = extractPromptSection(args.prompt, "SENSORY ANCHORS");
  const trimHint = trimHintFor(args.trimSize, args.format);
  const safeScene = scene
    .replace(/\b(age up|age down|dead-eyed|forbidden|do not|don't)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1400);
  const safeEmotion = emotionalBeat
    ? `Emotional tone: ${emotionalBeat.replace(/\s+/g, " ").trim().slice(0, 220)}`
    : "";
  const safeSensory = sensoryAnchors
    ? `Concrete visible details: ${sensoryAnchors
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 320)}`
    : "";

  return [
    `Create a warm, polished ${trimHint.label} children's picture book illustration in a ${trimHint.aspect} composition.`,
    `Scene: ${safeScene}`,
    safeEmotion,
    safeSensory,
    "Style: gentle children's book art, expressive characters, clear readable composition, natural lighting, print-safe margins, no scary or graphic content.",
    "If any in-world writing appears, keep it short, correctly spelled, and relevant to the scene.",
  ]
    .filter(Boolean)
    .join("\n");
}

async function retryTransient<T>(
  label: string,
  fn: () => Promise<T>,
  maxAttempts = 2,
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (label.toLowerCase().includes("openai") && isOpenAIHardLimitError(err)) {
        break;
      }
      if (!isTransientProviderError(err) || attempt === maxAttempts) break;
      await new Promise((resolve) => setTimeout(resolve, 750 * attempt * attempt));
    }
  }
  throw new Error(
    `${label} failed after ${maxAttempts} attempts: ${
      lastErr instanceof Error ? lastErr.message : String(lastErr)
    }`,
  );
}

async function generateWithGeminiImage(args: {
  contents: Array<Record<string, unknown>>;
  aspectRatio: "1:1" | "2:3" | "3:4";
  model?: string;
}): Promise<string> {
  const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const model = args.model ?? MODEL;
  const response = await withTimeout(`${model} generation`, GEMINI_IMAGE_TIMEOUT_MS, () =>
    client.models.generateContent({
      model,
      contents: args.contents,
      config: {
        responseModalities: ["IMAGE"],
        imageConfig: {
          aspectRatio: args.aspectRatio,
          imageSize: "2K",
        },
      } as any,
    }),
  );
  return extractImageBase64(response);
}

async function generateWithOpenAIImage(args: {
  prompt: string;
  trimSize: string;
  format?: CoverFormat;
}): Promise<string> {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const result = await withTimeout("OpenAI image fallback", OPENAI_IMAGE_TIMEOUT_MS, () =>
    openai.images.generate({
      model: OPENAI_IMAGE_MODEL,
      prompt: args.prompt,
      size: openaiSizeFor(args.trimSize ?? "8.5x8.5", args.format),
      quality: "high",
    }),
  );
  const b64 = result.data?.[0]?.b64_json;
  if (!b64) throw new Error("OpenAI returned no image data");
  return b64;
}

async function generateImageWithFallback(args: {
  prompt: string;
  contents?: Array<Record<string, unknown>>;
  aspectRatio: "1:1" | "2:3" | "3:4";
  trimSize: string;
  format?: CoverFormat;
}): Promise<{ b64: string; model: string }> {
  // For Gemini we need the assembled `contents` array (refs + text). Callers
  // that have no refs (character/cover) can omit contents and we'll synthesize
  // a text-only payload from `prompt`.
  const geminiContents =
    args.contents && args.contents.length > 0
      ?
       args.contents
      : [{ text: args.prompt }];

  const disableOpenAI =
    process.env.DISABLE_OPENAI_FALLBACK === "1" ||
    !process.env.OPENAI_API_KEY;

  const geminiFailures: string[] = [];
  const geminiModels = [MODEL, ...GEMINI_FALLBACK_MODELS];

  for (const model of geminiModels) {
    try {
      return {
        b64: await retryTransient(`${model} image generation`, () =>
          generateWithGeminiImage({
            contents: geminiContents,
            aspectRatio: args.aspectRatio,
            model,
          }),
          1,
        ),
        model,
      };
    } catch (geminiErr) {
      const geminiMsg =
        geminiErr instanceof Error ? geminiErr.message : String(geminiErr);

      if (
        !isGeminiQuotaError(geminiErr) &&
        !isTransientProviderError(geminiErr)
      ) {
        throw geminiErr;
      }

      geminiFailures.push(`${model}: ${geminiMsg}`);
    }
  }

  if (disableOpenAI) {
    throw new Error(
      `All Gemini image models failed and OpenAI fallback is disabled. ${geminiFailures.join(" | ")}`,
    );
  }

  console.warn(
    "Gemini image providers unavailable; falling back to OpenAI image model.",
    { geminiFailures },
  );

  try {
    return {
      b64: await retryTransient("OpenAI image fallback", () =>
        generateWithOpenAIImage({
          prompt: args.prompt,
          trimSize: args.trimSize,
          format: args.format,
        }),
      ),
      model: OPENAI_IMAGE_MODEL,
    };
  } catch (openaiErr) {
    if (isOpenAISafetyError(openaiErr)) {
      try {
        return {
          b64: await generateWithOpenAIImage({
            prompt: buildOpenAISafePrompt(args),
            trimSize: args.trimSize,
            format: args.format,
          }),
          model: `${OPENAI_IMAGE_MODEL}-safe-retry`,
        };
      } catch (safeRetryErr) {
        const safeRetryMsg =
          safeRetryErr instanceof Error
            ? safeRetryErr.message
            : String(safeRetryErr);
        const openaiMsg =
          openaiErr instanceof Error ? openaiErr.message : String(openaiErr);
        throw new Error(
          `All image providers failed. Gemini billing/quota is unavailable. OpenAI rejected the full prompt, and the safer retry also failed: ${safeRetryMsg}. Original OpenAI error: ${openaiMsg}.`,
        );
      }
    }

    const openaiMsg =
      openaiErr instanceof Error ? openaiErr.message : String(openaiErr);
    const hint = isOpenAIHardLimitError(openaiErr)
      ? " Add credit at https://platform.openai.com/account/billing, or disable OpenAI fallback until billing is fixed."
      : "";
    throw new Error(
      `All image providers failed. Gemini failures: ${geminiFailures.join(" | ")}. OpenAI fallback: ${openaiMsg}.${hint}`,
    );
  }
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buf = Buffer.from(await blob.arrayBuffer());
  return buf.toString("base64");
}

function extractImageBase64(response: any): string {
  const parts = response.candidates?.[0]?.content?.parts ?? [];
  for (const part of parts) {
    if (part?.inlineData?.mimeType?.startsWith("image/") && part.inlineData.data) {
      return part.inlineData.data as string;
    }
  }
  throw new Error("No image returned by Gemini");
}

async function ensureCharacterReferences(ctx: any, bookId: Id<"books">) {
  // Used only for cover generation - covers can run without a ref if needed.
  const characters = await ctx.runQuery(internal.characters.listForBookInternal, {
    bookId,
  });
  for (const c of characters) {
    if (c.referenceImageStorageId) continue;
    try {
      await generateCharacterReferenceImpl(ctx, c._id);
    } catch (err) {
      console.error("character ref failed", c.name, err);
    }
  }
}

async function requireAllCharacterReferences(ctx: any, bookId: Id<"books">) {
  // Strict check used before page-image generation - bad/missing refs lock in
  // across every page, so we block until the user has explicitly generated
  // and reviewed each character's reference image.
  const characters = await ctx.runQuery(internal.characters.listForBookInternal, {
    bookId,
  });
  if (characters.length === 0) return;
  const missing = characters.filter((c: any) => !c.referenceImageStorageId);
  if (missing.length > 0) {
    const names = missing.map((c: any) => c.name).join(", ");
    throw new Error(
      `Generate reference images for ${missing.length === 1 ? "this character" : "these characters"} first: ${names}.`,
    );
  }
}

function nameAppearsIn(name: string, ...texts: string[]): boolean {
  // Match the character name (or any whole word of it) inside the text.
  // "Dr. Gabe Sosne" -> /\b(dr|gabe|sosne)\b/i
  const tokens = name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/gi, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2); // skip "dr", "mr", "a", etc.
  if (tokens.length === 0) return false;
  const haystack = texts.join("\n").toLowerCase();
  return tokens.some((t) => new RegExp(`\\b${t}\\b`).test(haystack));
}

function visualTemperatureFor(arc?: string): string {
  switch (arc) {
    case "setup":
      return "Open, grounded composition. Comfortable mid-tones. Establishing energy - the world before the question is asked. The character sits comfortably in the frame, not yet pushed.";
    case "first_try":
      return "Slightly raised energy. Cleaner light. The character is leaning into the frame - active, purposeful, still hopeful.";
    case "complication":
      return "Composition tightens. Less symmetry. Light direction becomes more directional. Introduce a small visual obstacle in the frame.";
    case "setback":
      return "Cooler palette. Lower-key light. Make the character smaller in the frame than the previous spread. The world feels heavier - more negative space pressing in.";
    case "turn":
      return "A held breath. Stillness. One source of warm light against a cooler surround. The character at the threshold of a decision - body language alert but not yet moving.";
    case "climax":
      return "Highest visual contrast of the book. Dramatic key light. The character commands the frame - center or strong rule-of-thirds. The most saturated palette in the book.";
    case "resolution":
      return "Warm, settled light. Open posture. The character at peace inside the frame. Soft palette, gentle contrast - quiet, earned warmth.";
    default:
      return "";
  }
}

function usesOverlayInterior(book: { interiorLayout?: string }): boolean {
  void book;
  return false;
}

function previousSceneLine(prev?: {
  text?: string;
  imagePrompt?: string;
}): string {
  if (!prev) return "";
  const ip = (prev.imagePrompt ?? "").trim();
  const head = ip.length > 280 ? `${ip.slice(0, 280)}...` : ip;
  return [
    "PREVIOUS SCENE (for continuity - same costumes, same time-of-day unless the page text says otherwise, same weather, same character state):",
    head || (prev.text?.slice(0, 200) ?? ""),
    "",
  ].join("\n");
}

async function buildCharacterReferenceParts(
  ctx: any,
  bookId: Id<"books">,
  pageText: string,
  pagePrompt: string,
): Promise<{
  parts: any[];
  refs: { name: string; description: string }[];
}> {
  const characters = await ctx.runQuery(internal.characters.listForBookInternal, {
    bookId,
  });
  // Only include refs for characters who actually appear on this page.
  // Sending 5 character refs for a 2-character page dilutes Gemini's
  // conditioning and causes identity drift.
  const relevant = characters
    .filter((c: any) => !!c.referenceImageStorageId)
    .filter((c: any) => nameAppearsIn(c.name, pageText, pagePrompt))
    .slice(0, 4); // hard cap - too many refs confuses the model

  const parts: any[] = [];
  const refs: { name: string; description: string }[] = [];
  for (const c of relevant) {
    const blob = await ctx.storage.get(c.referenceImageStorageId);
    if (!blob) continue;
    parts.push({
      inlineData: { mimeType: "image/png", data: await blobToBase64(blob) },
    });
    refs.push({ name: c.name, description: c.description });
  }
  return { parts, refs };
}

async function generatePageImageInternal(
  ctx: any,
  pageId: Id<"pages">,
  jobId?: Id<"jobs">,
) {
  const page = await ctx.runQuery(internal.pages.getInternal, { id: pageId });
  if (!page) throw new Error("Page not found");
  const book = await ctx.runQuery(internal.books.getInternal, { id: page.bookId });
  if (!book) throw new Error("Book not found");

  // Hard gate: every character must already have an explicitly-generated
  // reference image. We never auto-create refs at page time because a bad ref
  // would lock in identity drift across every page.
  await requireAllCharacterReferences(ctx, page.bookId);

  await ctx.runMutation(internal.pages.setStatus, { id: pageId, status: "generating" });

  let previousPage: { text?: string; imagePrompt?: string } | undefined;
  if (page.pageNumber > 1) {
    const allPages = (await ctx.runQuery(internal.pages.listForBookInternal, {
      bookId: page.bookId,
    })) as Array<{ pageNumber: number; text: string; imagePrompt: string }>;
    const prev = allPages.find((p) => p.pageNumber === page.pageNumber - 1);
    if (prev) previousPage = { text: prev.text, imagePrompt: prev.imagePrompt };
  }

  const aspectRatio = aspectRatioFor(book.trimSize);
  const { parts: refParts, refs } = await buildCharacterReferenceParts(
    ctx,
    page.bookId,
    page.text,
    page.imagePrompt,
  );

  const trimHint = trimHintFor(book.trimSize);

  // Identity lock FIRST - long-context image models attend earlier tokens more strongly.
  const refLine =
    refs.length > 0
      ?
       [
          `IDENTITY LOCK - the ${refs.length === 1 ? "image" : `${refs.length} images`} below ${refs.length === 1 ? "is the canonical reference" : "are canonical references"} for the character${refs.length === 1 ? "" : "s"} in this scene.`,
          `Copy each character's appearance EXACTLY from their reference: same face shape, same eye color, same hair (color, length, style, texture), same skin tone, same signature outfit, same accessories, same proportions, same approximate age. Do NOT redesign, restyle, age up, age down, or re-imagine them. Treat each reference as the ground truth for that person.`,
          ``,
          refs.map((r, i) => `  - Image ${i + 1} = ${r.name}. ${r.description}`).join("\n"),
          ``,
          `Only ${refs.length === 1 ? "this character" : "these characters"} appear in this scene. Any other people (background, crowds) must be visually distinct from ${refs.length === 1 ? "them" : "all of them"} so the leads remain recognizable.`,
          ``,
        ].join("\n")
      : "";

  const continuityBlock = previousSceneLine(previousPage);

  const emotionalBeatBlock = page.emotionalBeat?.trim()
    ? `EMOTIONAL BEAT (single most important signal for facial expression and body language - render this, do not narrate it):
${page.emotionalBeat.trim()}

`
    : "";

  const sensoryBlock =
    page.sensoryAnchors && page.sensoryAnchors.length > 0
      ? `SENSORY ANCHORS (specific physical detail that must appear in the frame - concrete over generic):
${page.sensoryAnchors.map((s: string) => `- ${s}`).join("\n")}

`
      : "";

  const arcTemperature = visualTemperatureFor(page.arcPosition);
  const arcBlock = arcTemperature
    ? `ARC VISUAL TEMPERATURE (this page's beat in the story - let it shape light, palette, and the character's size-in-frame):
${arcTemperature}

`
    : "";

  const isInfographic = page.pageType === "infographic";
  const overlayInterior = usesOverlayInterior(book);

  const textBlock = isInfographic
    ? `TEXT AND LABELS:
Do NOT render any words, labels, numbers, captions, arrows, leader lines, callout boxes, sticky notes, headers, speech bubbles, or diagram markings in the base image. The app adds readable labels programmatically after anchor detection.`
    : `DIEGETIC TEXT (allowed where it belongs in the story world):
Text MAY appear in the illustration when it exists naturally inside the scene — a shop sign, a book title the character is reading, a letter or postcard, a newspaper headline, a banner, a "WELCOME" doormat, a chalkboard, a comic-style sound effect ("CRASH!", "POP!"), a speech bubble when a character speaks. Every word must be FACTUALLY RELEVANT to this page's text — if the page says she opens a letter from her aunt, the letter shows a real short message, not gibberish. Each text element ≤8 words. Spell every word correctly. Do NOT invent anatomical labels, educational callouts, or floating captions — this is a story, not an infographic.`;

  const compositionBlock = overlayInterior
    ? `Full-bleed, no margins, no frames, no borders. Bleed the artwork all the way to the edges. Place all critical content (faces, focal action, key props) in the UPPER TWO-THIRDS of the canvas. Keep the BOTTOM THIRD visually quiet - soft focus, simple background, no characters or important objects - because a text overlay will sit there in the printed PDF. One clear focal point, supported foreground, atmospheric background.`
    : `Full-page standalone illustration, no frames or borders. Use the whole canvas naturally, but keep all critical faces, labels, callouts, and props inside safe print margins. Do not crop important text or action at the edges. Since narration is printed on a separate page or separate text zone, do not reserve an empty bottom band. One clear focal point, supported foreground, atmospheric background.`;

  const bottomBand = overlayInterior
    ? `BOTTOM-BAND RESERVATION (overlay layout only):
The BOTTOM THIRD of the canvas must be free of text, labels, characters, and important detail - soft focus, quiet background. The site overlays the printed page narration there, and anything in that band will collide with it.`
    : `PRINT-SAFE ART PAGE:
This image may use the full illustration area. Keep labels and in-world text readable and inside the canvas with comfortable margins. No narration text is overlaid on top of this image.`;

  const cleanInfographicImageRule = isInfographic
    ? `
IMPORTANT: Do NOT include any text, labels, arrows, callouts, numbers, or infographic markings in the image. Render the scene cleanly with all labeled parts clearly visible and unobstructed.
`
    : "";

  const text = `${refLine}${continuityBlock}SCENE:
${page.imagePrompt}
${cleanInfographicImageRule}

${emotionalBeatBlock}${sensoryBlock}${arcBlock}
STYLE & FINISH:
${book.artStyle} children's-book illustration. Painterly, confident brushwork, depth from foreground to background. Avoid: flat vector look, glossy AI plastic skin, dead-eyed symmetrical portrait stare unless the page explicitly calls for direct gaze.

COMPOSITION:
${compositionBlock}

PRINT TARGET:
${trimHint.label} paperback, ${trimHint.aspect}. Keep faces and props clear of the extreme edges.

${textBlock}

${bottomBand}`;

  const { b64 } = await generateImageWithFallback({
    prompt: text,
    contents: [...refParts, { text }],
    aspectRatio,
    trimSize: book.trimSize,
  });
  const baseBuffer = Buffer.from(b64, "base64");
  const baseBlob = new Blob([new Uint8Array(baseBuffer)], { type: "image/png" });
  const baseStorageId = await ctx.storage.store(baseBlob);

  if (!isInfographic || !page.labels || page.labels.length === 0) {
    await ctx.runMutation(internal.pages.setImage, {
      id: pageId,
      storageId: baseStorageId,
    });
    return baseStorageId;
  }

  await ctx.runMutation(internal.pages.setBaseImage, {
    id: pageId,
    storageId: baseStorageId,
  });
  if (jobId) {
    await ctx.runMutation(internal.jobs.appendMessage, {
      id: jobId,
      message: `Locating label positions for page ${page.pageNumber}...`,
    });
  }
  const detections = (await ctx.runAction(
    (internal as any).anchorDetection.detectAnchors,
    {
      imageStorageId: baseStorageId,
      labels: page.labels.map((label: any) => ({
        id: label.id,
        anchorDescription: label.anchorDescription,
      })),
    },
  )) as Array<{
    id: string;
    position: { x: number; y: number } | null;
    confidence: number;
  }>;
  const byId = new Map(detections.map((result) => [result.id, result]));
  const labelsWithDetections = page.labels.map((label: any) => {
    const result = byId.get(label.id);
    const detectedPosition =
      result && result.position && result.confidence >= 0.4
        ? result.position
        : undefined;
    return {
      ...label,
      detectedPosition,
      confidence: result?.confidence ?? 0,
    };
  });
  await ctx.runMutation(internal.pages.setInfographicDetectionResults, {
    id: pageId,
    labels: labelsWithDetections,
  });

  const resolved = labelsWithDetections.filter(
    (label: any) => label.positionOverride || label.detectedPosition,
  );
  if (resolved.length === 0) {
    if (jobId) {
      await ctx.runMutation(internal.jobs.appendMessage, {
        id: jobId,
        message: `Page ${page.pageNumber} demoted to narrative (no labels could be located)`,
      });
    }
    await ctx.runMutation(internal.pages.demoteInfographic, {
      id: pageId,
      imageStorageId: baseStorageId,
    });
    return baseStorageId;
  }

  for (const dropped of labelsWithDetections.filter(
    (label: any) => !label.positionOverride && !label.detectedPosition,
  )) {
    if (jobId) {
      await ctx.runMutation(internal.jobs.appendMessage, {
        id: jobId,
        message: `Could not locate label '${dropped.text}' on page ${page.pageNumber} - dropped`,
      });
    }
  }

  if (jobId) {
    await ctx.runMutation(internal.jobs.appendMessage, {
      id: jobId,
      message: `Compositing labels onto page ${page.pageNumber}...`,
    });
  }
  const meta = await sharp(baseBuffer).metadata();
  const svg = renderOverlaySvg({
    width: meta.width ?? 1024,
    height: meta.height ?? 1024,
    labels: resolved.map((label: any) => ({
      id: label.id,
      text: label.text,
      position: label.positionOverride ?? label.detectedPosition ?? null,
    })),
  });
  const composite = await compositeOverlay({
    baseImagePng: baseBuffer,
    svgString: svg,
  });
  const finalStorageId = await ctx.storage.store(
    new Blob([new Uint8Array(composite)], { type: "image/png" }),
  );
  await ctx.runMutation(internal.pages.setImage, {
    id: pageId,
    storageId: finalStorageId,
  });
  return finalStorageId;
}

export const generatePageImage: ReturnType<typeof action> = action({
  args: { pageId: v.id("pages") },
  handler: async (ctx, { pageId }) => {
    await requirePageOwner(ctx, pageId);
    try {
      return await generatePageImageInternal(ctx, pageId);
    } catch (err) {
      await ctx.runMutation(internal.pages.setStatus, { id: pageId, status: "failed" });
      throw err;
    }
  },
});

export const generatePageImageInternalAction = internalAction({
  args: { pageId: v.id("pages") },
  handler: async (ctx, { pageId }) => {
    try {
      await generatePageImageInternal(ctx, pageId);
      return { ok: true as const };
    } catch (err) {
      await ctx.runMutation(internal.pages.setStatus, { id: pageId, status: "failed" });
    return { ok: false as const, error: err instanceof Error ? err.message : String(err) };
    }
  },
});

export const generateCharacterReference: ReturnType<typeof action> = action({
  args: { characterId: v.id("characters") },
  handler: async (ctx, { characterId }) => {
    await requireCharacterOwner(ctx, characterId);
    return await generateCharacterReferenceImpl(ctx, characterId);
  },
});

export const generateSeriesCharacterReference: ReturnType<typeof action> = action({
  args: { characterId: v.id("seriesCharacters") },
  handler: async (ctx, { characterId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const character = await ctx.runQuery(internal.series.getCharacterInternal, {
      id: characterId,
    });
    if (!character) throw new Error("Character not found");
    const series = await ctx.runQuery(internal.series.getInternal, {
      id: character.seriesId,
    });
    if (!series || series.userId !== identity.subject) {
      throw new Error("Forbidden");
    }
    const artStyle = series.artStyle?.trim() || "Watercolor";

    const prompt = `A SINGLE canonical character reference for ${character.name}. This image will be used as the ground-truth reference fed into every page illustration, so it must be CLEAN, NEUTRAL, and FULLY DESCRIPTIVE.

POSE & FRAMING:
- ONE character only. No other people. No multiple poses. No character-sheet grid. No thumbnails.
- Full body, front-facing, facing the camera directly.
- Weight evenly distributed on both feet. Arms relaxed at the sides. Hands visible and open (not in pockets, not behind back).
- Head near the top of the frame, feet near the bottom - character fills the canvas vertically.
- Direct gaze toward the camera. Neutral-friendly expression, mouth softly closed or with a small natural smile. No exaggerated emotion.

LIGHT:
- Flat, soft, even front-lighting. No dramatic side-light, no rim-light, no harsh shadows. Identity must read clearly.

BACKGROUND:
- Plain off-white / pale neutral background. No environment, no props beyond what is described as part of the character.

VISUAL TRUTH (must be reproduced EXACTLY in the image - these are the canonical features):
${character.description}

STYLE:
${artStyle} children's-book illustration. High detail on face, hair, and outfit so this image works as a reliable identity reference for every subsequent illustration of ${character.name}.

ABSOLUTELY NO TEXT, LABELS, CAPTIONS, NAME TAGS, OR LETTERS anywhere in the image.`;

    const { b64 } = await generateImageWithFallback({
      prompt,
      aspectRatio: "1:1",
      trimSize: "8.5x8.5",
    });
    const blob = new Blob([Buffer.from(b64, "base64")], { type: "image/png" });
    const storageId = await ctx.storage.store(blob);
    await ctx.runMutation(internal.series.setCharacterReference, {
      id: characterId,
      storageId,
      descriptionSnapshot: character.description,
    });
    return storageId;
  },
});

async function generateCharacterReferenceImpl(ctx: any, characterId: Id<"characters">) {
  const character = await ctx.runQuery(internal.characters.getInternal, {
    id: characterId,
  });
  if (!character) throw new Error("Character not found");
  const book = await ctx.runQuery(internal.books.getInternal, { id: character.bookId });
  if (!book) throw new Error("Book not found");

  // Canonical turnaround pose: standardized so the model can reliably copy
  // identity from this image into every page render.
  const prompt = `A SINGLE canonical character reference for ${character.name}. This image will be used as the ground-truth reference fed into every page illustration, so it must be CLEAN, NEUTRAL, and FULLY DESCRIPTIVE.

POSE & FRAMING:
- ONE character only. No other people. No multiple poses. No character-sheet grid. No thumbnails.
- Full body, front-facing, facing the camera directly.
- Weight evenly distributed on both feet. Arms relaxed at the sides. Hands visible and open (not in pockets, not behind back).
- Head near the top of the frame, feet near the bottom - character fills the canvas vertically.
- Direct gaze toward the camera. Neutral-friendly expression, mouth softly closed or with a small natural smile. No exaggerated emotion.

LIGHT:
- Flat, soft, even front-lighting. No dramatic side-light, no rim-light, no harsh shadows. Identity must read clearly.

BACKGROUND:
- Plain off-white / pale neutral background. No environment, no props beyond what is described as part of the character.

VISUAL TRUTH (must be reproduced EXACTLY in the image - these are the canonical features):
${character.description}

STYLE:
${book.artStyle} children's-book illustration. High detail on face, hair, and outfit so this image works as a reliable identity reference for every subsequent illustration of ${character.name}.

ABSOLUTELY NO TEXT, LABELS, CAPTIONS, NAME TAGS, OR LETTERS anywhere in the image.`;

  const { b64 } = await generateImageWithFallback({
    prompt,
    aspectRatio: "1:1",
    trimSize: "8.5x8.5",
  });
  const blob = new Blob([Buffer.from(b64, "base64")], { type: "image/png" });
  const storageId = await ctx.storage.store(blob);
  await ctx.runMutation(internal.characters.setReferenceImage, {
    id: characterId,
    storageId,
    descriptionSnapshot: character.description,
  });
  return storageId;
}

function appBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.replace(/^/, "https://") ||
    "https://buildabook.org"
  ).replace(/\/$/, "");
}

async function sendCharacterRefsEmail(args: {
  toEmail?: string;
  bookId: Id<"books">;
  title: string;
  status: "complete" | "partial";
  remainingNames: string[];
}) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !args.toEmail) return;
  const link = `${appBaseUrl()}/dashboard/book/${args.bookId}/characters`;
  const complete = args.status === "complete";
  const subject = complete
    ? `Your character references are ready: ${args.title}`
    : `Character references need review: ${args.title}`;
  const text = complete
    ? `Your character references are ready.\n\nContinue here: ${link}`
    : `Some character references still need review: ${args.remainingNames.join(", ")}.\n\nContinue here: ${link}`;
  const html = `
    <div style="font-family:Arial,sans-serif;line-height:1.5;color:#18181b">
      <h2 style="margin:0 0 12px">${complete ? "Your character references are ready" : "Character references need review"}</h2>
      <p style="margin:0 0 16px">${complete ? "All character references finished generating." : `These characters still need attention: ${args.remainingNames.join(", ")}.`}</p>
      <p style="margin:0 0 20px">Continue building <strong>${args.title}</strong> from the link below.</p>
      <a href="${link}" style="display:inline-block;background:#09090b;color:white;text-decoration:none;border-radius:999px;padding:12px 18px;font-weight:700">Continue your book</a>
    </div>
  `;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from:
        process.env.RESEND_FROM_EMAIL ||
        "Kids Book Generator <onboarding@resend.dev>",
      to: args.toEmail,
      subject,
      text,
      html,
    }),
  });
  if (!res.ok) {
    console.warn("Resend completion email failed", await res.text());
  }
}

export const startCharacterReferences: ReturnType<typeof action> = action({
  args: { bookId: v.id("books") },
  handler: async (ctx, { bookId }) => {
    const book = await requireBookOwner(ctx, bookId);
    const identity = await ctx.auth.getUserIdentity();
    const runningJob = await ctx.runQuery(internal.jobs.latestRunningForBookType, {
      bookId,
      jobType: "character_refs",
    });
    if (runningJob) {
      return { jobId: runningJob._id, alreadyRunning: true };
    }
    const characters = (await ctx.runQuery(
      internal.characters.listForBookInternal,
      { bookId },
    )) as Doc<"characters">[];
    const missing = characters.filter((c) => !c.referenceImageStorageId);
    if (missing.length === 0) {
      return { complete: true as const };
    }
    const jobId = await ctx.runMutation(internal.jobs.create, {
      bookId,
      jobType: "character_refs",
    });
    await ctx.runMutation(internal.jobs.appendMessage, {
      id: jobId,
      message: `Generating ${missing.length} character reference${
        missing.length === 1 ? "" : "s"
      }...`,
    });
    await ctx.scheduler.runAfter(0, internal.imageGen.runCharacterReferencesBatch, {
      bookId,
      jobId,
      cursor: 0,
      toEmail: identity?.email,
      title: book.title || "your book",
    });
    return { jobId };
  },
});

export const runCharacterReferencesBatch: ReturnType<typeof internalAction> =
  internalAction({
    args: {
      bookId: v.id("books"),
      jobId: v.id("jobs"),
      cursor: v.number(),
      toEmail: v.optional(v.string()),
      title: v.string(),
    },
    handler: async (ctx, { bookId, jobId, cursor, toEmail, title }) => {
      try {
        const job = await ctx.runQuery(internal.jobs.getInternal, { id: jobId });
        if (!job || job.status !== "running") return { ok: false as const };
        const characters = (await ctx.runQuery(
          internal.characters.listForBookInternal,
          { bookId },
        )) as Doc<"characters">[];
        const sorted = [...characters].sort(
          (a, b) => a._creationTime - b._creationTime,
        );
        const total = sorted.length;
        const completed = sorted.filter((c) => c.referenceImageStorageId).length;
        await ctx.runMutation(internal.jobs.setProgress, {
          id: jobId,
          progress: Math.round((completed / Math.max(1, total)) * 100),
        });

        const nextIndex = sorted.findIndex(
          (c, index) => index >= cursor && !c.referenceImageStorageId,
        );
        if (nextIndex !== -1) {
          const character = sorted[nextIndex];
          await ctx.runMutation(internal.jobs.appendMessage, {
            id: jobId,
            message: `Generating ${character.name} (${nextIndex + 1} of ${total})...`,
          });
          try {
            await generateCharacterReferenceImpl(ctx, character._id);
          } catch (err) {
            await ctx.runMutation(internal.jobs.appendMessage, {
              id: jobId,
              message: `${character.name} failed; continuing with the remaining characters.`,
            });
            console.warn("Character reference generation failed", {
              bookId,
              characterId: character._id,
              error: err instanceof Error ? err.message : String(err),
            });
          }
          await ctx.scheduler.runAfter(0, internal.imageGen.runCharacterReferencesBatch, {
            bookId,
            jobId,
            cursor: nextIndex + 1,
            toEmail,
            title,
          });
          return { ok: true as const, continued: true as const };
        }

        const remaining = sorted.filter((c) => !c.referenceImageStorageId);
        if (remaining.length === 0) {
          await ctx.runMutation(internal.jobs.finish, {
            id: jobId,
            status: "complete",
          });
          await sendCharacterRefsEmail({
            toEmail,
            bookId,
            title,
            status: "complete",
            remainingNames: [],
          });
          return { ok: true as const, complete: true as const };
        }

        await ctx.runMutation(internal.jobs.finish, {
          id: jobId,
          status: "partial",
          error: `Still missing: ${remaining.map((c) => c.name).join(", ")}`,
        });
        await sendCharacterRefsEmail({
          toEmail,
          bookId,
          title,
          status: "partial",
          remainingNames: remaining.map((c) => c.name),
        });
        return { ok: false as const, unfinished: remaining.length };
      } catch (err) {
        await ctx.runMutation(internal.jobs.finish, {
          id: jobId,
          status: "failed",
          error: err instanceof Error ? err.message : String(err),
        });
        throw err;
      }
    },
  });

export const generateAllImages: ReturnType<typeof action> = action({
  args: { bookId: v.id("books") },
  handler: async (ctx, { bookId }) => {
    await requireBookOwner(ctx, bookId);
    const runningJob = await ctx.runQuery(internal.jobs.latestRunningForBookType, {
      bookId,
      jobType: "images",
    });
    if (runningJob) {
      return { jobId: runningJob._id, alreadyRunning: true };
    }
    const latestJob = await ctx.runQuery(internal.jobs.latestForBookTypeInternal, {
      bookId,
      jobType: "images",
    });
    if (latestJob?.status === "paused") {
      await ctx.runMutation(internal.jobs.setStatus, {
        id: latestJob._id,
        status: "running",
        message: "Image generation resumed.",
      });
      await ctx.scheduler.runAfter(0, internal.imageGen.runImagesBatch, {
        bookId,
        jobId: latestJob._id,
        cursor: 0,
        pass: 1,
      });
      return { jobId: latestJob._id, resumed: true };
    }
    const jobId = await ctx.runMutation(internal.jobs.create, {
      bookId,
      jobType: "images",
    });
    await ctx.scheduler.runAfter(0, internal.imageGen.runImagesJob, { bookId, jobId });
    return { jobId };
  },
});

export const generateCover: ReturnType<typeof action> = action({
  args: {
    bookId: v.id("books"),
    model: v.optional(
      v.union(v.literal("gpt-image-1"), v.literal("nano-banana-pro")),
    ),
    format: v.optional(v.union(v.literal("print"), v.literal("ebook"))),
    promptOverride: v.optional(v.string()),
  },
  handler: async (ctx, { bookId, model, format, promptOverride }) => {
    const book = await requireBookOwner(ctx, bookId);
    const chosen = model ?? "gpt-image-1";
    const coverFormat: CoverFormat = format ?? "print";
    const characters = await ctx.runQuery(internal.characters.listForBookInternal, {
      bookId,
    });
    const main = characters[0];
    const heroDescription = main
      ?
       `${main.description}`
      : "the main character of the story";

    const isInfographic = book.bookStyle === "infographic";
    const trimHint = trimHintFor(book.trimSize, coverFormat);
    const editableDirection = (promptOverride ?? book.coverPrompt ?? "").trim();
    const coverTextBlock = `TEXT INSIDE THE ART:
The canvas MAY include natural in-scene text only where it belongs — a small sign, a book the hero holds, a note, a banner in the world, or a short label on a real prop. ${
      isInfographic
        ? `Because this is an explainer book, ALSO include 1–2 small anatomical or conceptual labels with leader lines that signal the book's educational subject.`
        : `Keep it diegetic — text that belongs in the world of the story, not floating labels or callouts.`
    } Hand-drawn kid-friendly lettering matched to the art style: ${book.artStyle}. Spell every word correctly. Short phrases only.

COVER TYPOGRAPHY SPACE (non-negotiable):
The app bakes the actual title near the top and author near the bottom after art generation. Do NOT render the exact title or author yourself. Do NOT create flat blank banners or rectangular title boxes. Instead, keep the upper 25% and lower 16% visually calm with soft sky, wall, glow, foliage blur, or gentle atmospheric background that still feels like part of the illustration. No readable text in those typography areas.`;

    const promptText = `${coverFormat === "ebook" ? "Ebook cover artwork" : "Front-cover artwork for a children's paperback"}. Format target: ${trimHint.label}, ${trimHint.aspect}. The final PNG will have title and author typography baked in by the app after generation - this model image is ART ONLY, with calm visual space reserved for typography.

HERO:
${heroDescription}

ORIGINAL BOOK IDEA:
${book.prompt}

USER COVER DIRECTION:
${editableDirection || "No extra cover direction. Create the strongest iconic cover moment from the story."}

SCENE & MOOD:
A signature moment from the story - the hero in their world, with strong emotional resonance and a clear narrative promise. Aim for a single iconic image a parent would recognize across a shelf.

COMPOSITION (critical for baked-in title and author typography):
- Show the FULL cover canvas - not a cropped zoom-in.
- Hero character fully inside the cover safe area: head, feet, and key props all visible.
- UPPER 25% of the canvas: visually simple, bright, and uncluttered for title typography. It must look like natural background, not a banner.
- LOWER 16% of the canvas: visually calm for author typography. It must look like natural foreground/background, not a banner.
- Middle area: the hero, the world, depth from foreground to background. Layered composition with a clear focal point.
- 6% clean print-safe margin on every edge for KDP trimming. No important faces or focal points at the extreme edges.

STYLE & FINISH:
${book.artStyle} children's-book cover illustration. Vivid, polished, professional. Confident color and brushwork, rich palette, eye-catching from across a room. Avoid: flat vector look, generic AI gloss, plastic skin, dead eyes, symmetrical mug-shot framing.

${coverTextBlock}`;

    let b64: string;
    if (chosen === "gpt-image-1") {
      b64 = await generateWithOpenAIImage({
        prompt: promptText,
        trimSize: book.trimSize,
        format: coverFormat,
      });
    } else {
      // nano-banana-pro: pull in main character reference if available
      await ensureCharacterReferences(ctx, bookId);
      const refParts: any[] = [];
      if (main.referenceImageStorageId) {
        const blob = await ctx.storage.get(main.referenceImageStorageId);
        if (blob) {
          refParts.push({
            inlineData: {
              mimeType: "image/png",
              data: await blobToBase64(blob),
            },
          });
        }
      }
      const result = await generateImageWithFallback({
        prompt: promptText,
        contents: [...refParts, { text: promptText }],
        aspectRatio: aspectRatioFor(book.trimSize, coverFormat),
        trimSize: book.trimSize,
        format: coverFormat,
      });
      b64 = result.b64;
    }
    const finalPng = await bakeCoverTypography(Buffer.from(b64, "base64"), {
      title: book.title || "Untitled",
      author: book.authorName?.trim() || "Anonymous",
      format: coverFormat,
    });
    const blob = new Blob([new Uint8Array(finalPng)], { type: "image/png" });
    const storageId = await ctx.storage.store(blob);

    await ctx.runMutation(internal.books.setCoverImage, {
      id: bookId,
      storageId,
      format: coverFormat,
      coverPrompt: editableDirection,
    });
    return { storageId, model: chosen, format: coverFormat };
  },
});

export const applyCoverTypography: ReturnType<typeof action> = action({
  args: {
    bookId: v.id("books"),
    format: v.optional(v.union(v.literal("print"), v.literal("ebook"))),
  },
  handler: async (ctx, { bookId, format }) => {
    const book = await requireBookOwner(ctx, bookId);
    const coverFormat: CoverFormat = format ?? "print";
    const sourceStorageId =
      coverFormat === "ebook" ? book.ebookCoverStorageId : book.coverStorageId;
    if (!sourceStorageId) {
      throw new Error("Generate a cover before applying title and author.");
    }

    const existing = await ctx.storage.get(sourceStorageId);
    if (!existing) throw new Error("Cover image not found.");

    const finalPng = await bakeCoverTypography(
      Buffer.from(await existing.arrayBuffer()),
      {
        title: book.title || "Untitled",
        author: book.authorName?.trim() || "Anonymous",
        format: coverFormat,
      },
    );
    const blob = new Blob([new Uint8Array(finalPng)], { type: "image/png" });
    const storageId = await ctx.storage.store(blob);

    await ctx.runMutation(internal.books.setCoverImage, {
      id: bookId,
      storageId,
      format: coverFormat,
      coverPrompt: book.coverPrompt ?? "",
    });

    return { storageId, format: coverFormat };
  },
});

export const runImagesJob = internalAction({
  args: { bookId: v.id("books"), jobId: v.id("jobs") },
  handler: async (ctx, { bookId, jobId }) => {
    try {
      const job = await ctx.runQuery(internal.jobs.getInternal, { id: jobId });
      if (!job || job.status !== "running") return { ok: false as const };
      await requireAllCharacterReferences(ctx, bookId);
      await ctx.runMutation(internal.jobs.appendMessage, {
        id: jobId,
        message: "Starting page image generation...",
      });
      await ctx.scheduler.runAfter(0, internal.imageGen.runImagesBatch, {
        bookId,
        jobId,
        cursor: 0,
        pass: 1,
      });
    } catch (err) {
      await ctx.runMutation(internal.jobs.finish, {
        id: jobId,
        status: "failed",
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  },
});

function needsPageImage(page: {
  imageStorageId?: Id<"_storage">;
  imageDirty?: boolean;
  status: "pending" | "generating" | "complete" | "failed";
}) {
  return !page.imageStorageId || !!page.imageDirty || page.status !== "complete";
}

export const runImagesBatch: ReturnType<typeof internalAction> = internalAction({
  args: {
    bookId: v.id("books"),
    jobId: v.id("jobs"),
    cursor: v.number(),
    pass: v.number(),
  },
  handler: async (ctx, { bookId, jobId, cursor, pass }) => {
    const maxPasses = 2;
    try {
      const job = await ctx.runQuery(internal.jobs.getInternal, { id: jobId });
      if (!job || job.status !== "running") {
        return { ok: true as const, paused: job?.status === "paused" };
      }
      const pages = (await ctx.runQuery(internal.pages.listForBookInternal, {
        bookId,
      })) as Doc<"pages">[];
      const sorted: Doc<"pages">[] = [...pages].sort(
        (a, b) => a.pageNumber - b.pageNumber,
      );
      const total = sorted.length;
      const completed = sorted.filter(
        (p) => p.imageStorageId && !p.imageDirty && p.status === "complete",
      ).length;
      await ctx.runMutation(internal.jobs.setProgress, {
        id: jobId,
        progress: Math.round((completed / Math.max(1, total)) * 100),
      });

      const next = sorted.find(
        (p) => p.pageNumber > cursor && needsPageImage(p),
      );

      if (next) {
        await ctx.runMutation(internal.jobs.appendMessage, {
          id: jobId,
          message: `Generating page ${next.pageNumber} of ${total} (pass ${pass}).`,
        });
        try {
          await generatePageImageInternal(ctx, next._id, jobId);
        } catch (err) {
          await ctx.runMutation(internal.pages.setStatus, {
            id: next._id,
            status: "failed",
          });
          await ctx.runMutation(internal.jobs.appendMessage, {
            id: jobId,
            message: `Page ${next.pageNumber} failed; continuing with the remaining pages.`,
          });
          console.warn("Page image generation failed", {
            bookId,
            pageNumber: next.pageNumber,
            error: err instanceof Error ? err.message : String(err),
          });
        }
        await ctx.scheduler.runAfter(0, internal.imageGen.runImagesBatch, {
          bookId,
          jobId,
          cursor: next.pageNumber,
          pass,
        });
        return { ok: true as const, continued: true as const };
      }

      const remaining = sorted.filter(needsPageImage);
      if (remaining.length > 0 && pass < maxPasses) {
        await ctx.runMutation(internal.jobs.appendMessage, {
          id: jobId,
          message: `Retrying ${remaining.length} unfinished page${
            remaining.length === 1 ? "" : "s"
          }.`,
        });
        await ctx.scheduler.runAfter(1000, internal.imageGen.runImagesBatch, {
          bookId,
          jobId,
          cursor: 0,
          pass: pass + 1,
        });
        return { ok: true as const, retrying: true as const };
      }

      if (remaining.length === 0) {
        await ctx.runMutation(internal.jobs.finish, { id: jobId, status: "complete" });
        await ctx.runMutation(internal.books.setStatus, {
          id: bookId,
          status: "complete",
        });
        return { ok: true as const, complete: true as const };
      } else {
        await ctx.runMutation(internal.jobs.finish, {
          id: jobId,
          status: "partial",
          error: `Still unfinished pages: ${remaining
            .map((p) => p.pageNumber)
            .join(", ")}`,
        });
        return { ok: false as const, unfinished: remaining.length };
      }
    } catch (err) {
      await ctx.runMutation(internal.jobs.finish, {
        id: jobId,
        status: "failed",
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  },
});
