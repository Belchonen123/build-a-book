import { v } from "convex/values";
import { internalMutation, internalQuery, mutation, query } from "./_generated/server";

const jobTypeArg = v.union(
  v.literal("story"),
  v.literal("character_refs"),
  v.literal("images"),
  v.literal("pdf"),
);

export const latestForBook = query({
  args: { bookId: v.id("books") },
  handler: async (ctx, { bookId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const book = await ctx.db.get(bookId);
    if (!book || book.userId !== identity.subject) return null;
    const rows = await ctx.db
      .query("jobs")
      .withIndex("by_book", (q) => q.eq("bookId", bookId))
      .order("desc")
      .take(1);
    return rows[0] ?? null;
  },
});

export const latestForBookType = query({
  args: {
    bookId: v.id("books"),
    jobType: jobTypeArg,
  },
  handler: async (ctx, { bookId, jobType }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const book = await ctx.db.get(bookId);
    if (!book || book.userId !== identity.subject) return null;
    const rows = await ctx.db
      .query("jobs")
      .withIndex("by_book_type", (q) =>
        q.eq("bookId", bookId).eq("jobType", jobType),
      )
      .order("desc")
      .take(1);
    return rows[0] ?? null;
  },
});

export const create = internalMutation({
  args: {
    bookId: v.id("books"),
    jobType: jobTypeArg,
  },
  handler: async (ctx, { bookId, jobType }) =>
    await ctx.db.insert("jobs", {
      bookId,
      jobType,
      status: "running",
      progress: 0,
      createdAt: Date.now(),
    }),
});

export const latestRunningForBookType = internalQuery({
  args: {
    bookId: v.id("books"),
    jobType: jobTypeArg,
  },
  handler: async (ctx, { bookId, jobType }) => {
    const rows = await ctx.db
      .query("jobs")
      .withIndex("by_book_type", (q) =>
        q.eq("bookId", bookId).eq("jobType", jobType),
      )
      .order("desc")
      .take(5);
    return rows.find((row) => row.status === "running") ?? null;
  },
});

export const latestForBookTypeInternal = internalQuery({
  args: {
    bookId: v.id("books"),
    jobType: jobTypeArg,
  },
  handler: async (ctx, { bookId, jobType }) => {
    const rows = await ctx.db
      .query("jobs")
      .withIndex("by_book_type", (q) =>
        q.eq("bookId", bookId).eq("jobType", jobType),
      )
      .order("desc")
      .take(1);
    return rows[0] ?? null;
  },
});

export const getInternal = internalQuery({
  args: { id: v.id("jobs") },
  handler: async (ctx, { id }) => await ctx.db.get(id),
});

export const setStatus = internalMutation({
  args: {
    id: v.id("jobs"),
    status: v.union(v.literal("running"), v.literal("paused")),
    message: v.optional(v.string()),
  },
  handler: async (ctx, { id, status, message }) => {
    const job = await ctx.db.get(id);
    if (!job) return;
    const messages = message ? [...(job.messages ?? []), message].slice(-12) : job.messages;
    await ctx.db.patch(id, { status, messages });
  },
});

export const pauseImagesForBook = mutation({
  args: { bookId: v.id("books") },
  handler: async (ctx, { bookId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const book = await ctx.db.get(bookId);
    if (!book || book.userId !== identity.subject) throw new Error("Forbidden");
    const rows = await ctx.db
      .query("jobs")
      .withIndex("by_book_type", (q) =>
        q.eq("bookId", bookId).eq("jobType", "images"),
      )
      .order("desc")
      .take(5);
    const job = rows.find((row) => row.status === "running");
    if (!job) return { paused: false };
    const messages = [...(job.messages ?? []), "Image generation paused."].slice(-12);
    await ctx.db.patch(job._id, { status: "paused", messages });
    return { paused: true };
  },
});

export const setProgress = internalMutation({
  args: { id: v.id("jobs"), progress: v.number() },
  handler: async (ctx, { id, progress }) => {
    await ctx.db.patch(id, { progress: Math.min(100, Math.max(0, progress)) });
  },
});

export const finish = internalMutation({
  args: {
    id: v.id("jobs"),
    status: v.union(
      v.literal("complete"),
      v.literal("partial"),
      v.literal("failed"),
    ),
    error: v.optional(v.string()),
  },
  handler: async (ctx, { id, status, error }) => {
    const patch: {
      status: "complete" | "partial" | "failed";
      progress?: number;
      error?: string;
    } = { status, error };
    if (status === "complete") patch.progress = 100;
    await ctx.db.patch(id, patch);
  },
});

export const appendMessage = internalMutation({
  args: { id: v.id("jobs"), message: v.string() },
  handler: async (ctx, { id, message }) => {
    const job = await ctx.db.get(id);
    if (!job) return;
    const messages = [...(job.messages ?? []), message].slice(-12);
    await ctx.db.patch(id, { messages });
  },
});
