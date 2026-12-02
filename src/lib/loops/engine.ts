import { LEVELS, LEVEL_LABEL, type Level } from "@/lib/interview/verdict";
import type { InterviewReport } from "@/lib/interview/engine";
import type { LoopRoundSpec } from "./presets";

/**
 * Loop simulator logic (pure): round outcomes, elimination and the debrief decision. Everything is computed in
 * code from each round's own result — interview verdicts (themselves deterministic from verified evidence) and
 * OA scores. No AI decides whether you advance.
 */
export type RoundOutcome = { passed: boolean; level: Level | null; label: string; score: number | null; note: string };
export type LoopRound = LoopRoundSpec & { ref?: string; status: "pending" | "active" | "done"; outcome?: RoundOutcome };
export type DebriefPoint = { round: string; category: string; text: string; quote?: string };
export type Debrief = {
  decision: "strong_hire" | "hire" | "lean_hire" | "no_hire" | "not_advanced";
  label: string; reasons: string[]; strengths: DebriefPoint[]; concerns: DebriefPoint[]; notMeasured: string[];
};

/** Passing bar per round: interviews need Lean Hire or better; an OA needs 50% overall. */
export const OA_PASS = 50;
const PASSING: Level[] = ["lean_hire", "hire", "strong_hire"];

export function interviewOutcome(report: Pick<InterviewReport, "verdict" | "overall"> | null): RoundOutcome {
  const level = report?.verdict?.level ?? null;
  if (!level) return { passed: false, level: null, label: "Not enough evidence", score: null, note: "The round didn't produce enough evidence for a verdict, so it doesn't count as a pass. Answer every question fully." };
  return { passed: PASSING.includes(level), level, label: LEVEL_LABEL[level], score: report?.overall ?? null, note: PASSING.includes(level) ? "Cleared this round's bar (Lean Hire or better)." : `${LEVEL_LABEL[level]} is below this round's bar (Lean Hire).` };
}

export function oaOutcome(overall: number): RoundOutcome {
  const level: Level = overall >= 80 ? "hire" : overall >= OA_PASS ? "lean_hire" : overall >= 25 ? "lean_no" : "no_hire";
  return { passed: overall >= OA_PASS, level, label: `${overall}%`, score: overall, note: overall >= OA_PASS ? `Scored ${overall}%, at or above the ${OA_PASS}% bar used here.` : `Scored ${overall}%, below the ${OA_PASS}% bar used here.` };
}

export function planLoop(rounds: LoopRoundSpec[]): LoopRound[] {
  return rounds.map((r, i) => ({ ...r, status: i === 0 ? "active" : "pending" }));
}

/** Applies a finished round: returns the next state. With elimination, a failed round ends the loop. */
export function applyOutcome(rounds: LoopRound[], idx: number, outcome: RoundOutcome, elimination: boolean): { rounds: LoopRound[]; status: "in_progress" | "eliminated" | "completed"; next: number } {
  const next = rounds.map((r, i) => (i === idx ? { ...r, status: "done" as const, outcome } : r));
  if (!outcome.passed && elimination) return { rounds: next, status: "eliminated", next: idx };
  if (idx === rounds.length - 1) return { rounds: next, status: "completed", next: idx };
  next[idx + 1] = { ...next[idx + 1], status: "active" };
  return { rounds: next, status: "in_progress", next: idx + 1 };
}

const rank = (l: Level) => LEVELS.indexOf(l);
const NOT_MEASURED: [string, (r: LoopRound) => boolean][] = [
  ["Coding under time pressure", (r) => r.type === "oa" || (r.type === "interview" && ["dsa", "machine_coding"].includes(r.kind))],
  ["System design", (r) => r.type === "interview" && ["hld", "lld"].includes(r.kind)],
  ["Behavioural stories and values", (r) => r.type === "interview" && ["behavioral", "bar_raiser", "values", "hiring_manager", "hr"].includes(r.kind)],
  ["CS fundamentals", (r) => r.type === "interview" && r.kind === "fundamentals"],
];

/**
 * The single loop decision, from every round's evidence:
 * - eliminated → not advanced (at the failed round);
 * - any round at No Hire, or a bar-raiser round below Lean Hire → No Hire (the bar raiser can veto);
 * - otherwise from the mean level: ≥ 3.5 with every round at Hire+ → Strong Hire; ≥ 2.75 → Hire; else Lean Hire.
 */
export function decide(rounds: LoopRound[], status: "eliminated" | "completed", reports: Record<string, Pick<InterviewReport, "categories"> | null>): Debrief {
  const done = rounds.filter((r) => r.status === "done" && r.outcome);
  const reasons: string[] = done.map((r) => `${r.label}: ${r.outcome!.label} — ${r.outcome!.note}`);
  const strengths: DebriefPoint[] = [], concerns: DebriefPoint[] = [];
  for (const r of done) {
    const rep = r.ref ? reports[r.ref] : null;
    for (const c of rep?.categories ?? []) {
      if (c.score == null) continue;
      if (c.score >= 3 && c.evidence[0]) strengths.push({ round: r.label, category: c.name, text: c.comment || c.name, quote: c.evidence[0].text });
      else if (c.score <= 2) concerns.push({ round: r.label, category: c.name, text: c.fix || c.comment || `${c.name} scored ${c.score}/4`, quote: c.evidence[0]?.text });
    }
    if (r.type === "oa" && r.outcome) (r.outcome.passed ? strengths : concerns).push({ round: r.label, category: "Assessment score", text: r.outcome.note });
  }
  const notMeasured = NOT_MEASURED.filter(([, m]) => !done.some(m)).map(([n]) => `${n} wasn't tested in this loop.`);
  const base = { reasons, strengths: strengths.slice(0, 8), concerns: concerns.slice(0, 8), notMeasured };

  if (status === "eliminated") {
    const at = done.find((r) => !r.outcome!.passed);
    return { ...base, decision: "not_advanced", label: `Not advanced — stopped after ${at?.label ?? "a round"}`, reasons: [...reasons, "With elimination on, a round below its bar ends the loop, as in most real loops."] };
  }
  const levels = done.map((r) => r.outcome!.level).filter((l): l is Level => Boolean(l));
  const failedEvidence = done.filter((r) => !r.outcome!.level);
  if (failedEvidence.length) return { ...base, decision: "no_hire", label: "No Hire", reasons: [...reasons, `${failedEvidence.length} round(s) had too little evidence to count.`] };
  if (levels.some((l) => l === "no_hire")) return { ...base, decision: "no_hire", label: "No Hire", reasons: [...reasons, "At least one round was No Hire."] };
  const br = done.find((r) => r.type === "interview" && r.kind === "bar_raiser");
  if (br && rank(br.outcome!.level!) < rank("lean_hire")) return { ...base, decision: "no_hire", label: "No Hire (bar raiser)", reasons: [...reasons, "The bar raiser was below Lean Hire; the bar raiser can block an offer on their own."] };
  if (levels.some((l) => rank(l) < rank("lean_hire"))) return { ...base, decision: "no_hire", label: "No Hire", reasons: [...reasons, "At least one round was below Lean Hire."] };
  const mean = levels.reduce((a, l) => a + rank(l), 0) / levels.length;
  const meanTxt = `Mean round level ${mean.toFixed(2)} on a 0 (No Hire) – 4 (Strong Hire) scale.`;
  if (mean >= 3.5 && levels.every((l) => rank(l) >= rank("hire"))) return { ...base, decision: "strong_hire", label: "Strong Hire", reasons: [...reasons, meanTxt] };
  if (mean >= 2.75) return { ...base, decision: "hire", label: "Hire", reasons: [...reasons, meanTxt] };
  return { ...base, decision: "lean_hire", label: "Lean Hire — borderline", reasons: [...reasons, meanTxt, "Every round cleared its bar, but not by much; a real committee might ask for another round."] };
}
