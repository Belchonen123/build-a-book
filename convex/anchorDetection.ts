"use node";

import { GoogleGenAI } from "@google/genai";
import { v } from "convex/values";
import { internalAction } from "./_generated/server";

const VISION_MODEL = "gemini-2.5-pro";

function stripJsonFences(text: string) {
  return (
    text
      .trim()
      .match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]
      ?.trim() ?? text.trim()
  );
}

function fallback(labels: Array<{ id: string }>) {
  return labels.map((label) => ({
    id: label.id,
    position: null,
    confidence: 0,
  }));
}

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

export const detectAnchors = internalAction({
  args: {
    imageStorageId: v.id("_storage"),
    labels: v.array(
      v.object({
        id: v.string(),
        anchorDescription: v.string(),
      }),
    ),
  },
  handler: async (ctx, { imageStorageId, labels }) => {
    if (labels.length === 0) return [];
    const blob = await ctx.storage.get(imageStorageId);
    if (!blob) return fallback(labels);

    const imageBytes = Buffer.from(await blob.arrayBuffer());
    const mimeType = (blob as { type?: string }).type || "image/png";
    const prompt = `You will see an image and a list of anchor descriptions. For each description, return the bounding box of the described region as normalized coordinates from 0 to 1000.

Respond with JSON only, no preamble:
[{ "id": "...", "box": [ymin, xmin, ymax, xmax] | null, "confidence": 0.0-1.0 }]

If a description cannot be confidently located, return box: null with confidence below 0.4. Do not guess.

Anchor descriptions:
${labels.map((label, index) => `${index + 1}. ${label.id}: ${label.anchorDescription}`).join("\n")}`;

    try {
      const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await client.models.generateContent({
        model: VISION_MODEL,
        contents: [
          {
            inlineData: {
              mimeType,
              data: imageBytes.toString("base64"),
            },
          },
          { text: prompt },
        ],
      } as any);
      const text =
        response.candidates?.[0]?.content?.parts
          ?.map((part: any) => (typeof part.text === "string" ? part.text : ""))
          .join("")
          .trim() || "";
      const parsed = JSON.parse(stripJsonFences(text)) as Array<{
        id: string;
        box: [number, number, number, number] | null;
        confidence?: number;
      }>;
      const byId = new Map(parsed.map((entry) => [entry.id, entry]));
      return labels.map((label) => {
        const entry = byId.get(label.id);
        if (!entry?.box) {
          return { id: label.id, position: null, confidence: entry?.confidence ?? 0 };
        }
        const [ymin, xmin, ymax, xmax] = entry.box;
        return {
          id: label.id,
          position: {
            x: clamp01((xmin + xmax) / 2000),
            y: clamp01((ymin + ymax) / 2000),
          },
          confidence: Math.max(0, Math.min(1, entry.confidence ?? 0)),
        };
      });
    } catch (err) {
      console.warn("Anchor detection failed", err);
      return fallback(labels);
    }
  },
});
