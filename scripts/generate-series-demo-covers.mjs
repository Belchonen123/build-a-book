// Generate 4 series-mode demo covers featuring the same character "Lily".
// Cover 1 is generated text-only. Covers 2-4 use cover 1 as a reference image
// to lock identity (same trick the production app uses for consistency).
//
// Usage: GEMINI_API_KEY=... node scripts/generate-series-demo-covers.mjs

import { GoogleGenAI } from "@google/genai";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("Set GEMINI_API_KEY env var first.");
  process.exit(1);
}

const MODEL = "gemini-3-pro-image-preview";
const OUT_DIR = path.resolve("public/series-demo");

const LILY_DESCRIPTION = `Lily is a 6-year-old girl with bright curly red hair tied in two pigtails with small yellow ribbons, light freckles across her nose, kind hazel eyes, blue denim overalls over a white t-shirt with a tiny star pattern, red canvas sneakers, and she carries a small brown teddy bear.`;

const ART_STYLE =
  "soft watercolor children's book illustration, warm pastel palette, gentle lighting";

const COVERS = [
  {
    file: "01-lighthouse.png",
    title: "Lily and the Lighthouse",
    seriesLabel: "SERIES — BOOK 1",
    scene:
      "Lily standing on a rocky cliff at golden hour, looking up at a tall striped red-and-white lighthouse, the sea glittering behind her, soft pink and lavender clouds in the sky.",
  },
  {
    file: "02-sound.png",
    title: "Lily Sails the Sound",
    seriesLabel: "SERIES — BOOK 2",
    scene:
      "Lily standing in a small wooden sailboat on calm blue water, holding the rope of a yellow sail, seagulls overhead, distant green islands on the horizon, bright midday light.",
  },
  {
    file: "03-storm.png",
    title: "Lily and the Storm",
    seriesLabel: "SERIES — BOOK 3",
    scene:
      "Lily under a yellow umbrella in a wild rainstorm, dramatic dark grey-blue clouds and lightning in the distance, looking determined but small, puddles reflecting her, droplets in the air.",
  },
  {
    file: "04-home.png",
    title: "Lily Comes Home",
    seriesLabel: "SERIES — BOOK 4",
    scene:
      "Lily walking up a path toward a cozy cottage at sunset, warm orange light glowing from the windows, fireflies in the air, she smiles holding her teddy bear, soft purple-pink sky.",
  },
];

function promptFor(c, withReference) {
  const refLine = withReference
    ? `IDENTITY LOCK — the character in the reference image is Lily. Match her appearance EXACTLY: same face shape, same red curly hair in two pigtails with yellow ribbons, same freckles, same blue overalls with white star-pattern shirt, same red sneakers, same teddy bear. Do not redesign her.\n\n`
    : "";
  return `${refLine}A SINGLE children's book cover image — portrait orientation, NOT a two-page spread or duplicated layout.

Hero: ${LILY_DESCRIPTION}
Scene: ${c.scene}
Style: ${ART_STYLE}.

Title "${c.title}" displayed prominently and FULLY VISIBLE inside the cover, in large playful kid-friendly typography near the top. Subtitle "${c.seriesLabel}" smaller, centered below the title in elegant sans-serif. Title and subtitle must fit inside the visible canvas with comfortable margin — do not let any text touch or extend past the edges.

Vivid, polished, professional book cover. ONE single cover. NO TEXT outside the title and subtitle.`;
}

function extractImageBase64(response) {
  const parts = response?.candidates?.[0]?.content?.parts ?? [];
  for (const part of parts) {
    const data = part?.inlineData?.data;
    if (data) return data;
  }
  throw new Error("No image returned by Gemini");
}

async function generate(client, contents) {
  const response = await client.models.generateContent({
    model: MODEL,
    contents,
    config: {
      responseModalities: ["IMAGE"],
      imageConfig: { aspectRatio: "2:3", imageSize: "2K" },
    },
  });
  return extractImageBase64(response);
}

async function main() {
  const client = new GoogleGenAI({ apiKey });

  // Cover 1 — text only
  const first = COVERS[0];
  process.stdout.write(`Generating ${first.file} (no reference)… `);
  const firstB64 = await generate(client, [{ text: promptFor(first, false) }]);
  await writeFile(path.join(OUT_DIR, first.file), Buffer.from(firstB64, "base64"));
  console.log("done");

  // Covers 2-4 — pass cover 1 as reference image to lock Lily's appearance
  const referencePart = {
    inlineData: { mimeType: "image/png", data: firstB64 },
  };

  for (const c of COVERS.slice(1)) {
    process.stdout.write(`Generating ${c.file} (with Lily reference)… `);
    try {
      const b64 = await generate(client, [
        referencePart,
        { text: promptFor(c, true) },
      ]);
      await writeFile(path.join(OUT_DIR, c.file), Buffer.from(b64, "base64"));
      console.log("done");
    } catch (err) {
      console.error(`FAILED: ${err?.message ?? err}`);
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
