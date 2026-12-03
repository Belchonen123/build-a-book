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

async function propagateSeriesCharacterReference(
  ctx: MutationCtx,
  characterId: Id<"seriesCharacters">,
  storageId: Id<"_storage">,
  descriptionSnapshot: string,
) {
  const character = await ctx.db.get(characterId);
  if (!character) return;
  const books = await ctx.db
    .query("books")
    .withIndex("by_series", (q) => q.eq("seriesId", character.seriesId))
    .collect();

  for (const book of books) {
    const bookCharacters = await ctx.db
      .query("characters")
      .withIndex("by_book", (q) => q.eq("bookId", book._id))
      .collect();
    for (const bookCharacter of bookCharacters) {
      if (
        bookCharacter.sourceSeriesCharacterId === characterId &&
        !bookCharacter.referenceImageStorageId
      ) {
        await ctx.db.patch(bookCharacter._id, {
          referenceImageStorageId: storageId,
          referenceDescriptionSnapshot: descriptionSnapshot,
        });
      }
    }
  }
}

export const create = mutation({
  args: {
    name: v.string(),
    description: v.optional(v.string()),
    artStyle: v.optional(v.string()),
    premise: v.optional(v.string()),
    locations: v.optional(v.array(v.string())),
    recurringObjects: v.optional(v.array(v.string())),
    themes: v.optional(v.array(v.string())),
    ageRange: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    return await ctx.db.insert("series", {
      userId: identity.subject,
      name: args.name,
      description: args.description,
      artStyle: args.artStyle,
      premise: args.premise,
      locations: args.locations,
      recurringObjects: args.recurringObjects,
      themes: args.themes,
      ageRange: args.ageRange,
      createdAt: Date.now(),
    });
  },
});

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    return await ctx.db
      .query("series")
      .withIndex("by_user", (q) => q.eq("userId", identity.subject))
      .order("desc")
      .collect();
  },
});

export const get = query({
  args: { id: v.id("series") },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const s = await ctx.db.get(id);
    if (!s || s.userId !== identity.subject) return null;
    return s;
  },
});

export const update = mutation({
  args: {
    id: v.id("series"),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    artStyle: v.optional(v.string()),
    premise: v.optional(v.string()),
    locations: v.optional(v.array(v.string())),
    recurringObjects: v.optional(v.array(v.string())),
    themes: v.optional(v.array(v.string())),
    ageRange: v.optional(v.string()),
  },
  handler: async (ctx, { id, ...patch }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const s = await ctx.db.get(id);
    if (!s || s.userId !== identity.subject) throw new Error("Forbidden");
    const real: any = {};
    for (const k of [
      "name",
      "description",
      "artStyle",
      "premise",
      "locations",
      "recurringObjects",
      "themes",
      "ageRange",
    ] as const) {
      if (patch[k] !== undefined) real[k] = patch[k];
    }
    await ctx.db.patch(id, real);
  },
});

export const remove = mutation({
  args: { id: v.id("series") },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const s = await ctx.db.get(id);
    if (!s || s.userId !== identity.subject) throw new Error("Forbidden");
    // Detach books from series; keep their copied characters intact.
    const books = await ctx.db
      .query("books")
      .withIndex("by_series", (q) => q.eq("seriesId", id))
      .collect();
    for (const b of books) {
      await ctx.db.patch(b._id, { seriesId: undefined });
    }
    const chars = await ctx.db
      .query("seriesCharacters")
      .withIndex("by_series", (q) => q.eq("seriesId", id))
      .collect();
    for (const c of chars) await ctx.db.delete(c._id);
    await ctx.db.delete(id);
  },
});

export const listCharacters = query({
  args: { seriesId: v.id("series") },
  handler: async (ctx, { seriesId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const s = await ctx.db.get(seriesId);
    if (!s || s.userId !== identity.subject) return [];
    return await ctx.db
      .query("seriesCharacters")
      .withIndex("by_series", (q) => q.eq("seriesId", seriesId))
      .collect();
  },
});

export const listBooks = query({
  args: { seriesId: v.id("series") },
  handler: async (ctx, { seriesId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const s = await ctx.db.get(seriesId);
    if (!s || s.userId !== identity.subject) return [];
    return await ctx.db
      .query("books")
      .withIndex("by_series", (q) => q.eq("seriesId", seriesId))
      .order("desc")
      .collect();
  },
});

export const addCharacter = mutation({
  args: {
    seriesId: v.id("series"),
    name: v.string(),
    description: v.string(),
    referenceImageStorageId: v.optional(v.id("_storage")),
  },
  handler: async (ctx, { seriesId, name, description, referenceImageStorageId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const s = await ctx.db.get(seriesId);
    if (!s || s.userId !== identity.subject) throw new Error("Forbidden");
    return await ctx.db.insert("seriesCharacters", {
      seriesId,
      name,
      description,
      referenceImageStorageId,
      referenceDescriptionSnapshot: referenceImageStorageId ? description : undefined,
    });
  },
});

export const updateCharacter = mutation({
  args: {
    id: v.id("seriesCharacters"),
    name: v.string(),
    description: v.string(),
  },
  handler: async (ctx, { id, name, description }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const c = await ctx.db.get(id);
    if (!c) throw new Error("Not found");
    const s = await ctx.db.get(c.seriesId);
    if (!s || s.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(id, { name, description });
  },
});

export const setUploadedCharacterReference = mutation({
  args: {
    id: v.id("seriesCharacters"),
    storageId: v.id("_storage"),
    descriptionSnapshot: v.string(),
  },
  handler: async (ctx, { id, storageId, descriptionSnapshot }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const c = await ctx.db.get(id);
    if (!c) throw new Error("Not found");
    const s = await ctx.db.get(c.seriesId);
    if (!s || s.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.patch(id, {
      referenceImageStorageId: storageId,
      referenceDescriptionSnapshot: descriptionSnapshot,
    });
    await propagateSeriesCharacterReference(
      ctx,
      id,
      storageId,
      descriptionSnapshot,
    );
  },
});

export const removeCharacter = mutation({
  args: { id: v.id("seriesCharacters") },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const c = await ctx.db.get(id);
    if (!c) return;
    const s = await ctx.db.get(c.seriesId);
    if (!s || s.userId !== identity.subject) throw new Error("Forbidden");
    await ctx.db.delete(id);
  },
});

export const repairDanglingReferences = mutation({
  args: { seriesId: v.id("series") },
  handler: async (ctx, { seriesId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const s = await ctx.db.get(seriesId);
    if (!s || s.userId !== identity.subject) throw new Error("Forbidden");

    const chars = await ctx.db
      .query("seriesCharacters")
      .withIndex("by_series", (q) => q.eq("seriesId", seriesId))
      .collect();
    const books = await ctx.db
      .query("books")
      .withIndex("by_series", (q) => q.eq("seriesId", seriesId))
      .collect();

    let cleared = 0;
    const checked = new Map<string, boolean>();
    async function exists(storageId: Id<"_storage">) {
      const cached = checked.get(storageId);
      if (cached !== undefined) return cached;
      const meta = await ctx.db.system
        .query("_storage")
        .filter((q) => q.eq(q.field("_id"), storageId))
        .unique();
      const ok = !!meta;
      checked.set(storageId, ok);
      return ok;
    }

    for (const c of chars) {
      if (!c.referenceImageStorageId) continue;
      if (await exists(c.referenceImageStorageId)) continue;
      await ctx.db.patch(c._id, {
        referenceImageStorageId: undefined,
        referenceDescriptionSnapshot: undefined,
      });
      cleared++;
    }

    for (const book of books) {
      const bookChars = await ctx.db
        .query("characters")
        .withIndex("by_book", (q) => q.eq("bookId", book._id))
        .collect();
      for (const c of bookChars) {
        if (!c.referenceImageStorageId) continue;
        if (await exists(c.referenceImageStorageId)) continue;
        await ctx.db.patch(c._id, {
          referenceImageStorageId: undefined,
          referenceDescriptionSnapshot: undefined,
        });
        cleared++;
      }
    }

    return { cleared };
  },
});

export const repairDanglingReferencesInternal = internalMutation({
  args: { seriesId: v.id("series") },
  handler: async (ctx, { seriesId }) => {
    const chars = await ctx.db
      .query("seriesCharacters")
      .withIndex("by_series", (q) => q.eq("seriesId", seriesId))
      .collect();
    const books = await ctx.db
      .query("books")
      .withIndex("by_series", (q) => q.eq("seriesId", seriesId))
      .collect();

    let cleared = 0;
    const checked = new Map<string, boolean>();
    async function exists(storageId: Id<"_storage">) {
      const cached = checked.get(storageId);
      if (cached !== undefined) return cached;
      const meta = await ctx.db.system
        .query("_storage")
        .filter((q) => q.eq(q.field("_id"), storageId))
        .unique();
      const ok = !!meta;
      checked.set(storageId, ok);
      return ok;
    }

    for (const c of chars) {
      if (!c.referenceImageStorageId) continue;
      if (await exists(c.referenceImageStorageId)) continue;
      await ctx.db.patch(c._id, {
        referenceImageStorageId: undefined,
        referenceDescriptionSnapshot: undefined,
      });
      cleared++;
    }

    for (const book of books) {
      const bookChars = await ctx.db
        .query("characters")
        .withIndex("by_book", (q) => q.eq("bookId", book._id))
        .collect();
      for (const c of bookChars) {
        if (!c.referenceImageStorageId) continue;
        if (await exists(c.referenceImageStorageId)) continue;
        await ctx.db.patch(c._id, {
          referenceImageStorageId: undefined,
          referenceDescriptionSnapshot: undefined,
        });
        cleared++;
      }
    }

    return { cleared };
  },
});

export const repairAllDanglingReferencesInternal = internalMutation({
  args: {},
  handler: async (ctx) => {
    const series = await ctx.db.query("series").collect();
    let cleared = 0;
    const checked = new Map<string, boolean>();

    async function exists(storageId: Id<"_storage">) {
      const cached = checked.get(storageId);
      if (cached !== undefined) return cached;
      const meta = await ctx.db.system
        .query("_storage")
        .filter((q) => q.eq(q.field("_id"), storageId))
        .unique();
      const ok = !!meta;
      checked.set(storageId, ok);
      return ok;
    }

    for (const s of series) {
      const chars = await ctx.db
        .query("seriesCharacters")
        .withIndex("by_series", (q) => q.eq("seriesId", s._id))
        .collect();
      for (const c of chars) {
        if (!c.referenceImageStorageId) continue;
        if (await exists(c.referenceImageStorageId)) continue;
        await ctx.db.patch(c._id, {
          referenceImageStorageId: undefined,
          referenceDescriptionSnapshot: undefined,
        });
        cleared++;
      }
    }

    const books = await ctx.db.query("books").collect();
    for (const book of books) {
      const chars = await ctx.db
        .query("characters")
        .withIndex("by_book", (q) => q.eq("bookId", book._id))
        .collect();
      for (const c of chars) {
        if (!c.referenceImageStorageId) continue;
        if (await exists(c.referenceImageStorageId)) continue;
        await ctx.db.patch(c._id, {
          referenceImageStorageId: undefined,
          referenceDescriptionSnapshot: undefined,
        });
        cleared++;
      }
    }

    return { cleared };
  },
});

// ----- Internal helpers used by actions -----

export const getInternal = internalQuery({
  args: { id: v.id("series") },
  handler: async (ctx, { id }) => await ctx.db.get(id),
});

export const listCharactersInternal = internalQuery({
  args: { seriesId: v.id("series") },
  handler: async (ctx, { seriesId }) =>
    await ctx.db
      .query("seriesCharacters")
      .withIndex("by_series", (q) => q.eq("seriesId", seriesId))
      .collect(),
});

export const getCharacterInternal = internalQuery({
  args: { id: v.id("seriesCharacters") },
  handler: async (ctx, { id }) => await ctx.db.get(id),
});

export const setCharacterReference = internalMutation({
  args: {
    id: v.id("seriesCharacters"),
    storageId: v.id("_storage"),
    descriptionSnapshot: v.string(),
  },
  handler: async (ctx, { id, storageId, descriptionSnapshot }) => {
    await ctx.db.patch(id, {
      referenceImageStorageId: storageId,
      referenceDescriptionSnapshot: descriptionSnapshot,
    });
    await propagateSeriesCharacterReference(
      ctx,
      id,
      storageId,
      descriptionSnapshot,
    );
  },
});

export const createInternal = internalMutation({
  args: {
    userId: v.string(),
    name: v.string(),
    description: v.string(),
    artStyle: v.string(),
    premise: v.string(),
    locations: v.array(v.string()),
    recurringObjects: v.array(v.string()),
    themes: v.array(v.string()),
    ageRange: v.string(),
  },
  handler: async (ctx, args) =>
    await ctx.db.insert("series", { ...args, createdAt: Date.now() }),
});

export const updateBlueprintInternal = internalMutation({
  args: {
    id: v.id("series"),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    artStyle: v.optional(v.string()),
  },
  handler: async (ctx, { id, ...patch }) => {
    const real: any = {};
    for (const k of ["name", "description", "artStyle"] as const) {
      if (patch[k] !== undefined) real[k] = patch[k];
    }
    await ctx.db.patch(id, real);
  },
});

export const addCharactersInternal = internalMutation({
  args: {
    seriesId: v.id("series"),
    characters: v.array(
      v.object({
        name: v.string(),
        description: v.string(),
        referenceImageStorageId: v.optional(v.id("_storage")),
      }),
    ),
  },
  handler: async (ctx, { seriesId, characters }) => {
    for (const c of characters) {
      await ctx.db.insert("seriesCharacters", {
        seriesId,
        name: c.name,
        description: c.description,
        referenceImageStorageId: c.referenceImageStorageId,
        referenceDescriptionSnapshot: c.referenceImageStorageId
          ?
          c.description
          : undefined,
      });
    }
  },
});

export const replaceCharactersInternal = internalMutation({
  args: {
    seriesId: v.id("series"),
    characters: v.array(
      v.object({ name: v.string(), description: v.string() }),
    ),
  },
  handler: async (ctx, { seriesId, characters }) => {
    const existing = await ctx.db
      .query("seriesCharacters")
      .withIndex("by_series", (q) => q.eq("seriesId", seriesId))
      .collect();
    const existingByName = new Map(
      existing.map((c) => [normalizeName(c.name), c]),
    );
    for (const c of existing) await ctx.db.delete(c._id);
    for (const c of characters) {
      const prior = existingByName.get(normalizeName(c.name));
      await ctx.db.insert("seriesCharacters", {
        seriesId,
        name: c.name,
        description: c.description,
        referenceImageStorageId: prior?.referenceImageStorageId,
        referenceDescriptionSnapshot: prior?.referenceImageStorageId
          ? prior.referenceDescriptionSnapshot ?? prior.description
          : undefined,
      });
    }
  },
});

export const getCurrentUserId = internalQuery({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    return identity?.subject ?? null;
  },
});
