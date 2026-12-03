"use node";

import Anthropic from "@anthropic-ai/sdk";
import { v } from "convex/values";
import { action } from "./_generated/server";
import { requirePageOwner } from "./authz";
import { isValidAnchorDescription } from "./lib/pageTypes";

const DRAFT_LABELS_TOOL = {
  name: "save_infographic_labels",
  description: "Save draft infographic labels for one children's-book page.",
  input_schema: {
    type: "object" as const,
    properties: {
      labels: {
        type: "array",
        minItems: 3,
        maxItems: 6,
        items: {
          type: "object",
          properties: {
            text: {
              type: "string",
              description: "Short on-page label text, 1 to 5 words.",
            },
            anchorDescription: {
              type: "string",
              description:
                "A concrete visible physical part in the illustration that an arrow can point to.",
            },
          },
          required: ["text", "anchorDescription"],
        },
      },
    },
    required: ["labels"],
  },
};

export const draftLabels: ReturnType<typeof action> = action({
  args: { pageId: v.id("pages") },
  returns: v.object({
    labels: v.array(
      v.object({
        text: v.string(),
        anchorDescription: v.string(),
      }),
    ),
  }),
  handler: async (ctx, { pageId }) => {
    const { page, book } = await requirePageOwner(ctx, pageId);
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const message = await client.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 1200,
      tools: [DRAFT_LABELS_TOOL],
      tool_choice: { type: "tool", name: "save_infographic_labels" },
      messages: [
        {
          role: "user",
          content: `Draft infographic labels for this children's-book page.

Book idea:
${book.prompt}

Page text:
${page.text}

Image prompt:
${page.imagePrompt}

Rules:
- Return 3 to 6 labels.
- Label text must be short and kid-readable.
- Each anchorDescription must name a specific visible physical object or part that should exist in the illustration.
- Avoid vague anchors like "special part", "cool thing", "important area", or abstract concepts.
- If the page is narrative, still draft labels only for concrete visible objects that could teach the scene.`,
        },
      ],
    });

    const toolUse = message.content.find((part) => part.type === "tool_use");
    if (!toolUse || toolUse.type !== "tool_use") {
      throw new Error("AI did not return label drafts");
    }

    const input = toolUse.input as {
      labels?: Array<{ text?: unknown; anchorDescription?: unknown }>;
    };
    const labels = (input.labels ?? [])
      .map((label) => ({
        text: typeof label.text === "string" ? label.text.trim() : "",
        anchorDescription:
          typeof label.anchorDescription === "string"
            ? label.anchorDescription.trim()
            : "",
      }))
      .filter((label) => {
        if (!label.text || !label.anchorDescription) return false;
        return isValidAnchorDescription(label.anchorDescription).valid;
      })
      .slice(0, 6);

    if (labels.length < 3) {
      throw new Error("AI did not produce enough usable labels");
    }

    return { labels };
  },
});
