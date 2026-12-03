"use node";

import { v } from "convex/values";
import Anthropic from "@anthropic-ai/sdk";
import { action } from "./_generated/server";
import { internal } from "./_generated/api";
import { requireBookOwner } from "./authz";

const MODEL = "claude-sonnet-4-5";

const CHAR_TOOL = {
  name: "save_character",
  description:
    "Save a single character with a visual-only description suitable for an image model.",
  input_schema: {
    type: "object" as const,
    properties: {
      name: {
        type: "string",
        description: "The character's name. Keep the input name unless it was empty.",
      },
      description: {
        type: "string",
        description:
          "Detailed VISUAL description, 50–90 words. Must include in this order: (1) approximate age, (2) hair color/length/texture/style, (3) skin tone, (4) eye color, (5) ONE distinctive silhouette element that reads at thumbnail size — a hat shape, hairstyle silhouette, signature coat, prop they always carry, recognizable accessory, (6) signature outfit constrained to 2–3 main colors total — top, bottom, footwear, (7) one or two distinctive features (freckles, dimples, glasses, gap-tooth, scar, beauty mark), (8) one item they always carry (optional but recommended). NO personality traits. NO abstract qualities ('kind eyes', 'mischievous smile'). NO mood words. Specific over vague. This description is fed verbatim to an image model and used as ground truth across every illustration — concrete physical detail is the only thing that survives the trip.",
      },
    },
    required: ["name", "description"],
  },
};

function client() {
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

async function callCharacter(prompt: string) {
  const message = await client().messages.create({
    model: MODEL,
    max_tokens: 700,
    tools: [CHAR_TOOL],
    tool_choice: { type: "tool", name: "save_character" },
    messages: [{ role: "user", content: prompt }],
  });
  const toolUse = message.content.find((c: any) => c.type === "tool_use");
  if (!toolUse || toolUse.type !== "tool_use") {
    throw new Error("Model did not return a character");
  }
  return toolUse.input as { name: string; description: string };
}

export const draftSeriesCharacter: ReturnType<typeof action> = action({
  args: {
    seriesId: v.id("series"),
    name: v.optional(v.string()),
    hint: v.optional(v.string()),
  },
  returns: v.object({
    name: v.string(),
    description: v.string(),
  }),
  handler: async (ctx, { seriesId, name, hint }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const series = await ctx.runQuery(internal.series.getInternal, {
      id: seriesId,
    });
    if (!series || series.userId !== identity.subject) {
      throw new Error("Forbidden");
    }
    const existing = await ctx.runQuery(internal.series.listCharactersInternal, {
      seriesId,
    });
    return await callCharacter(buildSeriesPrompt(series, existing, name, hint));
  },
});

const SCAN_TOOL = {
  name: "save_missing_characters",
  description:
    "Save the named characters that appear in the pages but are missing from the cast bible.",
  input_schema: {
    type: "object" as const,
    properties: {
      missing: {
        type: "array",
        items: {
          type: "object",
          properties: {
            name: { type: "string" },
            description: {
              type: "string",
              description:
                "Detailed visual-only description: hair color/length/texture, skin tone, eye color, signature outfit, distinctive features, anything carried. Concrete, no personality traits.",
            },
          },
          required: ["name", "description"],
        },
        description:
          "Empty array if no named characters are missing. Otherwise one entry per named character that appears in any page but isn't already in the existing cast.",
      },
    },
    required: ["missing"],
  },
};

export const findMissingCharacters: ReturnType<typeof action> = action({
  args: { bookId: v.id("books") },
  returns: v.object({
    added: v.number(),
    names: v.optional(v.array(v.string())),
  }),
  handler: async (ctx, { bookId }) => {
    const book = await requireBookOwner(ctx, bookId);
    const existing = await ctx.runQuery(
      internal.characters.listForBookInternal,
      { bookId },
    );
    const pages = await ctx.runQuery(internal.pages.listForBookInternal, {
      bookId,
    });
    const sorted = [...pages].sort((a: any, b: any) => a.pageNumber - b.pageNumber);
    if (sorted.length === 0) return { added: 0 };

    const message = await client().messages.create({
      model: MODEL,
      max_tokens: 2000,
      tools: [SCAN_TOOL],
      tool_choice: { type: "tool", name: "save_missing_characters" },
      messages: [
        {
          role: "user",
          content: `Scan this children's book for any NAMED character who appears in the pages but is missing from the cast bible. We need every named character in the bible so the image model can keep their look consistent. Skip anonymous characters ("the doctor", "a stranger"). Skip characters already in the existing cast.

Existing cast (by name):
${existing.map((c: any) => `- ${c.name}: ${c.description}`).join("\n") || "(none)"}

Pages:
${sorted.map((p: any) => `${p.pageNumber}: ${p.text}`).join("\n")}

Art style: ${book.artStyle}
Audience age: ${book.ageRange}

Return any missing named characters via the save_missing_characters tool. Each needs a concrete visual description (hair color/length/texture, skin tone, eye color, signature outfit, distinctive features). If nothing is missing, return an empty array.`,
        },
      ],
    });
    const toolUse = message.content.find((c: any) => c.type === "tool_use");
    if (!toolUse || toolUse.type !== "tool_use") {
      throw new Error("Model did not return missing characters");
    }
    const data = toolUse.input as {
      missing: { name: string; description: string }[];
    };
    const added = await ctx.runMutation(
      internal.books.appendCharactersInternal,
      {
        bookId,
        characters: data.missing ?? [],
      },
    );
    return { added, names: (data.missing ?? []).map((m) => m.name) };
  },
});

export const draftBookCharacter: ReturnType<typeof action> = action({
  args: {
    bookId: v.id("books"),
    name: v.optional(v.string()),
    hint: v.optional(v.string()),
  },
  returns: v.object({
    name: v.string(),
    description: v.string(),
  }),
  handler: async (ctx, { bookId, name, hint }) => {
    const book = await requireBookOwner(ctx, bookId);
    const existing = await ctx.runQuery(internal.characters.listForBookInternal, {
      bookId,
    });
    return await callCharacter(buildBookPrompt(book, existing, name, hint));
  },
});

function buildSeriesPrompt(
  series: any,
  existing: any[],
  name: string | undefined,
  hint: string | undefined,
): string {
  const lines: string[] = [];
  const safeName = name ?? "";
  const safeHint = hint ?? "";
  lines.push(
    `Create a visual character profile for a children's-book series. The user wants the AI to draft the visual description from a small seed; they'll edit it afterwards.`,
  );
  lines.push("");
  if (series.name) lines.push(`SERIES TITLE: ${series.name}`);
  if (series.description) lines.push(`SERIES DESCRIPTION: ${series.description}`);
  if (series.premise) lines.push(`PREMISE: ${series.premise}`);
  if (series.artStyle) lines.push(`ART STYLE: ${series.artStyle}`);
  if (series.ageRange) lines.push(`AUDIENCE: ages ${series.ageRange}`);
  if (series.locations.length)
    lines.push(`RECURRING LOCATIONS: ${series.locations.join(", ")}`);
  if (series.recurringObjects.length)
    lines.push(`RECURRING OBJECTS: ${series.recurringObjects.join(", ")}`);
  if (series.themes.length)
    lines.push(`THEMES: ${series.themes.join(", ")}`);
  if (existing.length > 0) {
    lines.push("");
    lines.push(`EXISTING CAST (avoid visually duplicating):`);
    for (const c of existing) {
      lines.push(`- ${c.name}: ${c.description}`);
    }
  }
  lines.push("");
  if (safeName.trim()) lines.push(`PROPOSED NAME: ${safeName.trim()}`);
  if (safeHint.trim()) lines.push(`USER HINT: ${safeHint.trim()}`);
  if (!safeName.trim() && !safeHint.trim()) {
    lines.push(
      `No name or hint given. Invent a name that fits the world, and design the character to fill an obvious gap in the existing cast.`,
    );
  }
  lines.push("");
  lines.push(
    `Return one character via the save_character tool. The description must be visual-only and concrete — written so an image model can reliably reproduce the same look across every book in the series.`,
  );
  return lines.join("\n");
}

function buildBookPrompt(
  book: any,
  existing: any[],
  name: string | undefined,
  hint: string | undefined,
): string {
  const lines: string[] = [];
  const safeName = name ?? "";
  const safeHint = hint ?? "";
  lines.push(
    `Create a visual character profile for a single children's book. The user wants the AI to draft the visual description from a small seed; they'll edit it afterwards.`,
  );
  lines.push("");
  if (book.title) lines.push(`BOOK TITLE: ${book.title}`);
  if (book.prompt) lines.push(`BOOK IDEA: ${book.prompt}`);
  if (book.artStyle) lines.push(`ART STYLE: ${book.artStyle}`);
  if (book.ageRange) lines.push(`AUDIENCE: ages ${book.ageRange}`);
  if (existing.length > 0) {
    lines.push("");
    lines.push(`EXISTING CAST (avoid visually duplicating):`);
    for (const c of existing) {
      lines.push(`- ${c.name}: ${c.description}`);
    }
  }
  lines.push("");
  if (safeName.trim()) lines.push(`PROPOSED NAME: ${safeName.trim()}`);
  if (safeHint.trim()) lines.push(`USER HINT: ${safeHint.trim()}`);
  if (!safeName.trim() && !safeHint.trim()) {
    lines.push(
      `No name or hint given. Invent a name that fits this book's idea, and design a character that complements the existing cast.`,
    );
  }
  lines.push("");
  lines.push(
    `Return one character via the save_character tool. The description must be visual-only and concrete — written so an image model can reliably reproduce the same look across every page.`,
  );
  return lines.join("\n");
}
