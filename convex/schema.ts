import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const bookStatus = v.union(
  v.literal("draft"),
  v.literal("generating"),
  v.literal("complete"),
  v.literal("failed"),
);

const pageStatus = v.union(
  v.literal("pending"),
  v.literal("generating"),
  v.literal("complete"),
  v.literal("failed"),
);

const jobType = v.union(
  v.literal("story"),
  v.literal("character_refs"),
  v.literal("images"),
  v.literal("pdf"),
);

const jobStatus = v.union(
  v.literal("pending"),
  v.literal("running"),
  v.literal("paused"),
  v.literal("complete"),
  v.literal("partial"),
  v.literal("failed"),
);

export default defineSchema({
  series: defineTable({
    userId: v.string(),
    name: v.string(),
    description: v.optional(v.string()),
    artStyle: v.optional(v.string()),
    premise: v.optional(v.string()),
    locations: v.optional(v.array(v.string())),
    recurringObjects: v.optional(v.array(v.string())),
    themes: v.optional(v.array(v.string())),
    ageRange: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_user", ["userId"]),

  seriesCharacters: defineTable({
    seriesId: v.id("series"),
    name: v.string(),
    description: v.string(),
    referenceImageStorageId: v.optional(v.id("_storage")),
    referenceDescriptionSnapshot: v.optional(v.string()),
  }).index("by_series", ["seriesId"]),

  books: defineTable({
    userId: v.string(),
    seriesId: v.optional(v.id("series")),
    title: v.string(),
    authorName: v.optional(v.string()),
    dedication: v.optional(v.string()),
    backCoverBlurb: v.optional(v.string()),
    subtitle: v.optional(v.string()),
    authorBioSeed: v.optional(v.string()),
    aboutAuthor: v.optional(v.string()),
    kdpKeywords: v.optional(v.array(v.string())),
    kdpCategoriesSuggestion: v.optional(v.string()),
    prompt: v.string(),
    ageRange: v.string(),
    artStyle: v.string(),
    trimSize: v.string(),
    pageCount: v.number(),
    // narrative = classic storybook art (no text in the picture)
    // infographic = explainer / labeled diagrams with on-illustration text
    // Missing/undefined is treated as "narrative" for back-compat.
    bookStyle: v.optional(
      v.union(v.literal("narrative"), v.literal("infographic")),
    ),
    interiorLayout: v.optional(
      v.union(
        v.literal("alternating_text_image"),
        v.literal("image_above_text"),
        v.literal("overlay"),
      ),
    ),
    disableInfographics: v.optional(v.boolean()),
    status: bookStatus,
    coverStorageId: v.optional(v.id("_storage")),
    ebookCoverStorageId: v.optional(v.id("_storage")),
    interiorPdfStorageId: v.optional(v.id("_storage")),
    coverPdfStorageId: v.optional(v.id("_storage")),
    coverPrompt: v.optional(v.string()),
    paid: v.boolean(),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_series", ["seriesId"]),

  pages: defineTable({
    bookId: v.id("books"),
    pageNumber: v.number(),
    text: v.string(),
    imagePrompt: v.string(),
    imageStorageId: v.optional(v.id("_storage")),
    baseImageStorageId: v.optional(v.id("_storage")),
    pageType: v.optional(
      v.union(v.literal("narrative"), v.literal("infographic")),
    ),
    labels: v.optional(
      v.array(
        v.object({
          id: v.string(),
          text: v.string(),
          anchorDescription: v.string(),
          positionOverride: v.optional(
            v.object({ x: v.number(), y: v.number() }),
          ),
          detectedPosition: v.optional(
            v.object({ x: v.number(), y: v.number() }),
          ),
          confidence: v.optional(v.number()),
        }),
      ),
    ),
    imageDirty: v.optional(v.boolean()),
    generationStartedAt: v.optional(v.number()),
    status: pageStatus,
    arcPosition: v.optional(
      v.union(
        v.literal("setup"),
        v.literal("first_try"),
        v.literal("complication"),
        v.literal("setback"),
        v.literal("turn"),
        v.literal("climax"),
        v.literal("resolution"),
      ),
    ),
    emotionalBeat: v.optional(v.string()),
    sensoryAnchors: v.optional(v.array(v.string())),
  }).index("by_book", ["bookId", "pageNumber"]),

  characters: defineTable({
    bookId: v.id("books"),
    name: v.string(),
    description: v.string(),
    referenceImageStorageId: v.optional(v.id("_storage")),
    referenceDescriptionSnapshot: v.optional(v.string()),
    sourceSeriesCharacterId: v.optional(v.id("seriesCharacters")),
  }).index("by_book", ["bookId"]),

  jobs: defineTable({
    bookId: v.id("books"),
    jobType,
    status: jobStatus,
    progress: v.number(),
    error: v.optional(v.string()),
    messages: v.optional(v.array(v.string())),
    createdAt: v.number(),
  })
    .index("by_book", ["bookId", "createdAt"])
    .index("by_book_type", ["bookId", "jobType", "createdAt"]),
});
