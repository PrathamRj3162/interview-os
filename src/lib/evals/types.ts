import type { Level, CodingFacts } from "@/lib/interview/verdict";
import type { KindId, Difficulty } from "@/lib/interview/config";

/** One synthetic interview with the verdict a calibrated interviewer should reach. */
export type CalibrationCase = {
  id: string; kind: KindId; difficulty: Difficulty; intended: Level; note: string;
  coding?: CodingFacts;
  turns: { q: string; a: string }[];
};
