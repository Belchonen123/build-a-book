// One-off: generate landing-page demo covers via Nano Banana Pro.
// Usage: node scripts/generate-demo-covers.mjs
import { GoogleGenAI } from "@google/genai";
import { writeFile } from "node:fs/promises";
import path from "node:path";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("Set GEMINI_API_KEY env var first.");
  process.exit(1);
}

const MODEL = "gemini-3-pro-image-preview";

const COVERS = [
  {
    file: "hedgehog.png",
    title: "The Brave Hedgehog",
    author: "Avery Chen",
    style: "Watercolor",
    hero:
      "a small round hedgehog with soft brown spines, big curious eyes, holding a tiny glowing lantern, standing in a moonlit meadow at night, fireflies around",
  },
  {
    file: "moon.png",
    title: "Mira and the Moon",
    author: "Jonas Pierce",
    style: "Storybook Classic",
    hero:
      "a little girl named Mira with curly black hair, yellow raincoat, bright red boots, sitting on a wooden rooftop reaching up toward a smiling crescent moon, starry indigo sky",
  },
  {
    file: "garden.png",
    title: "Rex Builds a Garden",
    author: "Lina Park",
    style: "Cartoon",
    hero:
      "a friendly orange tabby cat named Rex wearing denim overalls and a yellow sun hat, holding a small wooden trowel, surrounded by oversized blooming sunflowers and tomato plants in a sunny backyard",
  },
];

function promptFor(c) {
  return `A SINGLE children's book cover image — portrait orientation, NOT a two-page spread or duplicated layout. Hero image: ${c.hero}, in a ${c.style} illustration. Title "${c.title}" displayed prominently and FULLY VISIBLE inside the cover, in large playful kid-friendly typography near the top. Author name "${c.author}" smaller and fully readable near the bottom. Title and author text must fit inside the visible canvas with margin — do not let any text touch or extend past the edges. Vivid colors, eye-catching, professional book cover design. ONE single cover, not a spread.`;
}

function extractImageBase64(response) {
  const parts = response?.candidates?.[0]?.content?.parts ?? [];
  for (const part of parts) {
    const data = part?.inlineData?.data;
    if (data) return data;
  }
  throw new Error("No image returned by Gemini");
}

async function main() {
  const client = new GoogleGenAI({ apiKey });
  const outDir = path.resolve("public/demo-covers");
  for (const cover of COVERS) {
    process.stdout.write(`Generating ${cover.file}… `);
    try {
      const response = await client.models.generateContent({
        model: MODEL,
        contents: [{ text: promptFor(cover) }],
        config: {
          responseModalities: ["IMAGE"],
          imageConfig: {
            aspectRatio: "2:3",
            imageSize: "2K",
          },
        },
      });
      const b64 = extractImageBase64(response);
      await writeFile(path.join(outDir, cover.file), Buffer.from(b64, "base64"));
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
