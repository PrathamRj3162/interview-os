/**
 * Key-point grading shared by the design drill, lesson "explain it" checks and the CS fundamentals interview:
 * the AI may only credit a key point by quoting the answer; the quote must really be there (≥3 words), and the
 * score is computed here.
 */
export type KeyPoint = { id: string; point: string };
export type KeyPointResult = { covered: (KeyPoint & { quote: string })[]; missed: KeyPoint[]; dropped: number };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();

export function verifyKeyPointClaims(keyPoints: KeyPoint[], answer: string, claims: { id: string; quote: string }[]): KeyPointResult {
  const a = norm(answer);
  const covered = new Map<string, string>();
  let dropped = 0;
  for (const c of claims) {
    const kp = keyPoints.find((x) => x.id === c.id);
    const qt = norm(c.quote);
    if (kp && !covered.has(kp.id) && qt.split(" ").length >= 3 && a.includes(qt)) covered.set(kp.id, c.quote); else dropped++;
  }
  return {
    covered: keyPoints.filter((x) => covered.has(x.id)).map((x) => ({ ...x, quote: covered.get(x.id)! })),
    missed: keyPoints.filter((x) => !covered.has(x.id)),
    dropped,
  };
}

/** The grading instructions (the mock AI recognises "against listed KEY POINTS"). */
export const KEY_POINT_SYSTEM = [
  "You grade short spoken-style answers against listed KEY POINTS.",
  "For each question index, list ONLY the key points the answer actually covers, each with ONE short exact quote (3–25 words) copied from that answer. Never infer, never credit something the answer doesn't say, and omit points that aren't covered.",
  'Return JSON {"results": [{"index": number, "covered": [{"id": key point id, "quote": exact quote}]}]}.',
].join("\n");
