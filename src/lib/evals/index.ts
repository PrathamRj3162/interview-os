import { CALIBRATION_A } from "./calibration-a";
import { CALIBRATION_B } from "./calibration-b";
import { LEVELS, type Level } from "@/lib/interview/verdict";
export type { CalibrationCase } from "./types";

export const CALIBRATION = [...CALIBRATION_A, ...CALIBRATION_B];

/** Agreement metrics: exact, within one level, over-scoring (predicted above intended). Missing verdicts count as misses. */
export function agreement(rows: { intended: Level; predicted: Level | null }[]) {
  const n = rows.length;
  const rank = (l: Level) => LEVELS.indexOf(l);
  const exact = rows.filter((r) => r.predicted === r.intended).length;
  const within1 = rows.filter((r) => r.predicted && Math.abs(rank(r.predicted) - rank(r.intended)) <= 1).length;
  const over = rows.filter((r) => r.predicted && rank(r.predicted) > rank(r.intended)).length;
  const noVerdict = rows.filter((r) => !r.predicted).length;
  const pct = (x: number) => Math.round((100 * x) / Math.max(1, n));
  return { n, exact: pct(exact), within1: pct(within1), over: pct(over), noVerdict, passes: pct(exact) >= 70 && pct(within1) >= 95 && pct(over) <= 10 };
}
