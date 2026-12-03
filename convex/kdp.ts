"use node";

import { v } from "convex/values";
import Anthropic from "@anthropic-ai/sdk";
import { action } from "./_generated/server";
import { internal } from "./_generated/api";
import { requireBookOwner } from "./authz";

const MODEL = "claude-sonnet-4-5";

function client() {
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

async function loadStoryContext(
  ctx: any,
  bookId: any,
): Promise<{ book: any; storyText: string }> {
  const book = await requireBookOwner(ctx, bookId);
  const pages = await ctx.runQuery(internal.pages.listForBookInternal, { bookId });
  const sorted = [...pages].sort((a: any, b: any) => a.pageNumber - b.pageNumber);
  const storyText = sorted.map((p: any) => p.text).join("\n");
  return { book, storyText };
}

export const regenerateDescription: ReturnType<typeof action> = action({
  args: { bookId: v.id("books") },
  handler: async (ctx, { bookId }) => {
    const { book, storyText } = await loadStoryContext(ctx, bookId);
    const message = await client().messages.create({
      model: MODEL,
      max_tokens: 800,
      messages: [
        {
          role: "user",
          content: `Write a 2-paragraph Amazon book description for this children's book. This is the text shown on the product detail page — its job is to make a parent click "Buy."

Rules:
- TWO paragraphs separated by a blank line.
- Paragraph 1 (~70–110 words): Hook the reader. Introduce the protagonist, the world, and the central question or stakes. End on a beat that makes the reader want to know what happens.
- Paragraph 2 (~50–90 words): Tell parents who this book is for, why it matters, and what their child will get out of it. Mention the age range, the values or theme (courage, kindness, curiosity, etc.), and any read-aloud / bedtime / educational appeal. Keep it warm and concrete.
- No spoilers. No marketing bullet points. No quotes. No emoji.
- Plain prose only.

Title: ${book.title || "Untitled"}
Author: ${book.authorName?.trim() || "Anonymous"}
Age range: ${book.ageRange}
Art style: ${book.artStyle}

Story text:
${storyText}`,
        },
      ],
    });
    const description = message.content
      .map((c: any) => (c.type === "text" ? c.text : ""))
      .join("")
      .trim();
    if (!description) throw new Error("Empty description");
    await ctx.runMutation(internal.books.setBackCoverBlurb, {
      id: bookId,
      blurb: description,
    });
    return { description };
  },
});

export const regenerateAboutAuthor: ReturnType<typeof action> = action({
  args: { bookId: v.id("books") },
  handler: async (ctx, { bookId }) => {
    const book = await requireBookOwner(ctx, bookId);
    const seed = book.authorBioSeed?.trim() ?? "";
    if (!seed) {
      throw new Error(
        "Add a sentence or two about yourself first (where you live, who you write for, what you love).",
      );
    }
    const author = book.authorName?.trim() || "Anonymous";
    const message = await client().messages.create({
      model: MODEL,
      max_tokens: 350,
      messages: [
        {
          role: "user",
          content: `Write a short author bio (3–5 sentences, ~60–100 words) for an Amazon book product page, written in third person.

Tone: warm, inviting, professional. Should feel handwritten, not generic. Pull concrete details from the seed below — don't invent biographical facts that aren't there. End with a sentence that connects the author to this book or to children's books generally.

Author name: ${author}
This book's title: ${book.title || "Untitled"}
This book's age range: ${book.ageRange}

Author seed (in their own words):
"""
${seed}
"""

Return only the bio paragraph. No greeting, no preamble.`,
        },
      ],
    });
    const aboutAuthor = message.content
      .map((c: any) => (c.type === "text" ? c.text : ""))
      .join("")
      .trim();
    if (!aboutAuthor) throw new Error("Empty bio");
    await ctx.runMutation(internal.books.setAboutAuthorInternal, {
      id: bookId,
      aboutAuthor,
    });
    return { aboutAuthor };
  },
});

const KDP_META_TOOL = {
  name: "save_kdp_meta",
  description: "Save Amazon KDP metadata suggestions for this book.",
  input_schema: {
    type: "object" as const,
    properties: {
      subtitle: {
        type: "string",
        description:
          "A short subtitle, fewer than 60 characters. Should add context (e.g. 'A bedtime story for curious kids'). May be empty string if a subtitle would feel forced.",
      },
      keywords: {
        type: "array",
        items: { type: "string" },
        description:
          "Exactly 7 KDP search keywords. Each is a short phrase under 50 characters that a parent might type to find this book on Amazon. Mix specific (theme + age) and discoverable (genre + read-aloud cues).",
      },
      categoriesSuggestion: {
        type: "string",
        description:
          "1–2 KDP browse-category paths separated by ' / '. Use Amazon's actual children's-book taxonomy. Example: 'Children's Books > Animals > Fiction'.",
      },
    },
    required: ["subtitle", "keywords", "categoriesSuggestion"],
  },
};

export const regenerateKdpMeta: ReturnType<typeof action> = action({
  args: { bookId: v.id("books") },
  handler: async (ctx, { bookId }) => {
    const { book, storyText } = await loadStoryContext(ctx, bookId);
    const message = await client().messages.create({
      model: MODEL,
      max_tokens: 1200,
      tools: [KDP_META_TOOL],
      tool_choice: { type: "tool", name: "save_kdp_meta" },
      messages: [
        {
          role: "user",
          content: `Generate Amazon KDP metadata for this children's book.

Title: ${book.title || "Untitled"}
Age range: ${book.ageRange}
Art style: ${book.artStyle}

Story text:
${storyText}

Return: a subtitle (or empty string), exactly 7 keywords (each under 50 characters, lowercase, comma-style search phrases), and one or two suggested KDP browse categories.`,
        },
      ],
    });
    const toolUse = message.content.find((c: any) => c.type === "tool_use");
    if (!toolUse || toolUse.type !== "tool_use") {
      throw new Error("Model did not return KDP metadata");
    }
    const data = toolUse.input as {
      subtitle: string;
      keywords: string[];
      categoriesSuggestion: string;
    };
    const cleanedKeywords = (data.keywords || [])
      .map((k) => k.trim())
      .filter((k) => k.length > 0 && k.length < 50)
      .slice(0, 7);
    await ctx.runMutation(internal.books.setKdpMetaInternal, {
      id: bookId,
      keywords: cleanedKeywords,
      categoriesSuggestion: data.categoriesSuggestion.trim() || undefined,
      subtitle: data.subtitle.trim() || undefined,
    });
    return {
      subtitle: data.subtitle,
      keywords: cleanedKeywords,
      categoriesSuggestion: data.categoriesSuggestion,
    };
  },
});
