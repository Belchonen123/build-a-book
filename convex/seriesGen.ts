"use node";

import { v } from "convex/values";
import Anthropic from "@anthropic-ai/sdk";
import { action } from "./_generated/server";
import { internal } from "./_generated/api";

const MODEL = "claude-sonnet-4-5";

const ART_STYLES = [
  "Watercolor",
  "Cartoon",
  "Storybook Classic",
  "Pencil Sketch",
  "Pixar-style 3D",
] as const;

const BLUEPRINT_TOOL = {
  name: "save_series_blueprint",
  description: "Save the AI-generated blueprint for a children's book series.",
  input_schema: {
    type: "object" as const,
    properties: {
      title: {
        type: "string",
        description:
          "A catchy, kid-friendly series title — fewer than 60 characters. Should imply a recurring cast or world.",
      },
      description: {
        type: "string",
        description:
          "A polished one-paragraph series description (~70–110 words). Sets up the world, the recurring cast, and the kind of adventure each book delivers.",
      },
      artStyle: {
        type: "string",
        enum: [...ART_STYLES],
        description:
          "Best-fit art style chosen from the supported list, given the premise and audience.",
      },
      characters: {
        type: "array",
        minItems: 1,
        maxItems: 5,
        items: {
          type: "object",
          properties: {
            name: { type: "string" },
            description: {
              type: "string",
              description:
                "Detailed VISUAL description (hair color/length, skin tone, eye color, signature outfit, distinctive features, accessories). Concrete and specific. NO personality traits, NO abstract qualities — visual only. This is fed verbatim to an image model.",
            },
          },
          required: ["name", "description"],
        },
      },
    },
    required: ["title", "description", "artStyle", "characters"],
  },
};

function client() {
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

function buildPrompt(args: {
  premise: string;
  locations: string[];
  recurringObjects: string[];
  themes: string[];
  ageRange: string;
  artStyleHint?: string;
  nameHint?: string;
  uploadedCharacter?: { name: string; description: string };
  refresh?: boolean;
}) {
  const lines: string[] = [];
  lines.push(
    `Generate a blueprint for a children's-book series. The user wants the AI to do the heavy lifting; they'll edit anything they want afterwards.`,
  );
  lines.push("");
  lines.push(`PREMISE: ${args.premise}`);
  if (args.nameHint?.trim()) lines.push(`PROPOSED TITLE: ${args.nameHint}`);
  if (args.ageRange.trim())
    lines.push(`AUDIENCE AGE RANGE: ${args.ageRange}`);
  if (args.artStyleHint?.trim())
    lines.push(`PREFERRED ART STYLE: ${args.artStyleHint}`);
  if (args.locations.length > 0)
    lines.push(`RECURRING LOCATIONS: ${args.locations.join(", ")}`);
  if (args.recurringObjects.length > 0)
    lines.push(`RECURRING OBJECTS: ${args.recurringObjects.join(", ")}`);
  if (args.themes.length > 0)
    lines.push(`THEMES / VALUES: ${args.themes.join(", ")}`);
  if (args.uploadedCharacter) {
    lines.push(
      `USER-UPLOADED CHARACTER REFERENCE: The user uploaded a picture for ${args.uploadedCharacter.name}. Include this character in the recurring cast exactly with this visual description: ${args.uploadedCharacter.description}`,
    );
  }
  lines.push("");
  lines.push(
    `Return: a series TITLE, a one-paragraph DESCRIPTION (70–110 words), an ART STYLE chosen from ${ART_STYLES.join(", ")}, and 1–4 CHARACTERS with rich VISUAL descriptions. Character descriptions are passed verbatim to an image model and used as the ground truth for every book in the series — be concrete: hair color and length, skin tone, eye color, signature outfit, distinctive features, accessories. Do NOT include personality traits, abstract qualities, or anything that isn't visible.`,
  );
  if (args.refresh) {
    lines.push("");
    lines.push(
      `This is a REGENERATION request — produce a meaningfully different take on the same premise (different title angle, different supporting cast members, different visual choices) while still respecting the premise.`,
    );
  }
  return lines.join("\n");
}

async function callBlueprint(prompt: string) {
  const message = await client().messages.create({
    model: MODEL,
    max_tokens: 3000,
    tools: [BLUEPRINT_TOOL],
    tool_choice: { type: "tool", name: "save_series_blueprint" },
    messages: [{ role: "user", content: prompt }],
  });
  const toolUse = message.content.find((c: any) => c.type === "tool_use");
  if (!toolUse || toolUse.type !== "tool_use") {
    throw new Error("Model did not return a series blueprint");
  }
  return toolUse.input as {
    title: string;
    description: string;
    artStyle: string;
    characters: { name: string; description: string }[];
  };
}

export const generateFromSeed: ReturnType<typeof action> = action({
  args: {
    premise: v.string(),
    nameHint: v.optional(v.string()),
    locations: v.optional(v.array(v.string())),
    recurringObjects: v.optional(v.array(v.string())),
    themes: v.optional(v.array(v.string())),
    ageRange: v.optional(v.string()),
    artStyleHint: v.optional(v.string()),
    uploadedCharacter: v.optional(
      v.object({
        name: v.string(),
        description: v.string(),
        referenceImageStorageId: v.id("_storage"),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const userId = await ctx.runQuery(internal.series.getCurrentUserId, {});
    if (!userId) throw new Error("Not signed in");
    if (!args.premise.trim()) throw new Error("Premise is required");

    const locations = (args.locations ?? []).filter(Boolean);
    const recurringObjects = (args.recurringObjects ?? []).filter(Boolean);
    const themes = (args.themes ?? []).filter(Boolean);

    const blueprint = await callBlueprint(
      buildPrompt({
        premise: args.premise,
        locations,
        recurringObjects,
        themes,
        ageRange: args.ageRange ?? "",
        artStyleHint: args.artStyleHint,
        nameHint: args.nameHint,
        uploadedCharacter: args.uploadedCharacter
          ?
          {
              name: args.uploadedCharacter.name,
              description: args.uploadedCharacter.description,
            }
          : undefined,
      }),
    );

    const seriesId = await ctx.runMutation(internal.series.createInternal, {
      userId,
      name: blueprint.title,
      description: blueprint.description,
      artStyle: blueprint.artStyle,
      premise: args.premise,
      locations,
      recurringObjects,
      themes,
      ageRange: args.ageRange ?? "",
    });

    const generatedCharacters = blueprint.characters.filter(
      (c) =>
        !args.uploadedCharacter ||
        c.name.trim().toLowerCase() !==
          args.uploadedCharacter.name.trim().toLowerCase(),
    );
    const characters = args.uploadedCharacter
      ?
       [args.uploadedCharacter, ...generatedCharacters]
      : generatedCharacters;

    await ctx.runMutation(internal.series.addCharactersInternal, {
      seriesId,
      characters,
    });

    return { seriesId };
  },
});

export const regenerateBlueprint: ReturnType<typeof action> = action({
  args: {
    seriesId: v.id("series"),
    replaceCharacters: v.optional(v.boolean()),
  },
  handler: async (ctx, { seriesId, replaceCharacters }) => {
    const series = await ctx.runQuery(internal.series.getInternal, {
      id: seriesId,
    });
    if (!series) throw new Error("Series not found");
    if (!series.premise?.trim())
      throw new Error("This series has no premise to regenerate from");

    const blueprint = await callBlueprint(
      buildPrompt({
        premise: series.premise ?? "",
        locations: series.locations ?? [],
        recurringObjects: series.recurringObjects ?? [],
        themes: series.themes ?? [],
        ageRange: series.ageRange ?? "",
        artStyleHint: series.artStyle,
        nameHint: series.name,
        refresh: true,
      }),
    );

    await ctx.runMutation(internal.series.updateBlueprintInternal, {
      id: seriesId,
      name: blueprint.title,
      description: blueprint.description,
      artStyle: blueprint.artStyle,
    });

    if (replaceCharacters) {
      await ctx.runMutation(internal.series.replaceCharactersInternal, {
        seriesId,
        characters: blueprint.characters,
      });
    }

    return blueprint;
  },
});
