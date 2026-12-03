import {
  internalMutation,
  internalQuery,
  MutationCtx,
  mutation,
  query,
} from "./_generated/server";
import { v } from "convex/values";
import { Id } from "./_generated/dataModel";

type StoryWritePage = {
  text: string;
  imagePrompt: string;
  arcPosition?: string;
  emotionalBeat?: string;
  sensoryAnchors?: string[];
  pageType?: "narrative" | "infographic";
  labels?: Array<{
    id: string;
    text: string;
    anchorDescription: string;
  }>;
};

/** Normalize a character name for dedupe: strip punctuation, collapse whitespace, lowercase.
 *  "Dr. Gabe Sosne" and "Dr Gabe Sosne" both normalize to "dr gabe sosne". */
function normalizeName(name: string): string {
  return name
    .replace(/[^a-z0-9\s]/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function parsePackedPages(text: string): unknown {
  const trimmed = text.trim();
  if (!trimmed || !trimmed.includes('"text"')) return null;
  const start = trimmed.indexOf("[");
  const end = trimmed.lastIndexOf("]");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(trimmed.slice(start, end + 1));
  } catch {
    return null;
  }
}

function validString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function unpackPackedStoryPages(pages: StoryWritePage[]): StoryWritePage[] {
  const expanded = pages.flatMap((page) => {
    const parsed = parsePackedPages(page.text);
    if (!Array.isArray(parsed) || parsed.length <= 1) return [page];

    const unpacked = parsed
      .map((entry, index): StoryWritePage | null => {
        if (typeof entry !== "object" || entry === null) return null;
        const obj = entry as Record<string, unknown>;
        const text = validString(obj.text);
        if (!text) return null;
        const imagePrompt =
          validString(obj.imagePrompt) ??
          validString(obj.image_prompt) ??
          page.imagePrompt;
        const rawPageType = validString(obj.pageType) ?? validString(obj.page_type);
        const pageType =
          rawPageType === "infographic" || rawPageType === "narrative"
            ? rawPageType
            : page.pageType;
        const labels = Array.isArray(obj.labels)
          ? obj.labels
              .map((label, labelIndex) => {
                if (typeof label !== "object" || label === null) return null;
                const raw = label as Record<string, unknown>;
                const labelText = validString(raw.text);
                const anchorDescription = validString(raw.anchorDescription);
                if (!labelText || !anchorDescription) return null;
                return {
                  id: validString(raw.id) ?? `label-${index + 1}-${labelIndex + 1}`,
                  text: labelText,
                  anchorDescription,
                };
              })
              .filter((label): label is NonNullable<typeof label> => label !== null)
          : page.labels;
        const sensoryAnchors = Array.isArray(obj.sensoryAnchors)
          ? obj.sensoryAnchors
              .filter((anchor): anchor is string => typeof anchor === "string")
              .map((anchor) => anchor.trim())
              .filter(Boolean)
          : page.sensoryAnchors;

        return {
          text,
          imagePrompt,
          arcPosition: validString(obj.arcPosition) ?? page.arcPosition,
          emotionalBeat: validString(obj.emotionalBeat) ?? page.emotionalBeat,
          sensoryAnchors: sensoryAnchors && sensoryAnchors.length > 0 ? sensoryAnchors : undefined,
          pageType,
          labels: labels && labels.length > 0 ? labels : undefined,
        };
      })
      .filter((entry): entry is StoryWritePage => entry !== null);

    return unpacked.length > 1 ? unpacked : [page];
  });

  return expanded.length > pages.length ? expanded : pages;
}

async function isStorageReferencedOutsideBook(
  ctx: MutationCtx,
  storageId: Id<"_storage">,
  deletingBookId: Id<"books">,
) {
  const books = await ctx.db.query("books").collect();
  if (
    books.some(
      (book) =>
        book._id !== deletingBookId &&
        (book.coverStorageId === storageId ||
          book.interiorPdfStorageId === storageId ||
          book.coverPdfStorageId === storageId),
    )
  ) {
    return true;
  }

  const seriesCharacters = await ctx.db.query("seriesCharacters").collect();
  if (
    seriesCharacters.some(
      (character) => character.referenceImageStorageId === storageId,
    )
  ) {
    return true;
  }

  for (const book of books) {
    if (book._id === deletingBookId) continue;

    const [pages, characters] = await Promise.all([
      ctx.db
        .query("pages")
        .withIndex("by_book", (q) => q.eq("bookId", book._id))
        .collect(),
      ctx.db
        .query("characters")
        .withIndex("by_book", (q) => q.eq("bookId", book._id))
        .collect(),
    ]);

    if (pages.some((page) => page.imageStorageId === storageId)) return true;
    if (
      characters.some(
        (character) => character.referenceImageStorageId === storageId,
      )
    ) {
      return true;
    }
  }

  return false;
}

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    return await ctx.db
      .query("books")
      .withIndex("by_user", (q) => q.eq("userId", identity.subject))
      .order("desc")
      .collect();
  },
});

export const create = mutation({
  args: {
    prompt: v.string(),
    ageRange: v.string(),
    artStyle: v.string(),
    trimSize: v.string(),
    pageCount: v.number(),
    title: v.optional(v.string()),
    authorName: v.optional(v.string()),
    seriesId: v.optional(v.id("series")),
    bookStyle: v.optional(
      v.union(v.literal("narrative"), v.literal("infographic")),
    ),
    disableInfographics: v.optional(v.boolean()),
    initialCharacter: v.optional(
      v.object({
        name: v.string(),
        description: v.string(),
        referenceImageStorageId: v.optional(v.id("_storage")),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");

    if (args.seriesId) {
      const s = await ctx.db.get(args.seriesId);
      if (!s || s.userId !== identity.subject) {
        throw new Error("Series not found");
      }
    }

    const title = (args.title ?? "").trim();
    const authorName = (args.authorName ?? "").trim();
    const initial = args.initialCharacter;

    const bookId = await ctx.db.insert("books", {
      userId: identity.subject,
      seriesId: args.seriesId,
      title,
      authorName,
      prompt: args.prompt,
      ageRange: args.ageRange,
      artStyle: args.artStyle,
      trimSize: args.trimSize,
      pageCount: args.pageCount,
      bookStyle: args.bookStyle,
      disableInfographics: args.disableInfographics,
      interiorLayout: "alternating_text_image",
      status: "draft",
      paid: false,
      createdAt: Date.now(),
    });

    // Copy series characters into this book so identity carries across the series.
    if (args.seriesId) {
      const seriesChars = await ctx.db
        .query("seriesCharacters")
        .withIndex("by_series", (q) => q.eq("seriesId", args.seriesId!))
        .collect();
      for (const sc of seriesChars) {
        await ctx.db.insert("characters", {
          bookId,
          name: sc.name,
          description: sc.description,
          referenceImageStorageId: sc.referenceImageStorageId,
          referenceDescriptionSnapshot: sc.referenceDescriptionSnapshot,
          sourceSeriesCharacterId: sc._id,
        });
      }
    }

    // Series books copy series characters above; standalone books may start with
    // one uploaded character reference, but only if the user actually named it.
    if (!args.seriesId && initial?.name.trim()) {
      await ctx.db.insert("characters", {
        bookId,
        name: initial.name.trim(),
        description: initial.description.trim(),
        referenceImageStorageId: initial.referenceImageStorageId,
        referenceDescriptionSnapshot: initial.referenceImageStorageId
          ? initial.description.trim()
          : undefined,
      });
    }

    return bookId;
  },
});

export const get = query({
  args: { id: v.id("books") },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const book = await ctx.db.get(id);
    if (!book || book.userId !== identity.subject) return null;
    return book;
  },
});

export const getInternal = internalQuery({
  args: { id: v.id("books") },
  handler: async (ctx, { id }) => await ctx.db.get(id),
});

export const setStatus = internalMutation({
  args: {
    id: v.id("books"),
    status: v.union(
      v.literal("draft"),
      v.literal("generating"),
      v.literal("complete"),
      v.literal("failed"),
    ),
  },
  handler: async (ctx, { id, status }) => {
    await ctx.db.patch(id, { status });
  },
});

export const writeStoryResult = internalMutation({
  args: {
    id: v.id("books"),
    title: v.string(),
    characters: v.array(v.object({ name: v.string(), description: v.string() })),
    pages: v.array(
      v.object({
        text: v.string(),
        imagePrompt: v.string(),
        arcPosition: v.optional(v.string()),
        emotionalBeat: v.optional(v.string()),
        sensoryAnchors: v.optional(v.array(v.string())),
        pageType: v.optional(
          v.union(v.literal("narrative"), v.literal("infographic")),
        ),
        labels: v.optional(
          v.array(
            v.object({
              id: v.string(),
              text: v.string(),
              anchorDescription: v.string(),
            }),
          ),
        ),
      }),
    ),
  },
  handler: async (ctx, { id, title, characters, pages }) => {
    const normalizedPages = unpackPackedStoryPages(pages);
    const existing = await ctx.db.get(id);
    if (!existing) throw new Error("Book not found");
    const finalTitle = existing.title.trim() ? existing.title : title;
    await ctx.db.patch(id, { title: finalTitle, status: "draft" });

    // Wipe any existing pages first — handles regenerate / retry-after-failure
    // cleanly without producing duplicate page numbers.
    const existingPages = await ctx.db
      .query("pages")
      .withIndex("by_book", (q) => q.eq("bookId", id))
      .collect();
    for (const p of existingPages) await ctx.db.delete(p._id);

    // Insert any character we don't already have (deduped by NORMALIZED name).
    // Series books start with imported cast; story can add new side characters
    // and we want them in the bible too so identity stays locked.
    const existingChars = await ctx.db
      .query("characters")
      .withIndex("by_book", (q) => q.eq("bookId", id))
      .collect();
    const existingNames = new Set(existingChars.map((c) => normalizeName(c.name)));
    for (const c of characters) {
      const key = normalizeName(c.name);
      if (!key || existingNames.has(key)) continue;
      await ctx.db.insert("characters", {
        bookId: id,
        name: c.name,
        description: c.description,
      });
      existingNames.add(key);
    }

    const ARC_VALUES = new Set([
      "setup",
      "first_try",
      "complication",
      "setback",
      "turn",
      "climax",
      "resolution",
    ]);
    for (let i = 0; i < normalizedPages.length; i++) {
      const p = normalizedPages[i];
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
      await ctx.db.insert("pages", {
        bookId: id,
        pageNumber: i + 1,
        text: p.text,
        imagePrompt: p.imagePrompt,
        status: "pending",
        pageType: p.pageType ?? "narrative",
        labels:
          p.pageType === "infographic" && p.labels && p.labels.length > 0
            ? p.labels
            : undefined,
        arcPosition: arc,
        emotionalBeat: p.emotionalBeat?.trim() || undefined,
        sensoryAnchors:
          p.sensoryAnchors && p.sensoryAnchors.length > 0
            ? p.sensoryAnchors
            : undefined,
      });
    }
  },
});

export const updateTitle = mutation({
  args: { id: v.id("books"), title: v.string() },
  handler: async (ctx, { id, title }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const book = await ctx.db.get(id);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(id, { title });
  },
});

export const remove = mutation({
  args: { id: v.id("books") },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const book = await ctx.db.get(id);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");

    const pages = await ctx.db
      .query("pages")
      .withIndex("by_book", (q) => q.eq("bookId", id))
      .collect();
    const chars = await ctx.db
      .query("characters")
      .withIndex("by_book", (q) => q.eq("bookId", id))
      .collect();
    const storageIds = new Set<Id<"_storage">>();
    if (book.coverStorageId) storageIds.add(book.coverStorageId);
    if (book.ebookCoverStorageId) storageIds.add(book.ebookCoverStorageId);
    if (book.interiorPdfStorageId) storageIds.add(book.interiorPdfStorageId);
    if (book.coverPdfStorageId) storageIds.add(book.coverPdfStorageId);
    for (const p of pages) {
      if (p.imageStorageId) storageIds.add(p.imageStorageId);
    }
    for (const c of chars) {
      if (c.referenceImageStorageId) storageIds.add(c.referenceImageStorageId);
    }
    for (const storageId of storageIds) {
      try {
        if (await isStorageReferencedOutsideBook(ctx, storageId, id)) {
          continue;
        }
        await ctx.storage.delete(storageId);
      } catch (err) {
        console.warn("Failed to delete storage asset", storageId, err);
      }
    }

    // Cascade: pages, characters, jobs
    for (const p of pages) await ctx.db.delete(p._id);
    for (const c of chars) await ctx.db.delete(c._id);

    const jobs = await ctx.db
      .query("jobs")
      .withIndex("by_book", (q) => q.eq("bookId", id))
      .collect();
    for (const j of jobs) await ctx.db.delete(j._id);

    await ctx.db.delete(id);
  },
});

export const updateAuthor = mutation({
  args: { id: v.id("books"), authorName: v.string() },
  handler: async (ctx, { id, authorName }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const book = await ctx.db.get(id);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(id, { authorName });
  },
});

export const updatePrompt = mutation({
  args: { id: v.id("books"), prompt: v.string() },
  handler: async (ctx, { id, prompt }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const book = await ctx.db.get(id);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(id, { prompt });
  },
});

export const updateCoverPrompt = mutation({
  args: { id: v.id("books"), coverPrompt: v.string() },
  handler: async (ctx, { id, coverPrompt }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const book = await ctx.db.get(id);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(id, { coverPrompt });
  },
});

export const updateDedication = mutation({
  args: { id: v.id("books"), dedication: v.string() },
  handler: async (ctx, { id, dedication }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const book = await ctx.db.get(id);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(id, { dedication });
  },
});

export const updateInteriorLayout = mutation({
  args: {
    id: v.id("books"),
    interiorLayout: v.union(
      v.literal("alternating_text_image"),
      v.literal("image_above_text"),
      v.literal("overlay"),
    ),
  },
  handler: async (ctx, { id, interiorLayout }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const book = await ctx.db.get(id);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(id, { interiorLayout });
  },
});

export const setInteriorPdf = internalMutation({
  args: { id: v.id("books"), storageId: v.id("_storage") },
  handler: async (ctx, { id, storageId }) => {
    await ctx.db.patch(id, { interiorPdfStorageId: storageId });
  },
});

export const setCoverPdf = internalMutation({
  args: { id: v.id("books"), storageId: v.id("_storage") },
  handler: async (ctx, { id, storageId }) => {
    await ctx.db.patch(id, { coverPdfStorageId: storageId });
  },
});

export const setBackCoverBlurb = internalMutation({
  args: { id: v.id("books"), blurb: v.string() },
  handler: async (ctx, { id, blurb }) => {
    await ctx.db.patch(id, { backCoverBlurb: blurb });
  },
});

export const updateBackCoverBlurb = mutation({
  args: { id: v.id("books"), blurb: v.string() },
  handler: async (ctx, { id, blurb }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const book = await ctx.db.get(id);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(id, { backCoverBlurb: blurb });
  },
});

export const updateSubtitle = mutation({
  args: { id: v.id("books"), subtitle: v.string() },
  handler: async (ctx, { id, subtitle }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const book = await ctx.db.get(id);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(id, { subtitle });
  },
});

export const updateAuthorBioSeed = mutation({
  args: { id: v.id("books"), seed: v.string() },
  handler: async (ctx, { id, seed }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const book = await ctx.db.get(id);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(id, { authorBioSeed: seed });
  },
});

export const updateAboutAuthor = mutation({
  args: { id: v.id("books"), aboutAuthor: v.string() },
  handler: async (ctx, { id, aboutAuthor }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const book = await ctx.db.get(id);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(id, { aboutAuthor });
  },
});

export const updateKdpKeywords = mutation({
  args: { id: v.id("books"), keywords: v.array(v.string()) },
  handler: async (ctx, { id, keywords }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const book = await ctx.db.get(id);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(id, { kdpKeywords: keywords });
  },
});

export const setAboutAuthorInternal = internalMutation({
  args: { id: v.id("books"), aboutAuthor: v.string() },
  handler: async (ctx, { id, aboutAuthor }) => {
    await ctx.db.patch(id, { aboutAuthor });
  },
});

export const setKdpMetaInternal = internalMutation({
  args: {
    id: v.id("books"),
    keywords: v.optional(v.array(v.string())),
    categoriesSuggestion: v.optional(v.string()),
    subtitle: v.optional(v.string()),
  },
  handler: async (ctx, { id, keywords, categoriesSuggestion, subtitle }) => {
    const patch: any = {};
    if (keywords !== undefined) patch.kdpKeywords = keywords;
    if (categoriesSuggestion !== undefined) patch.kdpCategoriesSuggestion = categoriesSuggestion;
    if (subtitle !== undefined) patch.subtitle = subtitle;
    await ctx.db.patch(id, patch);
  },
});

export const appendCharactersInternal = internalMutation({
  args: {
    bookId: v.id("books"),
    characters: v.array(
      v.object({ name: v.string(), description: v.string() }),
    ),
  },
  handler: async (ctx, { bookId, characters }) => {
    const existing = await ctx.db
      .query("characters")
      .withIndex("by_book", (q) => q.eq("bookId", bookId))
      .collect();
    const existingNames = new Set(existing.map((c) => normalizeName(c.name)));
    let added = 0;
    for (const c of characters) {
      const key = normalizeName(c.name);
      if (!key || existingNames.has(key)) continue;
      await ctx.db.insert("characters", {
        bookId,
        name: c.name,
        description: c.description,
      });
      existingNames.add(key);
      added++;
    }
    return added;
  },
});

export const setBookStyleInternal = internalMutation({
  args: {
    id: v.id("books"),
    bookStyle: v.union(v.literal("narrative"), v.literal("infographic")),
  },
  handler: async (ctx, { id, bookStyle }) => {
    await ctx.db.patch(id, { bookStyle });
  },
});

export const setCoverImage = internalMutation({
  args: {
    id: v.id("books"),
    storageId: v.id("_storage"),
    format: v.optional(v.union(v.literal("print"), v.literal("ebook"))),
    coverPrompt: v.optional(v.string()),
  },
  handler: async (ctx, { id, storageId, format, coverPrompt }) => {
    const patch: {
      coverStorageId?: Id<"_storage">;
      ebookCoverStorageId?: Id<"_storage">;
      coverPrompt?: string;
    } =
      format === "ebook"
        ? { ebookCoverStorageId: storageId }
        : { coverStorageId: storageId };
    if (coverPrompt !== undefined) patch.coverPrompt = coverPrompt;
    await ctx.db.patch(id, patch);
  },
});

export const recordJobError = internalMutation({
  args: {
    bookId: v.id("books"),
    jobType: v.union(v.literal("story"), v.literal("images"), v.literal("pdf")),
    error: v.string(),
  },
  handler: async (ctx, { bookId, jobType, error }) => {
    await ctx.db.insert("jobs", {
      bookId,
      jobType,
      status: "failed",
      progress: 0,
      error,
      createdAt: Date.now(),
    });
    if (jobType === "story") {
      const pages = await ctx.db
        .query("pages")
        .withIndex("by_book", (q) => q.eq("bookId", bookId))
        .take(1);
      if (pages.length === 0) {
        await ctx.db.patch(bookId, { status: "failed" });
      }
    }
  },
});
