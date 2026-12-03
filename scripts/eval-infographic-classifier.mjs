import fs from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";

const envLocal = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envLocal)) {
  for (const line of fs.readFileSync(envLocal, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const [key, ...rest] = trimmed.split("=");
    if (!process.env[key]) process.env[key] = rest.join("=").replace(/^"|"$/g, "");
  }
}

const fixtures = [
  { title: "The Brave Hedgehog", pages: 12, expected: "0", type: "narrative" },
  { title: "Lily and the Lighthouse", pages: 12, expected: "0", type: "narrative" },
  { title: "Rex Builds a Garden", pages: 12, expected: "0", type: "narrative" },
  { title: "Max's Big Day", pages: 12, expected: "0", type: "narrative" },
  { title: "Sophie's New Friend", pages: 12, expected: "0", type: "narrative" },
  { title: "The Sleepy Dragon", pages: 12, expected: "0", type: "narrative" },
  { title: "All About Frogs", pages: 10, expected: "5-10", type: "nonfiction" },
  { title: "How a Fire Truck Works", pages: 10, expected: "5-10", type: "nonfiction" },
  { title: "The Parts of a Tree", pages: 10, expected: "5-10", type: "nonfiction" },
  {
    title: "Captain Riley's Ship Adventure",
    pages: 12,
    expected: "1-2",
    type: "mixed",
  },
];

const tool = {
  name: "save_eval",
  description: "Save page classification results.",
  input_schema: {
    type: "object",
    properties: {
      pages: {
        type: "array",
        items: {
          type: "object",
          properties: {
            pageNumber: { type: "number" },
            pageType: { type: "string", enum: ["narrative", "infographic"] },
          },
          required: ["pageNumber", "pageType"],
        },
      },
    },
    required: ["pages"],
  },
};

const system = `Classify children's book pages as narrative or infographic.

CLASSIFICATION RULE: Set pageType for every page.
- Use infographic ONLY when the page's primary purpose is to teach the named parts of a concrete object, animal, plant, machine, or system. Examples: "the parts of a flower," "what's inside a fire truck," "the bones of a dinosaur."
- Default to narrative for all story/character/emotional/adventure/dialogue pages. A character explaining something in the story is still NARRATIVE - infographic is for pages that are structurally a labeled diagram, not story moments.
- For narrative pages, return pageType narrative.
- Educational-looking pages can still be narrative: a character explaining something to another character is narrative; a character pointing at parts of a flower in dialogue is narrative; infographic is reserved for pages with no story action, where the whole purpose is the labeled diagram.
- When a page reads like a caption or anatomy reference rather than story prose, choose infographic.`;

function promptFor(fixture) {
  if (fixture.type === "narrative") {
    return `Create a ${fixture.pages}-page outline for "${fixture.title}", a character-driven story with scenes, dialogue, emotional beats, and plot action. Classify each page.`;
  }
  if (fixture.type === "mixed") {
    return `Create a ${fixture.pages}-page outline for "${fixture.title}", mostly a ship adventure story, with one or two diagram-like interlude pages that teach the parts of the ship. Classify each page.`;
  }
  return `Create a ${fixture.pages}-page educational nonfiction picture book outline for "${fixture.title}" that teaches concrete parts, systems, and how-things-work information. Classify each page.`;
}

function passFor(fixture, infographic) {
  if (fixture.type === "narrative") return infographic === 0;
  if (fixture.type === "mixed") return infographic >= 1 && infographic <= 3;
  return infographic >= Math.ceil(fixture.pages * 0.5);
}

function pad(value, width) {
  return String(value).padEnd(width, " ");
}

if (!process.env.ANTHROPIC_API_KEY) {
  console.error("ANTHROPIC_API_KEY is required in .env.local or the shell.");
  process.exit(1);
}

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const rows = [];
let failed = false;

for (const fixture of fixtures) {
  const message = await client.messages.create({
    model: "claude-sonnet-4-5",
    max_tokens: 2500,
    system,
    tools: [tool],
    tool_choice: { type: "tool", name: "save_eval" },
    messages: [{ role: "user", content: promptFor(fixture) }],
  });
  const toolUse = message.content.find((part) => part.type === "tool_use");
  const pages = toolUse?.input?.pages ?? [];
  const total = pages.length || fixture.pages;
  const infographic = pages.filter((page) => page.pageType === "infographic").length;
  const narrative = total - infographic;
  const pass = passFor(fixture, infographic);
  failed ||= !pass;
  rows.push({ ...fixture, total, narrative, infographic, pass });
}

console.log(
  `${pad("Brief", 35)} | Total | Narrative | Infographic | Expected Infographic | Pass`,
);
console.log("-".repeat(96));
for (const row of rows) {
  console.log(
    `${pad(row.title, 35)} | ${String(row.total).padStart(5)} | ${String(row.narrative).padStart(9)} | ${String(row.infographic).padStart(11)} | ${pad(row.expected, 20)} | ${row.pass ? "yes" : "NO"}`,
  );
}

process.exit(failed ? 1 : 0);
