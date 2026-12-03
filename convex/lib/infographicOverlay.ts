"use node";

import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";

type Point = { x: number; y: number };
type Theme = "storybook" | "modern" | "minimal";

type OverlayLabel = {
  id: string;
  text: string;
  position: Point | null;
};

const THEMES = {
  storybook: {
    fill: "#fefaf2",
    stroke: "#5a3a1e",
    text: "#3a2410",
    font: "Georgia, 'Times New Roman', serif",
    weight: 600,
    lineWidth: 2,
    radius: 10,
  },
  modern: {
    fill: "#ffffff",
    stroke: "#3b82f6",
    text: "#111827",
    font: "Arial, Helvetica, sans-serif",
    weight: 600,
    lineWidth: 1.5,
    radius: 8,
  },
  minimal: {
    fill: "#ffffff",
    stroke: "#111111",
    text: "#111111",
    font: "Arial, Helvetica, sans-serif",
    weight: 500,
    lineWidth: 1,
    radius: 6,
  },
} as const;

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function textWidth(text: string) {
  return clamp(text.length * 8.2 + 24, 62, 180);
}

function perimeterSlots(width: number, height: number, count: number) {
  const slots: Array<{ x: number; y: number; side: "top" | "right" | "bottom" | "left" }> = [];
  const perSide = Math.max(2, Math.ceil(count / 4));
  for (let i = 0; i < perSide; i++) {
    const t = (i + 1) / (perSide + 1);
    slots.push({ x: width * t, y: 36, side: "top" });
    slots.push({ x: width - 72, y: height * t, side: "right" });
    slots.push({ x: width * t, y: height - 36, side: "bottom" });
    slots.push({ x: 72, y: height * t, side: "left" });
  }
  return slots;
}

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function arrowHead(anchor: Point, from: Point, color: string) {
  const angle = Math.atan2(anchor.y - from.y, anchor.x - from.x);
  const length = 12;
  const halfBase = 4.5;
  const back = {
    x: anchor.x - Math.cos(angle) * length,
    y: anchor.y - Math.sin(angle) * length,
  };
  const perp = { x: -Math.sin(angle), y: Math.cos(angle) };
  const p1 = anchor;
  const p2 = { x: back.x + perp.x * halfBase, y: back.y + perp.y * halfBase };
  const p3 = { x: back.x - perp.x * halfBase, y: back.y - perp.y * halfBase };
  return `<polygon points="${p1.x.toFixed(1)},${p1.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)} ${p3.x.toFixed(1)},${p3.y.toFixed(1)}" fill="${color}" />`;
}

export function renderOverlaySvg(opts: {
  width: number;
  height: number;
  labels: OverlayLabel[];
  theme?: Theme;
}) {
  const theme = THEMES[opts.theme ?? "storybook"];
  const labels = opts.labels
    .filter((label) => label.position)
    .map((label) => ({
      ...label,
      anchor: {
        x: clamp((label.position?.x ?? 0) * opts.width, 0, opts.width),
        y: clamp((label.position?.y ?? 0) * opts.height, 0, opts.height),
      },
    }));
  const slots = perimeterSlots(opts.width, opts.height, labels.length);
  const claimed = new Set<number>();

  const rendered = labels.map((label) => {
    let bestIndex = 0;
    let bestDistance = Number.POSITIVE_INFINITY;
    slots.forEach((slot, index) => {
      if (claimed.has(index)) return;
      const d = distance(label.anchor, slot);
      if (d < bestDistance) {
        bestDistance = d;
        bestIndex = index;
      }
    });
    claimed.add(bestIndex);
    const slot = slots[bestIndex] ?? { x: 72, y: 36, side: "left" as const };
    const boxW = textWidth(label.text);
    const boxH = 34;
    const boxX = clamp(slot.x - boxW / 2, 10, opts.width - boxW - 10);
    const boxY = clamp(slot.y - boxH / 2, 10, opts.height - boxH - 10);
    const start =
      slot.side === "left"
        ? { x: boxX + boxW, y: boxY + boxH / 2 }
        : slot.side === "right"
          ? { x: boxX, y: boxY + boxH / 2 }
          : slot.side === "top"
            ? { x: boxX + boxW / 2, y: boxY + boxH }
            : { x: boxX + boxW / 2, y: boxY };
    const dx = label.anchor.x - start.x;
    const dy = label.anchor.y - start.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const control = {
      x: (start.x + label.anchor.x) / 2 + (-dy / len) * len * 0.2,
      y: (start.y + label.anchor.y) / 2 + (dx / len) * len * 0.2,
    };
    const path = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} Q ${control.x.toFixed(1)} ${control.y.toFixed(1)} ${label.anchor.x.toFixed(1)} ${label.anchor.y.toFixed(1)}`;

    return `
      <path d="${path}" fill="none" stroke="${theme.stroke}" stroke-width="${theme.lineWidth}" stroke-linecap="round" />
      ${arrowHead(label.anchor, control, theme.stroke)}
      <rect x="${boxX.toFixed(1)}" y="${boxY.toFixed(1)}" width="${boxW.toFixed(1)}" height="${boxH}" rx="${theme.radius}" fill="${theme.fill}" stroke="${theme.stroke}" stroke-width="1.5" filter="url(#shadow)" />
      <text x="${(boxX + boxW / 2).toFixed(1)}" y="${(boxY + 22).toFixed(1)}" text-anchor="middle" font-family="${theme.font}" font-size="15" font-weight="${theme.weight}" fill="${theme.text}">${escapeXml(label.text)}</text>
    `;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${opts.width}" height="${opts.height}" viewBox="0 0 ${opts.width} ${opts.height}">
    <defs>
      <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="1" stdDeviation="3" flood-color="#000000" flood-opacity="0.2" />
      </filter>
    </defs>
    ${rendered.join("\n")}
  </svg>`;
}

export async function compositeOverlay({
  baseImagePng,
  svgString,
}: {
  baseImagePng: Buffer;
  svgString: string;
}): Promise<Buffer> {
  const meta = await sharp(baseImagePng).metadata();
  const width = meta.width ?? 1024;
  const resvg = new Resvg(svgString, {
    fitTo: { mode: "width", value: width },
  });
  const overlayPng = resvg.render().asPng();
  return await sharp(baseImagePng)
    .composite([{ input: overlayPng, blend: "over" }])
    .png()
    .toBuffer();
}
