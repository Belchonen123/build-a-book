export type PageType = "narrative" | "infographic";

export type LabelSpec = {
  id: string;
  text: string;
  anchorDescription: string;
  positionOverride?: { x: number; y: number };
  detectedPosition?: { x: number; y: number };
  confidence?: number;
};

export const INFOGRAPHIC_LABEL_MIN_LEN = 10;

export const VAGUE_ANCHOR_BLOCKLIST = [
  "special part",
  "cool thing",
  "happy",
  "magical",
  "amazing",
  "interesting part",
  "the part where",
  "the bit that",
  "neat thing",
];

export function isValidAnchorDescription(text: string): {
  valid: boolean;
  reason?: string;
} {
  const cleaned = text.trim();
  if (cleaned.length < INFOGRAPHIC_LABEL_MIN_LEN) {
    return { valid: false, reason: "too short" };
  }

  const lower = cleaned.toLowerCase();
  const vague = VAGUE_ANCHOR_BLOCKLIST.find((phrase) =>
    lower.includes(phrase.toLowerCase()),
  );
  if (vague) return { valid: false, reason: `vague: ${vague}` };

  return { valid: true };
}
