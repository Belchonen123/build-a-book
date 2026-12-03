import { v } from "convex/values";
import { mutation, query, QueryCtx } from "./_generated/server";
import { Id } from "./_generated/dataModel";

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    return await ctx.storage.generateUploadUrl();
  },
});

async function userCanAccessStorage(
  ctx: QueryCtx,
  userId: string,
  storageId: Id<"_storage">,
) {
  const books = await ctx.db
    .query("books")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();

  for (const book of books) {
    if (
      book.coverStorageId === storageId ||
      book.ebookCoverStorageId === storageId ||
      book.interiorPdfStorageId === storageId ||
      book.coverPdfStorageId === storageId
    ) {
      return true;
    }

    const pages = await ctx.db
      .query("pages")
      .withIndex("by_book", (q) => q.eq("bookId", book._id))
      .collect();
    if (pages.some((p) => p.imageStorageId === storageId)) return true;

    const characters = await ctx.db
      .query("characters")
      .withIndex("by_book", (q) => q.eq("bookId", book._id))
      .collect();
    if (characters.some((c) => c.referenceImageStorageId === storageId)) {
      return true;
    }
  }

  const series = await ctx.db
    .query("series")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();
  for (const s of series) {
    const characters = await ctx.db
      .query("seriesCharacters")
      .withIndex("by_series", (q) => q.eq("seriesId", s._id))
      .collect();
    if (characters.some((c) => c.referenceImageStorageId === storageId)) {
      return true;
    }
  }

  return false;
}

export const getUrl = query({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, { storageId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    if (!(await userCanAccessStorage(ctx, identity.subject, storageId))) {
      return null;
    }
    return await ctx.storage.getUrl(storageId);
  },
});

export const getMeta = query({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, { storageId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    if (!(await userCanAccessStorage(ctx, identity.subject, storageId))) {
      return null;
    }
    const url = await ctx.storage.getUrl(storageId);
    const meta = await ctx.db.system
      .query("_storage")
      .filter((q) => q.eq(q.field("_id"), storageId))
      .unique();
    return { url, size: meta?.size ?? null };
  },
});

export const getBookAssetUrl = query({
  args: {
    bookId: v.id("books"),
    asset: v.union(
      v.literal("cover"),
      v.literal("ebookCover"),
      v.literal("interiorPdf"),
      v.literal("coverPdf"),
    ),
  },
  handler: async (ctx, { bookId, asset }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const book = await ctx.db.get(bookId);
    if (!book || book.userId !== identity.subject) return null;
    const storageId =
      asset === "cover"
        ? book.coverStorageId
        : asset === "ebookCover"
          ? book.ebookCoverStorageId
          : asset === "interiorPdf"
            ? book.interiorPdfStorageId
            : book.coverPdfStorageId;
    return storageId ? await ctx.storage.getUrl(storageId) : null;
  },
});

export const getPageImageUrl = query({
  args: { pageId: v.id("pages") },
  handler: async (ctx, { pageId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const page = await ctx.db.get(pageId);
    if (!page?.imageStorageId) return null;
    const book = await ctx.db.get(page.bookId);
    if (!book || book.userId !== identity.subject) return null;
    return await ctx.storage.getUrl(page.imageStorageId);
  },
});

export const getCharacterReferenceUrl = query({
  args: { characterId: v.id("characters") },
  handler: async (ctx, { characterId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const character = await ctx.db.get(characterId);
    if (!character?.referenceImageStorageId) return null;
    const book = await ctx.db.get(character.bookId);
    if (!book || book.userId !== identity.subject) return null;
    return await ctx.storage.getUrl(character.referenceImageStorageId);
  },
});

export const getSeriesCharacterReferenceUrl = query({
  args: { characterId: v.id("seriesCharacters") },
  handler: async (ctx, { characterId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const character = await ctx.db.get(characterId);
    if (!character?.referenceImageStorageId) return null;
    const series = await ctx.db.get(character.seriesId);
    if (!series || series.userId !== identity.subject) return null;
    return await ctx.storage.getUrl(character.referenceImageStorageId);
  },
});
