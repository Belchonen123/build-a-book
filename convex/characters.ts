import { v } from "convex/values";
import {
  internalMutation,
  internalQuery,
  MutationCtx,
  mutation,
  query,
} from "./_generated/server";
import { Id } from "./_generated/dataModel";

function normalizeName(name: string): string {
  return name
    .replace(/[^a-z0-9\s]/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

async function propagateBookReferenceToSeries(
  ctx: MutationCtx,
  characterId: Id<"characters">,
  storageId: Id<"_storage">,
  descriptionSnapshot: string,
) {
  const character = await ctx.db.get(characterId);
  if (!character) return;
  const book = await ctx.db.get(character.bookId);
  if (!book?.seriesId) return;

  const seriesCharacters = await ctx.db
    .query("seriesCharacters")
    .withIndex("by_series", (q) => q.eq("seriesId", book.seriesId!))
    .collect();
  const source =
    (character.sourceSeriesCharacterId
      ? seriesCharacters.find((c) => c._id === character.sourceSeriesCharacterId)
      : undefined) ??
    seriesCharacters.find((c) => normalizeName(c.name) === normalizeName(character.name));

  if (!source) return;

  if (!source.referenceImageStorageId) {
    await ctx.db.patch(source._id, {
      referenceImageStorageId: storageId,
      referenceDescriptionSnapshot: descriptionSnapshot,
    });
  }

  const books = await ctx.db
    .query("books")
    .withIndex("by_series", (q) => q.eq("seriesId", book.seriesId!))
    .collect();
  for (const siblingBook of books) {
    const siblingCharacters = await ctx.db
      .query("characters")
      .withIndex("by_book", (q) => q.eq("bookId", siblingBook._id))
      .collect();
    for (const sibling of siblingCharacters) {
      const sameSource =
        sibling.sourceSeriesCharacterId === source._id ||
        normalizeName(sibling.name) === normalizeName(source.name);
      if (!sameSource || sibling.referenceImageStorageId) continue;
      await ctx.db.patch(sibling._id, {
        referenceImageStorageId: storageId,
        referenceDescriptionSnapshot: descriptionSnapshot,
        sourceSeriesCharacterId: source._id,
      });
    }
  }
}

export const listForBook = query({
  args: { bookId: v.id("books") },
  handler: async (ctx, { bookId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const book = await ctx.db.get(bookId);
    if (!book || book.userId !== identity.subject) return [];
    return await ctx.db
      .query("characters")
      .withIndex("by_book", (q) => q.eq("bookId", bookId))
      .collect();
  },
});

export const update = mutation({
  args: {
    id: v.id("characters"),
    name: v.string(),
    description: v.string(),
  },
  handler: async (ctx, { id, name, description }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const character = await ctx.db.get(id);
    if (!character) throw new Error("Character not found");
    const book = await ctx.db.get(character.bookId);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(id, { name, description });
  },
});

export const setUploadedReferenceImage = mutation({
  args: {
    id: v.id("characters"),
    storageId: v.id("_storage"),
    descriptionSnapshot: v.string(),
  },
  handler: async (ctx, { id, storageId, descriptionSnapshot }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const character = await ctx.db.get(id);
    if (!character) throw new Error("Character not found");
    const book = await ctx.db.get(character.bookId);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(id, {
      referenceImageStorageId: storageId,
      referenceDescriptionSnapshot: descriptionSnapshot,
    });
    await propagateBookReferenceToSeries(ctx, id, storageId, descriptionSnapshot);
  },
});

export const remove = mutation({
  args: { id: v.id("characters") },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const character = await ctx.db.get(id);
    if (!character) return;
    const book = await ctx.db.get(character.bookId);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.delete(id);
  },
});

export const syncSeriesReferences = mutation({
  args: { bookId: v.id("books") },
  handler: async (ctx, { bookId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");

    const book = await ctx.db.get(bookId);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    if (!book.seriesId) return { updated: 0 };

    const series = await ctx.db.get(book.seriesId);
    if (!series || series.userId !== identity.subject) throw new Error("Forbidden");

    const [bookCharacters, seriesCharacters, seriesBooks] = await Promise.all([
      ctx.db
        .query("characters")
        .withIndex("by_book", (q) => q.eq("bookId", bookId))
        .collect(),
      ctx.db
        .query("seriesCharacters")
        .withIndex("by_series", (q) => q.eq("seriesId", book.seriesId!))
        .collect(),
      ctx.db
        .query("books")
        .withIndex("by_series", (q) => q.eq("seriesId", book.seriesId!))
        .collect(),
    ]);

    const siblingReferenceByName = new Map<
      string,
      { storageId: Id<"_storage">; snapshot?: string }
    >();
    for (const siblingBook of seriesBooks) {
      if (siblingBook._id === bookId) continue;
      const siblingCharacters = await ctx.db
        .query("characters")
        .withIndex("by_book", (q) => q.eq("bookId", siblingBook._id))
        .collect();
      for (const sibling of siblingCharacters) {
        if (!sibling.referenceImageStorageId) continue;
        const key = normalizeName(sibling.name);
        if (!siblingReferenceByName.has(key)) {
          siblingReferenceByName.set(key, {
            storageId: sibling.referenceImageStorageId,
            snapshot: sibling.referenceDescriptionSnapshot ?? sibling.description,
          });
        }
      }
    }

    const seriesById = new Map(seriesCharacters.map((c) => [c._id, c]));
    const seriesByName = new Map(
      seriesCharacters.map((c) => [normalizeName(c.name), c]),
    );
    let updated = 0;

    for (const character of bookCharacters) {
      const source =
        (character.sourceSeriesCharacterId
          ? seriesById.get(character.sourceSeriesCharacterId)
          : undefined) ?? seriesByName.get(normalizeName(character.name));

      const fallback = siblingReferenceByName.get(normalizeName(character.name));
      const referenceImageStorageId =
        source?.referenceImageStorageId ?? fallback?.storageId;
      const referenceDescriptionSnapshot =
        source?.referenceDescriptionSnapshot ??
        fallback?.snapshot ??
        source?.description ??
        character.description;

      if (!referenceImageStorageId) continue;

      const patch: {
        referenceImageStorageId?: Id<"_storage">;
        referenceDescriptionSnapshot?: string;
        sourceSeriesCharacterId?: Id<"seriesCharacters">;
      } = {};

      if (!character.referenceImageStorageId) {
        patch.referenceImageStorageId = referenceImageStorageId;
        patch.referenceDescriptionSnapshot = referenceDescriptionSnapshot;
      }
      if (source && !character.sourceSeriesCharacterId) {
        patch.sourceSeriesCharacterId = source._id;
      }

      if (Object.keys(patch).length > 0) {
        await ctx.db.patch(character._id, patch);
        updated++;
      }
    }

    return { updated };
  },
});

export const listForBookInternal = internalQuery({
  args: { bookId: v.id("books") },
  handler: async (ctx, { bookId }) =>
    await ctx.db
      .query("characters")
      .withIndex("by_book", (q) => q.eq("bookId", bookId))
      .collect(),
});

export const getInternal = internalQuery({
  args: { id: v.id("characters") },
  handler: async (ctx, { id }) => await ctx.db.get(id),
});

export const setReferenceImage = internalMutation({
  args: {
    id: v.id("characters"),
    storageId: v.id("_storage"),
    descriptionSnapshot: v.string(),
  },
  handler: async (ctx, { id, storageId, descriptionSnapshot }) => {
    await ctx.db.patch(id, {
      referenceImageStorageId: storageId,
      referenceDescriptionSnapshot: descriptionSnapshot,
    });
    await propagateBookReferenceToSeries(ctx, id, storageId, descriptionSnapshot);
  },
});
