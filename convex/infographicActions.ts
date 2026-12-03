"use node";

import sharp from "sharp";
import { v } from "convex/values";
import { action } from "./_generated/server";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { requirePageOwner } from "./authz";
import { compositeOverlay, renderOverlaySvg } from "./lib/infographicOverlay";

type InfographicLabel = {
  id: string;
  text: string;
  anchorDescription: string;
  positionOverride?: { x: number; y: number };
  detectedPosition?: { x: number; y: number };
  confidence?: number;
};

export const rerenderOverlay = action({
  args: { pageId: v.id("pages") },
  handler: async (ctx, { pageId }) => {
    const { page } = await requirePageOwner(ctx, pageId);
    if (!page.baseImageStorageId) {
      throw new Error("This page does not have a base infographic image yet.");
    }
    const labels = (page.labels ?? []) as InfographicLabel[];
    const missing = labels.filter(
      (label) => !label.detectedPosition && !label.positionOverride,
    );
    let nextLabels = labels;
    if (missing.length > 0) {
      const detections = (await ctx.runAction(
        (internal as any).anchorDetection.detectAnchors,
        {
          imageStorageId: page.baseImageStorageId,
          labels: missing.map((label) => ({
            id: label.id,
            anchorDescription: label.anchorDescription,
          })),
        },
      )) as Array<{
        id: string;
        position: { x: number; y: number } | null;
        confidence: number;
      }>;
      const byId = new Map(detections.map((result) => [result.id, result]));
      nextLabels = labels.map((label) => {
        const result = byId.get(label.id);
        if (!result) return label;
        return {
          ...label,
          detectedPosition:
            result.position && result.confidence >= 0.4
              ? result.position
              : undefined,
          confidence: result.confidence,
        };
      });
      await ctx.runMutation(internal.pages.setInfographicDetectionResults, {
        id: pageId,
        labels: nextLabels,
      });
    }

    const baseBlob = await ctx.storage.get(page.baseImageStorageId);
    if (!baseBlob) throw new Error("Base infographic image not found.");
    const baseBuffer = Buffer.from(await baseBlob.arrayBuffer());
    const resolvedLabels = nextLabels.filter(
      (label) => label.positionOverride || label.detectedPosition,
    );
    if (resolvedLabels.length === 0) {
      await ctx.runMutation(internal.pages.setImage, {
        id: pageId,
        storageId: page.baseImageStorageId,
      });
      return { storageId: page.baseImageStorageId };
    }
    const meta = await sharp(baseBuffer).metadata();
    const svg = renderOverlaySvg({
      width: meta.width ?? 1024,
      height: meta.height ?? 1024,
      labels: resolvedLabels.map((label) => ({
          id: label.id,
          text: label.text,
          position: label.positionOverride ?? label.detectedPosition ?? null,
        })),
    });
    const composite = await compositeOverlay({ baseImagePng: baseBuffer, svgString: svg });
    const storageId = (await ctx.storage.store(
      new Blob([new Uint8Array(composite)], { type: "image/png" }),
    )) as Id<"_storage">;
    await ctx.runMutation(internal.pages.setImage, { id: pageId, storageId });
    return { storageId };
  },
});
