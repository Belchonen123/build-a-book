import { v } from "convex/values";
import { internalMutation, internalQuery, mutation, query } from "./_generated/server";

export const listForBook = query({
  args: { bookId: v.id("books") },
  handler: async (ctx, { bookId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const book = await ctx.db.get(bookId);
    if (!book || book.userId !== identity.subject) return [];
    return await ctx.db
      .query("pages")
      .withIndex("by_book", (q) => q.eq("bookId", bookId))
      .collect();
  },
});

export const updateText = mutation({
  args: { id: v.id("pages"), text: v.string() },
  handler: async (ctx, { id, text }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const page = await ctx.db.get(id);
    if (!page) throw new Error("Page not found");
    const book = await ctx.db.get(page.bookId);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(id, {
      text,
      imageDirty: true,
      status: page.status === "generating" ? "generating" : "pending",
      generationStartedAt:
        page.status === "generating" ? page.generationStartedAt : undefined,
    });
  },
});

export const listForBookInternal = internalQuery({
  args: { bookId: v.id("books") },
  handler: async (ctx, { bookId }) =>
    await ctx.db
      .query("pages")
      .withIndex("by_book", (q) => q.eq("bookId", bookId))
      .collect(),
});

export const updateImagePrompt = mutation({
  args: { id: v.id("pages"), imagePrompt: v.string() },
  handler: async (ctx, { id, imagePrompt }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const page = await ctx.db.get(id);
    if (!page) throw new Error("Page not found");
    const book = await ctx.db.get(page.bookId);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(id, {
      imagePrompt,
      imageDirty: true,
      status: page.status === "generating" ? "generating" : "pending",
      generationStartedAt:
        page.status === "generating" ? page.generationStartedAt : undefined,
    });
  },
});

export const updateLabel = mutation({
  args: {
    pageId: v.id("pages"),
    labelId: v.string(),
    text: v.optional(v.string()),
    anchorDescription: v.optional(v.string()),
  },
  handler: async (ctx, { pageId, labelId, text, anchorDescription }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const page = await ctx.db.get(pageId);
    if (!page) throw new Error("Page not found");
    const book = await ctx.db.get(page.bookId);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(pageId, {
      labels: (page.labels ?? []).map((label) => {
        if (label.id !== labelId) return label;
        const next = {
          ...label,
          ...(text !== undefined ? { text } : {}),
          ...(anchorDescription !== undefined
            ? {
                anchorDescription,
                detectedPosition: undefined,
                confidence: undefined,
              }
            : {}),
        };
        return next;
      }),
    });
  },
});

export const addInfographicLabel = mutation({
  args: {
    pageId: v.id("pages"),
    text: v.string(),
    anchorDescription: v.string(),
  },
  handler: async (ctx, { pageId, text, anchorDescription }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const page = await ctx.db.get(pageId);
    if (!page) throw new Error("Page not found");
    const book = await ctx.db.get(page.bookId);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    const labels = page.labels ?? [];
    if (labels.length >= 6) throw new Error("Infographic pages support up to 6 labels.");
    await ctx.db.patch(pageId, {
      pageType: "infographic",
      labels: [
        ...labels,
        {
          id: `label-${Date.now()}-${labels.length + 1}`,
          text,
          anchorDescription,
        },
      ],
    });
  },
});

export const removeInfographicLabel = mutation({
  args: { pageId: v.id("pages"), labelId: v.string() },
  handler: async (ctx, { pageId, labelId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const page = await ctx.db.get(pageId);
    if (!page) throw new Error("Page not found");
    const book = await ctx.db.get(page.bookId);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(pageId, {
      labels: (page.labels ?? []).filter((label) => label.id !== labelId),
    });
  },
});

export const setLabelPositionOverride = mutation({
  args: {
    pageId: v.id("pages"),
    labelId: v.string(),
    position: v.object({ x: v.number(), y: v.number() }),
  },
  handler: async (ctx, { pageId, labelId, position }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const page = await ctx.db.get(pageId);
    if (!page) throw new Error("Page not found");
    const book = await ctx.db.get(page.bookId);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(pageId, {
      labels: (page.labels ?? []).map((label) =>
        label.id === labelId
          ? {
              ...label,
              positionOverride: {
                x: Math.max(0, Math.min(1, position.x)),
                y: Math.max(0, Math.min(1, position.y)),
              },
            }
          : label,
      ),
    });
  },
});

export const setInfographicLabels = mutation({
  args: {
    pageId: v.id("pages"),
    labels: v.array(
      v.object({
        id: v.string(),
        text: v.string(),
        anchorDescription: v.string(),
      }),
    ),
  },
  handler: async (ctx, { pageId, labels }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const page = await ctx.db.get(pageId);
    if (!page) throw new Error("Page not found");
    const book = await ctx.db.get(page.bookId);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(pageId, {
      pageType: "infographic",
      labels,
      imageDirty: true,
      status: page.status === "generating" ? "generating" : "pending",
      generationStartedAt:
        page.status === "generating" ? page.generationStartedAt : undefined,
    });
  },
});

export const setNarrativePageType = mutation({
  args: { pageId: v.id("pages") },
  handler: async (ctx, { pageId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const page = await ctx.db.get(pageId);
    if (!page) throw new Error("Page not found");
    const book = await ctx.db.get(page.bookId);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(pageId, {
      pageType: "narrative",
      labels: undefined,
      imageStorageId: page.baseImageStorageId ?? page.imageStorageId,
      imageDirty: false,
      status: page.baseImageStorageId || page.imageStorageId ? "complete" : "pending",
      generationStartedAt: undefined,
    });
  },
});

export const recoverImageGeneration = mutation({
  args: { id: v.id("pages") },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const page = await ctx.db.get(id);
    if (!page) throw new Error("Page not found");
    const book = await ctx.db.get(page.bookId);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    if (page.status !== "generating") return { recovered: false };
    await ctx.db.patch(id, {
      status: "failed",
      imageDirty: true,
      generationStartedAt: undefined,
    });
    return { recovered: true };
  },
});

export const unpackJsonStoryPage = mutation({
  args: { bookId: v.id("books") },
  handler: async (ctx, { bookId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const book = await ctx.db.get(bookId);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");

    const pages = await ctx.db
      .query("pages")
      .withIndex("by_book", (q) => q.eq("bookId", bookId))
      .collect();
    const sorted = [...pages].sort((a, b) => a.pageNumber - b.pageNumber);
    if (sorted.length !== 1) {
      return { repaired: false, count: sorted.length };
    }

    const packedPage = sorted[0];
    if (!packedPage) return { repaired: false, count: 0 };
    const packed = packedPage.text.trim();
    if (!packed.startsWith("[") || !packed.includes('"text"')) {
      return { repaired: false, count: sorted.length };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(packed);
    } catch {
      const start = packed.indexOf("[");
      const end = packed.lastIndexOf("]");
      if (start < 0 || end <= start) {
        return { repaired: false, count: sorted.length };
      }
      try {
        parsed = JSON.parse(packed.slice(start, end + 1));
      } catch {
        return { repaired: false, count: sorted.length };
      }
    }
    if (!Array.isArray(parsed)) return { repaired: false, count: sorted.length };

    const ARC_VALUES = new Set([
      "setup",
      "first_try",
      "complication",
      "setback",
      "turn",
      "climax",
      "resolution",
    ]);
    type CleanPage = {
      text: string;
      imagePrompt: string;
      arcPosition:
        | "setup"
        | "first_try"
        | "complication"
        | "setback"
        | "turn"
        | "climax"
        | "resolution"
        | undefined;
      emotionalBeat: string | undefined;
      sensoryAnchors: string[] | undefined;
      pageType: "narrative" | "infographic" | undefined;
      labels:
        | Array<{
            id: string;
            text: string;
            anchorDescription: string;
          }>
        | undefined;
    };

    const cleaned = parsed
      .map((entry) => {
        if (typeof entry !== "object" || entry === null) return null;
        const obj = entry as Record<string, unknown>;
        const text = typeof obj.text === "string" ? obj.text.trim() : "";
        if (!text) return null;
        const imagePrompt =
          typeof obj.imagePrompt === "string" && obj.imagePrompt.trim()
            ? obj.imagePrompt.trim()
            : `SHOT: medium. SUBJECT: the focal character acting out this page: ${text.slice(0, 220)}. ENVIRONMENT: faithful to the page text. LIGHT: natural storybook light. MOOD: attentive. PALETTE: warm neutrals plus one story-specific accent, children's-book illustration.`;
        const arc =
          typeof obj.arcPosition === "string" && ARC_VALUES.has(obj.arcPosition)
            ? (obj.arcPosition as
                | "setup"
                | "first_try"
                | "complication"
                | "setback"
                | "turn"
                | "climax"
                | "resolution")
            : undefined;
        const emotionalBeat =
          typeof obj.emotionalBeat === "string" && obj.emotionalBeat.trim()
            ? obj.emotionalBeat.trim()
            : undefined;
        const sensoryAnchors = Array.isArray(obj.sensoryAnchors)
          ? obj.sensoryAnchors
              .filter((anchor): anchor is string => typeof anchor === "string")
              .map((anchor) => anchor.trim())
              .filter((anchor) => anchor.length > 0)
          : undefined;
        const pageType =
          obj.pageType === "infographic"
            ? ("infographic" as const)
            : obj.pageType === "narrative"
              ? ("narrative" as const)
              : undefined;
        const labels =
          pageType === "infographic" && Array.isArray(obj.labels)
            ? obj.labels
                .map((label, index) => {
                  if (typeof label !== "object" || label === null) return null;
                  const raw = label as Record<string, unknown>;
                  const labelText =
                    typeof raw.text === "string" ? raw.text.trim() : "";
                  const anchorDescription =
                    typeof raw.anchorDescription === "string"
                      ? raw.anchorDescription.trim()
                      : "";
                  if (!labelText || !anchorDescription) return null;
                  return {
                    id:
                      typeof raw.id === "string" && raw.id.trim()
                        ? raw.id.trim()
                        : `label-${index + 1}`,
                    text: labelText,
                    anchorDescription,
                  };
                })
                .filter(
                  (
                    label,
                  ): label is {
                    id: string;
                    text: string;
                    anchorDescription: string;
                  } => label !== null,
                )
            : undefined;
        return {
          text,
          imagePrompt,
          arcPosition: arc,
          emotionalBeat,
          sensoryAnchors:
            sensoryAnchors && sensoryAnchors.length > 0
              ? sensoryAnchors
              : undefined,
          pageType,
          labels: labels && labels.length > 0 ? labels : undefined,
        };
      })
      .filter((page): page is CleanPage => page !== null);

    if (cleaned.length <= 1) return { repaired: false, count: sorted.length };

    for (const page of sorted) await ctx.db.delete(page._id);
    for (const [i, page] of cleaned.entries()) {
      await ctx.db.insert("pages", {
        bookId,
        pageNumber: i + 1,
        text: page.text,
        imagePrompt: page.imagePrompt,
        status: "pending",
        pageType: page.pageType ?? "narrative",
        labels:
          page.pageType === "infographic" && page.labels
            ? page.labels
            : undefined,
        arcPosition: page.arcPosition,
        emotionalBeat: page.emotionalBeat,
        sensoryAnchors: page.sensoryAnchors,
      });
    }

    return { repaired: true, count: cleaned.length };
  },
});

export const getInternal = internalQuery({
  args: { id: v.id("pages") },
  handler: async (ctx, { id }) => await ctx.db.get(id),
});

export const setStatus = internalMutation({
  args: {
    id: v.id("pages"),
    status: v.union(
      v.literal("pending"),
      v.literal("generating"),
      v.literal("complete"),
      v.literal("failed"),
    ),
  },
  handler: async (ctx, { id, status }) => {
    await ctx.db.patch(id, {
      status,
      generationStartedAt: status === "generating" ? Date.now() : undefined,
    });
  },
});

export const setImage = internalMutation({
  args: { id: v.id("pages"), storageId: v.id("_storage") },
  handler: async (ctx, { id, storageId }) => {
    await ctx.db.patch(id, {
      imageStorageId: storageId,
      imageDirty: false,
      status: "complete",
      generationStartedAt: undefined,
    });
  },
});

export const setBaseImage = internalMutation({
  args: { id: v.id("pages"), storageId: v.id("_storage") },
  handler: async (ctx, { id, storageId }) => {
    await ctx.db.patch(id, { baseImageStorageId: storageId });
  },
});

export const setInfographicDetectionResults = internalMutation({
  args: {
    id: v.id("pages"),
    labels: v.array(
      v.object({
        id: v.string(),
        text: v.string(),
        anchorDescription: v.string(),
        positionOverride: v.optional(v.object({ x: v.number(), y: v.number() })),
        detectedPosition: v.optional(v.object({ x: v.number(), y: v.number() })),
        confidence: v.optional(v.number()),
      }),
    ),
  },
  handler: async (ctx, { id, labels }) => {
    await ctx.db.patch(id, { labels });
  },
});

export const demoteInfographic = internalMutation({
  args: {
    id: v.id("pages"),
    imageStorageId: v.optional(v.id("_storage")),
  },
  handler: async (ctx, { id, imageStorageId }) => {
    await ctx.db.patch(id, {
      pageType: "narrative",
      labels: undefined,
      imageStorageId,
      imageDirty: false,
      status: "complete",
      generationStartedAt: undefined,
    });
  },
});

export const writeImagePrompts = internalMutation({
  args: {
    prompts: v.array(
      v.object({
        id: v.id("pages"),
        imagePrompt: v.string(),
        arcPosition: v.optional(v.string()),
        emotionalBeat: v.optional(v.string()),
        sensoryAnchors: v.optional(v.array(v.string())),
      }),
    ),
  },
  handler: async (ctx, { prompts }) => {
    const ARC_VALUES = new Set([
      "setup",
      "first_try",
      "complication",
      "setback",
      "turn",
      "climax",
      "resolution",
    ]);
    for (const p of prompts) {
      const page = await ctx.db.get(p.id);
      const arc =
        p.arcPosition && ARC_VALUES.has(p.arcPosition)
          ? (p.arcPosition as
              | "setup"
              | "first_try"
              | "complication"
              | "setback"
              | "turn"
              | "climax"
              | "resolution")
          : undefined;
      await ctx.db.patch(p.id, {
        imagePrompt: p.imagePrompt,
        imageDirty: true,
        status: page?.status === "generating" ? "generating" : "pending",
        generationStartedAt:
          page?.status === "generating" ? page.generationStartedAt : undefined,
        ...(arc !== undefined ? { arcPosition: arc } : {}),
        ...(p.emotionalBeat?.trim()
          ? { emotionalBeat: p.emotionalBeat.trim() }
          : {}),
        ...(p.sensoryAnchors && p.sensoryAnchors.length > 0
          ? { sensoryAnchors: p.sensoryAnchors }
          : {}),
      });
    }
  },
});
