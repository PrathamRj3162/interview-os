/**
 * Report quality layer (pure, testable): the anti-fluff linter, auditor downgrades (never upgrades), the scorecard,
 * the complexity check and drill validation. Everything here is deterministic; the AI only supplies candidate
 * category scores with quotes, which earlier steps have already verified.
 */
import { LEVELS, LEVEL_LABEL, type Level, type Verdict } from "./verdict";

// ── Anti-fluff linter ──
const FLUFF = [
  /\b(great|good|nice|excellent|amazing|awesome|solid|strong|impressive) (job|work|effort|answer|answers|performance)\b/i,
  /\bkeep (it )?up\b/i, /\bwell done\b/i,
  /\b(work|focus|improve) on (your )?(communication|skills|fundamentals|knowledge|problem[- ]solving|confidence)\b\.?$/i,
  /\b(practice|study|revise) (more|harder)\b/i, /\bbe more (confident|clear|specific|structured)\b\.?$/i,
  /\boverall,? (you|the candidate) (did|performed) (well|ok|okay|fine)\b/i,
];
/** A sentence is specific when it names something concrete: a quote, code, a number, a named concept or a test. */
const SPECIFIC = /["“”'`]|\d|O\(|\b(test|edge case|null|empty|index|loop|query|cache|shard|replica|queue|lock|hash|tree|graph|heap|stack|api|endpoint|schema|latency|complexity|example|story|metric|star|situation|result)\b/i;

export function isFluff(sentence: string): boolean {
  const s = sentence.trim();
  if (!s) return true;
  return FLUFF.some((re) => re.test(s)) && !SPECIFIC.test(s.replace(FLUFF.find((re) => re.test(s))!, ""));
}

/** Removes fluff sentences; returns the cleaned text (may be empty) and how many sentences were cut. */
export function lintText(text: string): { text: string; cut: number } {
  const parts = text.split(/(?<=[.!?])\s+/);
  const keep = parts.filter((p) => !isFluff(p));
  return { text: keep.join(" ").trim(), cut: parts.length - keep.length };
}
export const lintList = (xs: string[]) => { const out = xs.filter((x) => !isFluff(x)); return { list: out, cut: xs.length - out.length }; };

// ── Auditor: may only lower a score, by at most one level, with a stated reason ──
export type AuditClaim = { id: string; to: number; reason: string };
export type Scored = { id: string; name: string; score: number | null; source: "ai" | "judge" };
export function applyAudit<T extends Scored>(cats: T[], claims: AuditClaim[]): { categories: T[]; applied: { id: string; name: string; from: number; to: number; reason: string }[] } {
  const applied: { id: string; name: string; from: number; to: number; reason: string }[] = [];
  const categories = cats.map((c) => {
    const claim = claims.find((x) => x.id === c.id);
    // Judge-measured categories (tests, diffs, mutants) are facts: the auditor can't touch them.
    if (!claim || c.source !== "ai" || c.score == null || !Number.isInteger(claim.to) || claim.to >= c.score || claim.to < Math.max(1, c.score - 1) || !claim.reason.trim()) return c;
    applied.push({ id: c.id, name: c.name, from: c.score, to: claim.to, reason: claim.reason.slice(0, 300) });
    return { ...c, score: claim.to };
  });
  return { categories, applied };
}

// ── Scorecard ──
export type ScorecardCategory = { id: string; name: string; score: number | null; anchors: string[]; evidence: { text: string; at: number | null }[]; comment: string; fix: string; source: "ai" | "judge"; core: boolean };
export type ScorecardRow = { id: string; name: string; rating: number | null; ratingLabel: string; signal: string | null; concern: string | null; nextBar: string | null; core: boolean; measured: boolean };
export type Scorecard = {
  rows: ScorecardRow[]; verdict: string; level: Level | null; confidence: "high" | "medium" | "low"; confidenceWhy: string;
  levelEstimate: string; advance: boolean | null; advanceWhy: string; notMeasured: string[];
};
const RATING = ["", "Below the bar", "Approaching the bar", "Meets the bar", "Above the bar"];

export function buildScorecard(cats: ScorecardCategory[], verdict: Verdict, opts: { answers: number; difficulty: string; notMeasured?: string[] }): Scorecard {
  const rows = cats.map((c): ScorecardRow => {
    const q = c.evidence[0]?.text ?? null;
    const low = c.score != null && c.score <= 2;
    return {
      id: c.id, name: c.name, rating: c.score, ratingLabel: c.score ? RATING[c.score] : "Not enough evidence",
      signal: c.score != null && c.score >= 3 && q ? q : null,
      concern: c.score == null ? `No verifiable evidence for ${c.name.toLowerCase()} in this round.` : low ? (c.fix || c.comment || (q ? `“${q}”` : null)) : null,
      nextBar: c.score == null ? c.anchors[2] ?? null : c.score < 4 ? c.anchors[c.score] ?? null : null,
      core: c.core, measured: c.source === "judge",
    };
  });
  const scored = rows.filter((r) => r.rating != null);
  const evidence = cats.reduce((a, c) => a + c.evidence.length, 0);
  const coreScored = rows.filter((r) => r.core && r.rating != null).length === rows.filter((r) => r.core).length;
  const confidence: Scorecard["confidence"] = verdict.level == null ? "low"
    : opts.answers >= 6 && scored.length === rows.length && evidence >= rows.length * 2 && coreScored ? "high"
    : opts.answers >= 4 && scored.length * 4 >= rows.length * 3 && coreScored ? "medium" : "low";
  const confidenceWhy = `${opts.answers} answers, ${scored.length}/${rows.length} areas scored with evidence, ${evidence} verified quotes or measurements.`;
  const rank = verdict.level ? LEVELS.indexOf(verdict.level) : -1;
  const hard = ["hard", "expert"].includes(opts.difficulty);
  const levelEstimate = verdict.level == null ? "Not enough evidence" : rank >= 3 ? (hard ? "SDE-2 bar" : "Strong SDE-1 (try a harder round to test SDE-2)") : rank === 2 ? "SDE-1 bar, borderline" : "Below the SDE-1 bar in this round";
  const advance = verdict.level == null ? null : rank >= LEVELS.indexOf("lean_hire");
  const advanceWhy = advance == null ? "Not enough evidence to decide." : advance ? `${LEVEL_LABEL[verdict.level!]} clears the usual bar to move to the next round.` : `${LEVEL_LABEL[verdict.level!]} is below the usual bar to move on.`;
  const notMeasured = [...new Set([...(opts.notMeasured ?? []), ...rows.filter((r) => r.rating == null).map((r) => `${r.name} (no evidence this round)`)])];
  return { rows, verdict: verdict.label, level: verdict.level, confidence, confidenceWhy, levelEstimate, advance, advanceWhy, notMeasured };
}

/** What each kind of round can't tell you (shown on every report). */
export const NOT_MEASURED_BY_KIND: Record<string, string[]> = {
  dsa: ["System design", "Behavioural stories", "Collaboration on a real codebase"],
  dsa_pair: ["System design", "Behavioural stories"],
  debugging: ["Designing a solution from scratch", "System design"],
  test_writing: ["Writing the implementation yourself", "System design"],
  dsa_ai: ["Coding without an assistant", "System design"],
  hld: ["Writing working code", "Low-level class design"],
  lld: ["Large-scale distributed design", "Algorithmic problem solving under time pressure"],
  machine_coding: ["Algorithmic depth on hard problems", "Large-scale system design"],
  behavioral: ["Technical depth", "Coding"], bar_raiser: ["Technical depth", "Coding"], values: ["Technical depth", "Coding"],
  hiring_manager: ["Coding under time pressure"], hr: ["Technical skills"], ai_literacy: ["Technical depth", "Coding"],
  fundamentals: ["Coding", "System design"], project: ["Coding under time pressure", "Unfamiliar problems"], resume_screen: ["Coding under time pressure"],
  full: ["Depth in any single area (the loop is compressed)"], company: ["Depth in any single area"],
};

// ── Complexity check: what you said vs the reference vs the timed worst-case test ──
const BIG_O = /\bO\(\s*([^()]{1,24}(?:\([^()]*\))?[^()]{0,8})\)/gi;
const normO = (s: string) => s.toLowerCase().replace(/\s+/g, "").replace(/\*/g, "").replace(/×/g, "").replace(/\^2/g, "²").replace(/logn/g, "log n").replace(/nlog n/g, "n log n").replace(/n\*?logn/g, "n log n");
export function statedComplexities(answers: string[]): string[] {
  return [...new Set(answers.flatMap((a) => [...a.matchAll(BIG_O)].map((m) => `O(${normO(m[1])})`)))].slice(0, 6);
}
export type ComplexityCheck = { stated: string[]; reference: string; worstCase: "passed" | "too_slow" | "not_run"; verdict: string };
export function complexityCheck(answers: string[], referenceTime: string, worstCase: ComplexityCheck["worstCase"]): ComplexityCheck {
  const stated = statedComplexities(answers);
  const ref = `O(${normO(referenceTime.replace(/^O\(|\)$/g, ""))})`;
  const said = stated.at(-1);
  const verdict = !said ? `You never stated a time complexity. The reference solution is ${referenceTime}.`
    : said === ref ? `You said ${said}, matching the reference (${referenceTime}).`
    : `You said ${said}; the reference solution is ${referenceTime}.`;
  const tail = worstCase === "too_slow" ? " Your code was too slow on the timed worst-case input, so its real complexity is worse than needed." : worstCase === "passed" ? " Your code passed the timed worst-case input." : "";
  return { stated, reference: referenceTime, worstCase, verdict: verdict + tail };
}

// ── Drill validation: every recommended item must exist ──
export type DrillIn = { title: string; how: string; minutes: number; kind: string };
export type BankItem = { title: string; href: string; kind: string };
const STOP = new Set(["the", "and", "for", "with", "your", "you", "this", "that", "from", "into", "again", "more", "practice", "solve", "read", "drill"]);
const words = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length >= 3 && !STOP.has(w)));
export function validateDrills(drills: DrillIn[], bank: BankItem[], fallback: (DrillIn & { href: string })[]): (DrillIn & { href: string })[] {
  const out: (DrillIn & { href: string })[] = [];
  const PAGES: Record<string, string> = { mock: "/interview/new", revision: "/revision", resume: "/resume", project: "/projects" };
  for (const d of drills) {
    if (PAGES[d.kind]) { out.push({ ...d, href: PAGES[d.kind] }); continue; }
    const w = words(`${d.title} ${d.how}`);
    let best: BankItem | null = null, bestScore = 0;
    for (const b of bank) {
      if (d.kind && b.kind !== d.kind && !(d.kind === "quiz" && b.kind === "lesson")) continue;
      const bw = words(b.title);
      const hit = [...bw].filter((x) => w.has(x)).length / Math.max(1, bw.size);
      if (hit > bestScore) { bestScore = hit; best = b; }
    }
    if (best && bestScore >= 0.5) out.push({ ...d, title: `${d.title} — ${best.title}`, href: best.href });
  }
  for (const f of fallback) { if (out.length >= 3) break; if (!out.some((x) => x.href === f.href)) out.push(f); }
  return out.slice(0, 3);
}

// ── Honest trends: a change is only shown against at least 3 comparable earlier rounds ──
export const TREND_MIN = 3;
export function honestTrend(current: number | null, previous: (number | null)[]): { delta: number; n: number } | { delta: null; reason: string } {
  const prev = previous.filter((x): x is number => x != null).slice(0, TREND_MIN);
  if (current == null) return { delta: null, reason: "This round has no score." };
  if (prev.length < TREND_MIN) return { delta: null, reason: `A trend needs ${TREND_MIN} earlier rounds of the same type and difficulty — you have ${prev.length}.` };
  return { delta: Math.round(current - prev.reduce((a, b) => a + b, 0) / prev.length), n: prev.length };
}
