"use node";

import { v } from "convex/values";
import Anthropic from "@anthropic-ai/sdk";
import { action } from "./_generated/server";
import { internal } from "./_generated/api";
import { Doc } from "./_generated/dataModel";
import { requireBookOwner } from "./authz";
import { isValidAnchorDescription, LabelSpec, PageType } from "./lib/pageTypes";

function ageBandGuidance(ageRange: string): {
  voice: string;
  beats: string;
  length: string;
  vocab: string;
} {
  if (ageRange.startsWith("3")) {
    return {
      voice:
        "Picture-book voice — warm, intimate, observational. Write like Mac Barnett, Sandra Boynton, or Maurice Sendak (Where the Wild Things Are). Concrete and physical, never abstract. One small idea per page, told through what a character does or sees, not what they 'feel.'",
      beats:
        "Each page is ONE clear beat: a thing seen, a thing tried, a small surprise, a turn. Page-turn cliffhangers between spreads (page 3 ends mid-action, page 4 resolves). Use repetition and rhythm — kids feel structure before they understand it.",
      length:
        "1–2 short sentences per page. Total story 120–250 words. Sentences read aloud cleanly.",
      vocab:
        "Concrete nouns and strong verbs. No abstract concepts ('responsibility', 'feelings'). Onomatopoeia and a touch of rhyme are good when they earn their place — don't force a rhyme scheme.",
    };
  }
  if (ageRange.startsWith("6")) {
    return {
      voice:
        "Early-reader voice — lively, character-driven, lightly funny. Think Mo Willems or Cynthia Rylant. The narrator has a personality. Real (small) problems, real feelings — but shown through action and dialogue, not narrated.",
      beats:
        "Each page advances the situation or shifts the emotional temperature. Setup → first try → setback → bigger try → resolution. Use scene-level dialogue where it earns its keep.",
      length:
        "2–4 sentences per page. Total story 400–700 words.",
      vocab:
        "Grade 2–3 base, occasional mildly challenging word inferable from context. Vary sentence rhythm.",
    };
  }
  if (ageRange.startsWith("13")) {
    return {
      voice:
        "Accessible YA — emotionally honest, sharper stakes, real interiority. Think early Rainbow Rowell or Jacqueline Woodson. Cinematic without sliding into adult fiction. Subtext over explanation. Characters carry secrets, contradictions, longings.",
      beats:
        "Every page does narrative work: complication, revelation, decision, reversal, cost. No filler scenes. Internal conflict belongs on the page through specific behavior, not narrated.",
      length:
        "4–8 substantive sentences per page (90–150 words). Total story 2,200–3,500 words.",
      vocab:
        "Rich and precise. Layered dialogue. Varied sentence structure — fragments earn their place. Specific sensory detail over generic description.",
    };
  }
  // 9–12 middle-grade
  return {
    voice:
      "Middle-grade voice — literary, vivid, unafraid of subtlety. Think Kate DiCamillo (Because of Winn-Dixie), Katherine Applegate (The One and Only Ivan), Roald Dahl, R.J. Palacio. NOT picture-book voice. Treat the reader as an intelligent listener with feelings.",
    beats:
      "A real arc with rising tension. Each page either advances the plot, deepens character, or builds atmosphere — preferably two of the three. Avoid: cheerful montage, recap, summary, didactic closing.",
    length:
      "3–6 substantive sentences per page (60–120 words). Total story 1,500–2,500 words.",
    vocab:
      "Rich but accessible. Precise verbs, evocative nouns, occasional advanced word inferable from context. Vary sentence length and rhythm. Use compound and complex sentences. Real dialogue with subtext.",
  };
}

const STORY_TOOL = {
  name: "save_story",
  description: "Save the generated children's book story.",
  input_schema: {
    type: "object" as const,
    properties: {
      title: {
        type: "string",
        description:
          "A catchy children's-book title. Specific over generic. Concrete noun in the title is good. Avoid: 'The Adventure of…', 'A Magical Journey…', 'Little X and the Big Y' clichés.",
      },
      characters: {
        type: "array",
        items: {
          type: "object",
          properties: {
            name: { type: "string" },
            description: {
              type: "string",
              description:
                "Detailed VISUAL description, 50–90 words, written for an image model. Required elements: (1) approximate age, (2) hair color/length/texture/style, (3) skin tone, (4) eye color, (5) ONE distinctive silhouette element (a hat, hairstyle shape, signature coat, prop they always carry) that reads at thumbnail size, (6) signature outfit constrained to 2–3 main colors — top, bottom, footwear, (7) one or two distinctive features (freckles, dimples, glasses, scar, gap-tooth). NO personality traits. NO abstract qualities. NO mood words. This is fed verbatim to an image model and used as the ground truth across every page.",
            },
          },
          required: ["name", "description"],
        },
        description:
          "Every named character that appears anywhere in the pages — protagonists, sidekicks, parents, teachers, the librarian who shows up once. If a name appears in any page's text, the character belongs here with a full visual description. Unnamed characters (\"the doctor\", \"a stranger\") can be omitted.",
      },
      pages: {
        type: "array",
        description:
          "Exactly one object per story beat/page. Do not serialize this array as JSON inside a page's text field.",
        items: {
          type: "object",
          properties: {
            text: {
              type: "string",
              description:
                "Age-appropriate page text following the reading-level rules in the system prompt. Each page does ONE narrative job. No two adjacent pages do the same job. This must be prose only, never JSON, markdown, or a serialized list of pages.",
            },
            imagePrompt: {
              type: "string",
              description:
                "Image prompt for this beat. STRUCTURE: 'SHOT: <wide / medium / close-up / extreme close-up / over-the-shoulder / POV / aerial / low-angle / Dutch-angle>. SUBJECT: <which characters are present, what they are doing — only characters actually in this page's text>. ENVIRONMENT: <where, with two specific sensory anchors>. LIGHT: <time of day + light quality, e.g. golden-hour side light, blue-hour overcast, candlelit, harsh noon>. MOOD: <one emotion word for the scene>. PALETTE: <two dominant colors + one accent>.' VARY the SHOT across pages — no two adjacent pages share a shot type. Include verbatim the visual descriptions of any character actually on this page. Faithful to what the page text describes — same setting, same activity, same objects. No invented details that contradict the text. End with: ', children's-book illustration in <ART_STYLE>.' For narrative books, you MAY include in the imagePrompt a brief DIEGETIC TEXT note specifying any in-world text that should appear (a sign, a book title, a letter's contents, a sound effect, a banner) — each ≤8 words, factually grounded in this page's text. Do not add educational labels or floating callouts to narrative books. For infographic books, end the prompt with: \" LABELS: 2–5 short on-illustration text elements (each ≤8 words) — a top header, 1–2 callout-box tips, in-scene labels with leader lines pointing to real objects, and/or sticky-note captions. Each label MUST be factually relevant to this beat's text. Keep labels inside safe print margins and readable.\"",
            },
            arcPosition: {
              type: "string",
              enum: [
                "setup",
                "first_try",
                "complication",
                "setback",
                "turn",
                "climax",
                "resolution",
              ],
              description:
                "Where this page sits in the story arc. The full set of pages should hit setup → at least one try/complication → a setback → a turn → climax → resolution, in roughly that order. Multiple adjacent pages may share a tag, but the arc must move forward across the book — do not regress.",
            },
            emotionalBeat: {
              type: "string",
              description:
                "1–2 sentences of pure SUBTEXT for the image model. What is the focal character feeling that they are NOT saying out loud? Describe it in concrete behavioral terms — what their hands are doing, what their eyes are doing, what they're avoiding looking at, how their shoulders sit. NO emotion labels.",
            },
            sensoryAnchors: {
              type: "array",
              items: { type: "string" },
              minItems: 2,
              maxItems: 3,
              description:
                "EXACTLY 2, occasionally 3, concrete physical specifics pulled from or implied by this page's text. Each one is a short noun phrase — a texture, a material, an object, a sound source, a quality of light or air. Concrete over abstract.",
            },
            pageType: {
              type: "string",
              enum: ["narrative", "infographic"],
            },
            labels: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  text: {
                    type: "string",
                    description: "Short label shown on the page, e.g., 'wing'",
                  },
                  anchorDescription: {
                    type: "string",
                    description:
                      "Concrete description of the visible part the arrow points to, used by a vision model. Min 10 chars, name a specific physical part. Examples: 'the bird's left wing feathers', 'the largest sunflower in the foreground'.",
                  },
                },
                required: ["id", "text", "anchorDescription"],
              },
            },
          },
          required: [
            "text",
            "imagePrompt",
            "arcPosition",
            "emotionalBeat",
            "sensoryAnchors",
            "pageType",
            "labels",
          ],
        },
      },
      bookStyle: {
        type: "string",
        enum: ["narrative", "infographic"],
        description:
          "narrative = a told story (characters, plot, emotional arc — e.g. a brave hedgehog at night). infographic = an explainer/educational picture book where each spread teaches a concept with labels, callouts, and diagrams (e.g. how the eye works, why we sleep, what plants need). Pick infographic ONLY if the prompt is fundamentally educational — about a real concept, system, or how-things-work topic. Default to narrative for anything story-shaped.",
      },
    },
    required: ["title", "characters", "pages", "bookStyle"],
  },
};

type GeneratedPage = {
  text: string;
  imagePrompt: string;
  arcPosition?: string;
  emotionalBeat?: string;
  sensoryAnchors?: string[];
  pageType?: PageType;
  labels?: LabelSpec[];
};
type GeneratedCharacter = { name: string; description: string };

function parseJsonLike(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (!trimmed) return value;
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim();
    if (fenced) {
      try {
        return JSON.parse(fenced);
      } catch {
        // Fall through to object/array substring recovery below.
      }
    }
    const firstObject = trimmed.indexOf("{");
    const firstArray = trimmed.indexOf("[");
    const starts = [firstObject, firstArray].filter((i) => i >= 0);
    if (starts.length > 0) {
      const start = Math.min(...starts);
      const end = Math.max(trimmed.lastIndexOf("}"), trimmed.lastIndexOf("]"));
      if (end > start) {
        try {
          return JSON.parse(trimmed.slice(start, end + 1));
        } catch {
          // Keep original value when recovery fails.
        }
      }
    }
    return value;
  }
}

function normalizeGeneratedPages(value: unknown): GeneratedPage[] {
  const fallbackPromptFor = (text: string): string =>
    `SHOT: medium. SUBJECT: the focal character acting out this page: ${text.slice(0, 220)}. ENVIRONMENT: faithful to the page text with two concrete physical details. LIGHT: natural storybook light. MOOD: attentive. PALETTE: warm neutrals plus one story-specific accent, children's-book illustration in <ART_STYLE>.`;

  const pagesFromString = (text: string): GeneratedPage[] => {
    const trimmed = text.trim();
    if (!trimmed) return [];
    const chunks = trimmed
      .split(/\n(?=(?:page|spread)\s*\d+\s*[:.\-)]|\d+\s*[:.\-)]\s+)/gi)
      .map((chunk) =>
        chunk
          .replace(/^(?:page|spread)?\s*\d+\s*[:.\-)]\s*/i, "")
          .trim(),
      )
      .filter((chunk) => chunk.length > 0);
    const usable = chunks.length > 1 ? chunks : [trimmed];
    return usable.map((text) => ({
      text,
      imagePrompt: fallbackPromptFor(text),
    }));
  };

  const firstString = (
    obj: Record<string, unknown>,
    keys: string[],
  ): string | undefined => {
    for (const key of keys) {
      const value = obj[key];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
    return undefined;
  };

  const stringArray = (value: unknown): string[] | undefined => {
    if (!Array.isArray(value)) return undefined;
    const cleaned = value
      .filter((s): s is string => typeof s === "string")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    return cleaned.length > 0 ? cleaned : undefined;
  };

  const labelsFromValue = (value: unknown): LabelSpec[] | undefined => {
    if (!Array.isArray(value)) return undefined;
    const labels = value
      .map((entry, index) => {
        const parsed = parseJsonLike(entry);
        if (typeof parsed !== "object" || parsed === null) return null;
        const obj = parsed as Record<string, unknown>;
        const text = typeof obj.text === "string" ? obj.text.trim() : "";
        const anchorDescription =
          typeof obj.anchorDescription === "string"
            ? obj.anchorDescription.trim()
            : "";
        if (!text || !anchorDescription) return null;
        return {
          id:
            typeof obj.id === "string" && obj.id.trim()
              ? obj.id.trim()
              : `label-${index + 1}`,
          text,
          anchorDescription,
        };
      })
      .filter((label): label is LabelSpec => label !== null);
    return labels.length > 0 ? labels : undefined;
  };

  const pageFromObject = (obj: Record<string, unknown>): GeneratedPage | null => {
    const text = firstString(obj, [
      "text",
      "pageText",
      "page_text",
      "storyText",
      "story_text",
      "copy",
      "content",
      "narration",
      "narrative",
      "words",
      "body",
      "pageCopy",
      "page_copy",
      "story",
    ]);
    if (!text) return null;
    const imagePrompt =
      firstString(obj, [
        "imagePrompt",
        "image_prompt",
        "illustrationPrompt",
        "illustration_prompt",
        "visualPrompt",
        "visual_prompt",
        "artPrompt",
        "art_prompt",
        "prompt",
        "scenePrompt",
        "scene_prompt",
      ]) ?? fallbackPromptFor(text);
    const arcPosition =
      firstString(obj, ["arcPosition", "arc_position", "arc", "storyBeat"]) ??
      undefined;
    const emotionalBeat =
      firstString(obj, ["emotionalBeat", "emotional_beat", "subtext"]) ??
      undefined;
    const sensoryAnchors =
      stringArray(obj.sensoryAnchors) ??
      stringArray(obj.sensory_anchors) ??
      stringArray(obj.anchors);
    const rawPageType =
      typeof obj.pageType === "string"
        ? obj.pageType
        : typeof obj.page_type === "string"
          ? obj.page_type
          : undefined;
    const pageType: PageType | undefined =
      rawPageType === "infographic"
        ? "infographic"
        : rawPageType === "narrative"
          ? "narrative"
          : undefined;
    return {
      text,
      imagePrompt,
      arcPosition,
      emotionalBeat,
      sensoryAnchors,
      pageType,
      labels: labelsFromValue(obj.labels),
    };
  };

  const pagesFromValue = (raw: unknown, depth = 0): GeneratedPage[] => {
    if (depth > 6) return [];

    const parsed = parseJsonLike(raw);

    if (typeof parsed === "string") {
      const text = parsed.trim();
      if (!text) return [];

      const nested = parseJsonLike(text);
      if (nested !== text) {
        const nestedPages = pagesFromValue(nested, depth + 1);
        if (nestedPages.length > 0) return nestedPages;
      }

      return pagesFromString(text);
    }

    if (Array.isArray(parsed)) {
      return parsed.flatMap((entry) => pagesFromValue(entry, depth + 1));
    }

    if (typeof parsed !== "object" || parsed === null) return [];

    const record = parsed as Record<string, unknown>;
    const nestedList = record.pages ?? record.items ?? record.entries;
    if (nestedList !== undefined && nestedList !== parsed) {
      const nestedPages = pagesFromValue(nestedList, depth + 1);
      if (nestedPages.length > 0) return nestedPages;
    }

    for (const key of ["page", "story", "scene", "spread", "contentBlock"]) {
      const nested = record[key];
      if (nested && typeof nested === "object") {
        const nestedPages = pagesFromValue(nested, depth + 1);
        if (nestedPages.length > 0) return nestedPages;
      }
    }

    const textValue = firstString(record, [
      "text",
      "pageText",
      "page_text",
      "storyText",
      "story_text",
      "copy",
      "content",
      "narration",
      "narrative",
      "words",
      "body",
      "pageCopy",
      "page_copy",
      "story",
    ]);
    if (textValue) {
      const nestedText = parseJsonLike(textValue);
      if (nestedText !== textValue) {
        const nestedPages = pagesFromValue(nestedText, depth + 1);
        if (nestedPages.length > 0) return nestedPages;
      }
    }

    const directPage = pageFromObject(record);
    if (directPage) return [directPage];

    return Object.entries(record)
      .map(([key, page]) => ({
        key,
        pages: pagesFromValue(page, depth + 1),
        keyNum: Number(key.match(/\d+/)?.[0] ?? Number.MAX_SAFE_INTEGER),
      }))
      .filter((entry) => entry.pages.length > 0)
      .sort((a, b) => a.keyNum - b.keyNum)
      .flatMap((entry) => entry.pages);
  };

  return pagesFromValue(value);
}

function normalizeGeneratedCharacters(value: unknown): GeneratedCharacter[] {
  const parsed = parseJsonLike(value);
  const entries = Array.isArray(parsed)
    ? parsed
    : typeof parsed === "object" && parsed !== null
      ? Object.values(parsed as Record<string, unknown>)
      : [];

  return entries
    .map((character) => parseJsonLike(character))
    .filter(
      (character): character is GeneratedCharacter =>
        typeof character === "object" &&
        character !== null &&
        typeof (character as { name?: unknown }).name === "string" &&
        typeof (character as { description?: unknown }).description === "string",
    )
    .map((character) => ({
      name: character.name.trim(),
      description: character.description.trim(),
    }))
    .filter(
      (character) =>
        character.name.length > 0 && character.description.length > 0,
    );
}

export const generateStory: ReturnType<typeof action> = action({
  args: { bookId: v.id("books") },
  handler: async (ctx, { bookId }) => {
    const book = await requireBookOwner(ctx, bookId);

    await ctx.runMutation(internal.books.setStatus, { id: bookId, status: "generating" });
    const jobId = await ctx.runMutation(internal.jobs.create, {
      bookId,
      jobType: "story",
    });
    const progress = (p: number) =>
      ctx.runMutation(internal.jobs.setProgress, { id: jobId, progress: p });

    let lastLogAt = 0;
    const logSafe = async (msg: string) => {
      lastLogAt = Date.now();
      await ctx.runMutation(internal.jobs.appendMessage, {
        id: jobId,
        message: msg,
      });
    };
    await logSafe("Reading your idea...");
    await progress(2);
    await logSafe("Checking the age range and reading level...");
    await progress(4);

    const HEARTBEAT_MESSAGES = [
      "Sketching the first story beats...",
      "Balancing quiet pages with action pages...",
      "Layering in dialogue...",
      "Tuning the rhythm of each page turn...",
      "Building toward the climax...",
      "Checking that every spread has a clear scene...",
      "Brushing in sensory detail...",
      "Varying the illustration shots...",
      "Tightening every line...",
      "Finding the emotional through-line...",
      "Choosing punchier verbs...",
      "Checking page-to-page continuity...",
      "Setting up the ending...",
      "Polishing the final beat...",
    ];
    let heartbeatIdx = 0;
    const heartbeat = setInterval(async () => {
      if (Date.now() - lastLogAt > 12000) {
        const msg =
          HEARTBEAT_MESSAGES[heartbeatIdx % HEARTBEAT_MESSAGES.length];
        heartbeatIdx++;
        try {
          await logSafe(msg);
        } catch {
          // Ignore - Convex may have closed the action context already
        }
      }
    }, 8000);

    // pageCount is the number of interior story slots after front matter.
    // The PDF always alternates one text page and one image page, so story
    // generation writes one beat per text/image pair.
    const storyPageCount = Math.max(1, Math.floor(book.pageCount / 2));
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const existingCharacters = (await ctx.runQuery(
      internal.characters.listForBookInternal,
      { bookId },
    )) as Array<{ name: string; description: string }>;
    const lockedCast = existingCharacters.map((c) => ({
      name: c.name,
      description: c.description,
    }));

    try {
      const ageGuidance = ageBandGuidance(book.ageRange);

      const titleInstruction = book.title.trim()
        ?
         `Title: use exactly "${book.title}" — do not change it.`
        : `Title: invent a catchy, specific title (avoid the clichés listed in the system prompt).`;

      const bookStyleDirective = book.bookStyle
        ? `Book style: this book's bookStyle is locked to "${book.bookStyle}". Return that exact value in the tool call's bookStyle field. ${
            book.bookStyle === "infographic"
              ? "Write the pages as an explainer/educational picture book — every spread teaches part of a concept — and follow the LABELS instruction in the imagePrompt description."
              : "Write the pages as a told story with characters, scenes, and an emotional arc — and OMIT any LABELS segment from imagePrompts."
          }`
        : `Book style: decide whether this idea is fundamentally narrative (a told story with characters and an emotional arc) or infographic (an educational picture book that explains a real concept, system, or how-something-works topic). Default to narrative for anything story-shaped. Return your decision in the tool call's bookStyle field and follow the matching LABELS rule in the imagePrompt description.`;

      const lockedCastBlock =
        lockedCast.length > 0
          ?
           `\nLOCKED CAST — the user provided these characters. Use them exactly as described, do not rename or redesign, and make them central where the idea allows:\n${lockedCast
              .map((c) => `- ${c.name}: ${c.description}`)
              .join("\n")}\n\nReturn these characters in the characters array using identical names and descriptions, then write the story around them. You may add named side characters only if a page truly needs them.\n`
          : "";

      const SYSTEM_PROMPT = `You are a working children's-book author and editor. You write the way the best of your field write — with restraint, specificity, and respect for the reader.

You are NOT a friendly AI assistant. You are NOT writing greeting-card copy. You are writing literature for young readers.

VOICE FOR THIS BOOK:
${ageGuidance.voice}

PAGE STRUCTURE:
${ageGuidance.beats}

LENGTH PER PAGE:
${ageGuidance.length}

LANGUAGE:
${ageGuidance.vocab}

CRAFT RULES — apply to every page:
- Open in motion or sensation. Never start a page with exposition or a summary of where we are.
- Show feeling through action, dialogue, and sensory specifics. Never name an emotion the reader can infer ("she was happy", "he felt scared"). Cut the word and write what the character did with their hands instead.
- One concrete sensory anchor per page (a specific sound, smell, texture, light quality).
- Use strong verbs. Cut adverbs of feeling ("happily", "sadly", "excitedly") and intensifiers ("very", "really", "so").
- Dialogue should reveal character or move plot. Never use dialogue to explain backstory.
- Subtext: what is NOT said carries weight.
- Withhold. Trust the reader to feel the thing without being told.

ANTI-PATTERNS — do not produce these phrases, ever:
- "With a smile, ..." / "smiling, ..." / "happily, ..." as a beat opener
- "Little did <X> know..."
- "Suddenly, ..." (almost always cuttable)
- "<X> felt <emotion>"
- Rhetorical questions to the reader ("Can you guess what happened next")
- Didactic morals tacked on at the end ("And that's how <X> learned the value of <Y>.")
- "<X> couldn't believe <their> eyes"
- "It was the best day ever."
- Generic descriptors: "beautiful day", "perfect moment", "magical place"
- AI-pattern endings: "And from that day on, ..." / "And they all lived happily..."

ARC:
The story must have a real shape across the pages — setup, a first attempt that doesn't fully work, a complication or reversal, a choice with a cost, a resolution that feels earned. Not a string of cheerful vignettes. The protagonist should change, or notice something, by the end.

IMAGE PROMPTS:
Each page's imagePrompt must be a faithful visual translation of that page's text AND deliberately varied in cinematography from the surrounding pages. Follow the SHOT / SUBJECT / ENVIRONMENT / LIGHT / MOOD / PALETTE structure described in the tool schema. No two adjacent pages share the same SHOT type. Read the page text before writing each imagePrompt and make sure the depicted scene matches the words exactly.

STRUCTURED SIGNALS FOR THE IMAGE MODEL:
For each page, beyond the imagePrompt itself, you must also return:

- arcPosition: where this page sits in the arc (setup / first_try / complication / setback / turn / climax / resolution). The book MUST visit at least a setup, one try-or-complication, a setback, a turn, the climax, and a resolution across its pages. Adjacent pages can share a tag, but never regress backward.

- emotionalBeat: 1-2 sentences of pure subtext for the image model. What is the focal character feeling that they are NOT saying? Describe it as concrete behavior - hands, eyes, shoulders, the thing they are avoiding looking at. No emotion labels. This is the single most important signal for producing illustrations with real interior life instead of dead-eyed AI portrait stares.

- sensoryAnchors: exactly 2, occasionally 3, concrete physical specifics from this page - a texture, a material, an object, a sound source, a quality of light. Short noun phrases. Concrete over abstract. These force the illustrator to render specifics instead of generic AI stock detail.

Treat these as REQUIRED fields, not afterthoughts. The image model is fed them verbatim and they are what differentiate a polished printed picture book from a flat AI illustration.`;

      const INFOGRAPHIC_RULE = `

CLASSIFICATION RULE: Set pageType for every page.
- Use infographic ONLY when the page's primary purpose is to teach the named parts of a concrete object, animal, plant, machine, or system. Examples: "the parts of a flower," "what's inside a fire truck," "the bones of a dinosaur."
- Default to narrative for all story/character/emotional/adventure/dialogue pages. A character explaining something in the story is still NARRATIVE - infographic is for pages that are structurally a labeled diagram, not story moments.
- For infographic pages provide 3-6 labels. Each anchorDescription MUST name a specific physical part visible in the scene with at least 10 characters and no vague adjectives ("special," "cool," "magical").
- For narrative pages, return labels: [].
- Educational-looking pages can still be narrative: a character explaining something to another character is narrative; a character pointing at parts of a flower in dialogue is narrative; infographic is reserved for pages with no story action, where the whole purpose is the labeled diagram.
- When a page reads like a caption or anatomy reference rather than story prose, choose infographic.`;

      await logSafe(
        lockedCast.length > 0
          ?
          `Loading ${lockedCast.length} locked character${lockedCast.length === 1 ? "" : "s"}...`
          : "Inventing characters...",
      );
      await progress(8);
      await logSafe("Mapping the beginning, middle, and ending...");
      await progress(10);
      await logSafe(`Planning ${storyPageCount} page turns...`);
      await progress(12);
      await logSafe("Choosing varied scenes for the illustrations...");
      await progress(14);

      const stream = client.messages.stream({
        model: "claude-sonnet-4-5",
        // Generous output budget — a 32-page middle-grade or YA book with
        // rich character descriptions can easily exceed 15k output tokens.
        max_tokens: 32000,
        system: `${SYSTEM_PROMPT}${INFOGRAPHIC_RULE}`,
        tools: [STORY_TOOL],
        tool_choice: { type: "tool", name: "save_story" },
        messages: [
          {
            role: "user",
            content: `Write a children's book.

IDEA:
"${book.prompt}"

PARAMETERS:
- Audience age: ${book.ageRange}
- Illustration art style: ${book.artStyle}
- Page count: exactly ${storyPageCount} story beats. Each beat becomes one large text page plus one full image page in the KDP PDF. Front matter is added separately.
- ${titleInstruction}
${bookStyleDirective}
${lockedCastBlock}
DELIVERABLES (via the save_story tool):
1. title
2. characters — every NAMED character with a visual-only description per the tool schema
3. pages — exactly ${storyPageCount} entries, each with text, imagePrompt, arcPosition, emotionalBeat, and sensoryAnchors. Each entry must work as one complete left/right spread: readable text on one page, matching image on the facing page.
   Hard rule: pages must be a real array with ${storyPageCount} separate objects. Never put the whole page array, markdown, or JSON text inside page 1's text field.

Before you finalize each page's imagePrompt: re-read the page's text and confirm the prompt depicts the SAME setting, SAME characters present, SAME action, SAME objects. If the text says "the chalkboard had a leaf diagram", the chalkboard in the image MUST show a leaf diagram. Vary the SHOT type page-to-page.

Return the result via the save_story tool.`,
          },
        ],
      });

      // ---- Live progress hooks tied to the Anthropic stream ----
      let sawTitleEvent = false;
      let sawCharsEvent = false;
      let lastPageCount = 0;
      let lastMutate = 0;

      stream.on("inputJson", async (_delta: unknown, snapshot: unknown) => {
        const acc =
          typeof snapshot === "string"
            ?
             snapshot
            : snapshot
              ?
               JSON.stringify(snapshot)
              : "";
        if (!sawTitleEvent && /"title"\s*:/.test(acc)) {
          sawTitleEvent = true;
          await logSafe("Drafting the title...");
          await progress(18);
        }
        if (!sawCharsEvent && /"characters"\s*:/.test(acc)) {
          sawCharsEvent = true;
          await logSafe(
            lockedCast.length > 0
              ?
               "Pinning the cast to your locked characters..."
              : "Casting characters with visual descriptions...",
          );
          await progress(25);
          await logSafe("Checking character names and visual traits...");
          await progress(28);
        }
        const matches = acc.match(/"text"\s*:/g);
        const count = matches ? matches.length : 0;
        if (count > lastPageCount && Date.now() - lastMutate > 600) {
          lastPageCount = count;
          lastMutate = Date.now();
          await logSafe(`Writing story beat ${count} of ${storyPageCount}...`);
          const pct = Math.min(
            85,
            30 + Math.round((count / storyPageCount) * 55),
          );
          await progress(pct);
        }
      });

      const finalMessage = await stream.finalMessage();
      clearInterval(heartbeat);
      await logSafe("Polishing...");
      await progress(90);

      const toolUse = finalMessage.content.find((c) => c.type === "tool_use");
      if (!toolUse || toolUse.type !== "tool_use") {
        console.error(
          "storyGen: no tool_use in response. content=",
          JSON.stringify(finalMessage.content).slice(0, 1000),
        );
        throw new Error("Model did not return structured story output");
      }
      const rawInput = (toolUse as any).input as unknown;
      const rawInputObject =
        rawInput && typeof rawInput === "object"
          ? (rawInput as Record<string, unknown>)
          : {};
      console.log(
        "storyGen: tool_use.input shape =",
        rawInput && typeof rawInput === "object"
          ?
           Object.keys(rawInput as object)
          : typeof rawInput,
      );
      const normalizedPages = normalizeGeneratedPages(rawInputObject.pages);
      const normalizedCharacters = normalizeGeneratedCharacters(
        rawInputObject.characters,
      );
      const data = (rawInput ?? {}) as {
        title: string;
        characters: { name: string; description: string }[];
        pages: GeneratedPage[];
        bookStyle?: "narrative" | "infographic";
      };

      const resolvedStyle: "narrative" | "infographic" =
        book.bookStyle ??
        (data.bookStyle === "infographic" ? "infographic" : "narrative");
      if (book.bookStyle !== resolvedStyle) {
        await ctx.runMutation(internal.books.setBookStyleInternal, {
          id: bookId,
          bookStyle: resolvedStyle,
        });
      }

      if (normalizedPages.length === 0) {
        const stopReason = (finalMessage as any).stop_reason;
        const usage = (finalMessage as any).usage;
        const pagePreview =
          rawInputObject.pages === undefined
            ? "pages missing"
            : JSON.stringify(rawInputObject.pages).slice(0, 900);
        const preview =
          typeof rawInput === "object" && rawInput !== null
            ?
             JSON.stringify(rawInput).slice(0, 600)
            : String(rawInput);
        console.error(
          `storyGen: empty pages. stop_reason=${stopReason} output_tokens=${usage.output_tokens} keys=${
            rawInput && typeof rawInput === "object"
              ?
               Object.keys(rawInput as object).join(",")
              : "n/a"
          } preview=${preview} pagePreview=${pagePreview}`,
        );
        throw new Error(
          `Model returned no readable pages (stop_reason=${stopReason ?? "unknown"}, output_tokens=${usage?.output_tokens ?? ""}, keys=${
            rawInput && typeof rawInput === "object"
              ?
               Object.keys(rawInput as object).join(",")
              : "n/a"
          }). Check Convex logs for the response preview.`,
        );
      }
      // Be tolerant: Claude sometimes returns +/-1-2 pages from the target.
      // Trim if too many; if too few, accept and let the user regenerate.
      let finalPages = normalizedPages.map((page, index) => {
        const pageType: PageType =
          book.disableInfographics === true
            ? "narrative"
            : page.pageType === "infographic"
              ? "infographic"
              : "narrative";
        if (pageType !== "infographic") {
          return { ...page, pageType: "narrative" as const, labels: [] };
        }
        const labels = (page.labels ?? []).filter(
          (label) => label.text.trim() && label.anchorDescription.trim(),
        );
        const failures = labels
          .map((label) => ({
            label,
            result: isValidAnchorDescription(label.anchorDescription),
          }))
          .filter(({ result }) => !result.valid);
        if (labels.length < 3 || failures.length > 0) {
          const reasons =
            labels.length < 3
              ? ["fewer than 3 labels"]
              : failures.map(
                  ({ label, result }) =>
                    `${label.text}: ${result.reason ?? "invalid"}`,
                );
          void logSafe(
            `Page ${index + 1} demoted to narrative (invalid infographic labels: ${reasons.join("; ")}).`,
          );
          return { ...page, pageType: "narrative" as const, labels: [] };
        }
        return { ...page, pageType, labels: labels.slice(0, 6) };
      });
      if (finalPages.length > storyPageCount) {
        await logSafe(
          `Trimming to ${storyPageCount} story beats (model returned ${finalPages.length})...`,
        );
        finalPages = finalPages.slice(0, storyPageCount);
      } else if (finalPages.length < storyPageCount) {
        await logSafe(
          `Saving ${finalPages.length} story beats (target was ${storyPageCount}). You can regenerate to retry.`,
        );
      }

      await ctx.runMutation(internal.books.writeStoryResult, {
        id: bookId,
        title:
          typeof rawInputObject.title === "string" ? rawInputObject.title : "",
        characters: normalizedCharacters,
        pages: finalPages.map((p) => ({
          text: p.text,
          imagePrompt: p.imagePrompt,
          arcPosition: p.arcPosition,
          emotionalBeat: p.emotionalBeat,
          sensoryAnchors: p.sensoryAnchors,
          pageType: p.pageType,
          labels: p.labels,
        })),
      });

      await logSafe(`Saved ${finalPages.length} pages - your story is live.`);
      await ctx.runMutation(internal.jobs.finish, {
        id: jobId,
        status: "complete",
      });

      return { ok: true as const };
    } catch (err) {
      clearInterval(heartbeat);
      const msg = err instanceof Error ? err.message : String(err);
      await ctx.runMutation(internal.jobs.finish, {
        id: jobId,
        status: "failed",
        error: msg,
      });
      await ctx.runMutation(internal.books.recordJobError, {
        bookId,
        jobType: "story",
        error: msg,
      });
      throw err;
    }
  },
});

const REGEN_TOOL = {
  name: "save_image_prompts",
  description: "Save rewritten image prompts and structured signals for each page.",
  input_schema: {
    type: "object" as const,
    properties: {
      prompts: {
        type: "array",
        items: {
          type: "object",
          properties: {
            pageNumber: { type: "number" },
            imagePrompt: { type: "string" },
            arcPosition: {
              type: "string",
              enum: [
                "setup",
                "first_try",
                "complication",
                "setback",
                "turn",
                "climax",
                "resolution",
              ],
            },
            emotionalBeat: { type: "string" },
            sensoryAnchors: {
              type: "array",
              items: { type: "string" },
              minItems: 2,
              maxItems: 3,
            },
          },
          required: [
            "pageNumber",
            "imagePrompt",
            "arcPosition",
            "emotionalBeat",
            "sensoryAnchors",
          ],
        },
      },
    },
    required: ["prompts"],
  },
};

export const regenerateImagePrompts: ReturnType<typeof action> = action({
  args: { bookId: v.id("books") },
  handler: async (ctx, { bookId }) => {
    const book = await requireBookOwner(ctx, bookId);

    const [characters, pages] = (await Promise.all([
      ctx.runQuery(internal.characters.listForBookInternal, { bookId }),
      ctx.runQuery(internal.pages.listForBookInternal, { bookId }),
    ])) as [Doc<"characters">[], Doc<"pages">[]];

    const sortedPages = [...pages].sort((a, b) => a.pageNumber - b.pageNumber);
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    try {
      const message = await client.messages.create({
        model: "claude-sonnet-4-5",
        max_tokens: 16000,
        tools: [REGEN_TOOL],
        tool_choice: { type: "tool", name: "save_image_prompts" },
        messages: [
          {
            role: "user",
            content: `Rewrite the image prompt AND structured visual signals for every page of this children's book.

For each page return:

1. imagePrompt - must follow this structure:
  SHOT: <one of wide / medium / close-up / extreme close-up / over-the-shoulder / POV / aerial / low-angle / Dutch-angle>.
  SUBJECT: which characters are present and what they are doing — only characters mentioned in this page's text.
  ENVIRONMENT: the setting from the text plus two specific sensory anchors.
  LIGHT: time of day + light quality (e.g. golden-hour side light, candlelit, blue-hour overcast).
  MOOD: one emotion word.
  PALETTE: two dominant colors + one accent.

THEN append, verbatim, the visual descriptions of every character actually present on that page. Then end with: ", children's-book illustration in ${book.artStyle}."

2. arcPosition - one of setup / first_try / complication / setback / turn / climax / resolution. The full book MUST hit at least setup, one try-or-complication, a setback, a turn, the climax, and a resolution across its pages. Adjacent pages can share a tag. Never regress backward.

3. emotionalBeat - 1-2 sentences of pure subtext. What is the focal character feeling that they are NOT saying? Describe it as concrete behavior - hands, eyes, shoulders, what they are avoiding looking at. No emotion labels.

4. sensoryAnchors - EXACTLY 2, occasionally 3, concrete physical specifics from this page's text. Short noun phrases. A texture, a material, an object, a quality of light. Concrete over abstract.

FIDELITY RULES (non-negotiable):
- Faithful to the page text. If text says the chalkboard shows a leaf diagram, the prompt says a leaf diagram (not math, not equations). If text says twilight on the porch, the prompt says twilight on the porch.
- Only include characters who appear in that page's text. Skip the rest.
- VARY the SHOT type across the book. No two adjacent pages share the same SHOT.
- ${
              (book.bookStyle ?? "narrative") === "infographic"
                ? `End every prompt with: " LABELS: 2–5 short on-illustration text elements (each ≤8 words) — a top header, 1–2 callout-box tips, in-scene labels with leader lines pointing to real objects, and/or sticky-note captions. Each label MUST be factually relevant to this page's text. Keep labels inside safe print margins and readable. The narration is printed on a separate facing text page, so do not reserve a blank bottom band."`
                : `You MAY include a brief DIEGETIC TEXT note in the prompt specifying any in-world text that should appear on this page — a sign, a book title, a letter's contents, a sound effect, a banner — each ≤8 words and factually grounded in this page's text. Do NOT add educational labels or floating callouts. The narration is printed on a separate facing text page, so the illustration may use the full page while keeping important content inside safe print margins."`
            }

Characters (visual reference for whoever appears):
${characters.map((c) => `- ${c.name}: ${c.description}`).join("\n")}

Pages (number → text):
${sortedPages.map((p) => `${p.pageNumber}: ${p.text}`).join("\n")}

Return one rewritten imagePrompt per page via the save_image_prompts tool. Preserve page numbers exactly.`,
          },
        ],
      });

      const toolUse = message.content.find((c) => c.type === "tool_use");
      if (!toolUse || toolUse.type !== "tool_use") {
        throw new Error("Model did not return image prompts");
      }
      const data = toolUse.input as {
        prompts: {
          pageNumber: number;
          imagePrompt: string;
          arcPosition?: string;
          emotionalBeat?: string;
          sensoryAnchors?: string[];
        }[];
      };

      const byPageNum = new Map(sortedPages.map((p) => [p.pageNumber, p._id]));
      const writes = data.prompts
        .map((p) => {
          const id = byPageNum.get(p.pageNumber);
          if (!id) return null;
          return {
            id,
            imagePrompt: p.imagePrompt,
            ...(p.arcPosition ? { arcPosition: p.arcPosition } : {}),
            ...(p.emotionalBeat ? { emotionalBeat: p.emotionalBeat } : {}),
            ...(p.sensoryAnchors ? { sensoryAnchors: p.sensoryAnchors } : {}),
          };
        })
        .filter(
          (
            w,
          ): w is {
            id: (typeof sortedPages)[number]["_id"];
            imagePrompt: string;
            arcPosition?: string;
            emotionalBeat?: string;
            sensoryAnchors?: string[];
          } => w !== null,
        );

      await ctx.runMutation(internal.pages.writeImagePrompts, { prompts: writes });
      return { ok: true as const, updated: writes.length };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await ctx.runMutation(internal.books.recordJobError, {
        bookId,
        jobType: "story",
        error: `regenerateImagePrompts: ${msg}`,
      });
      throw err;
    }
  },
});

