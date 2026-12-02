import { describe, expect, it } from "vitest";
import { applyAudit, buildScorecard, complexityCheck, isFluff, lintList, lintText, statedComplexities, validateDrills } from "@/lib/interview/quality";
import { computeVerdict } from "@/lib/interview/verdict";

describe("anti-fluff linter", () => {
  it("cuts empty praise and vague advice; keeps specific sentences", () => {
    expect(isFluff("Great job!")).toBe(true);
    expect(isFluff("Work on your communication.")).toBe(true);
    expect(isFluff("Practice more.")).toBe(true);
    expect(isFluff("Good answer on the hash map: you explained the O(1) lookup with the [2,7] example.")).toBe(false);
    expect(isFluff("Before coding, state the empty-input case and test it.")).toBe(false);
    expect(lintText("Great job overall. You missed the empty array test.")).toEqual({ text: "You missed the empty array test.", cut: 1 });
    expect(lintList(["Strong performance", "Explained the cache invalidation trade-off with a TTL"]).list).toHaveLength(1);
  });
});

describe("auditor", () => {
  const cats = [{ id: "a", name: "A", score: 4, source: "ai" as const }, { id: "b", name: "B", score: 3, source: "judge" as const }, { id: "c", name: "C", score: 2, source: "ai" as const }];
  it("can only lower an AI score by one level, with a reason; judge scores are untouchable", () => {
    const r = applyAudit(cats, [{ id: "a", to: 3, reason: "Quote shows naming, not the trade-off." }, { id: "b", to: 2, reason: "x" }, { id: "c", to: 4, reason: "up" }, { id: "a", to: 1, reason: "too far" }]);
    expect(r.categories.map((c) => c.score)).toEqual([3, 3, 2]);
    expect(r.applied).toEqual([{ id: "a", name: "A", from: 4, to: 3, reason: "Quote shows naming, not the trade-off." }]);
    expect(applyAudit(cats, [{ id: "a", to: 2, reason: "" }]).applied).toHaveLength(0);
    expect(applyAudit(cats, [{ id: "a", to: 2, reason: "two levels" }]).applied).toHaveLength(0);
  });
});

describe("scorecard", () => {
  const anchors = ["1 anchor", "2 anchor", "3 anchor", "4 anchor"];
  const cats = [
    { id: "approach", name: "Approach", score: 3, anchors, evidence: [{ text: "I would use a hash map", at: 3 }, { text: "then one pass", at: 4 }], comment: "", fix: "", source: "ai" as const, core: true },
    { id: "correctness", name: "Correctness", score: 2, anchors, evidence: [{ text: "3/10 tests", at: null }], comment: "", fix: "Handle the empty array before indexing.", source: "judge" as const, core: true },
    { id: "communication", name: "Communication", score: null, anchors, evidence: [], comment: "", fix: "", source: "ai" as const, core: false },
  ];
  it("signal, concern and next-level bar per area; confidence; level estimate; advance; not measured", () => {
    const v = computeVerdict({ categories: cats.map((c) => ({ id: c.id, name: c.name, score: c.score, weight: c.core ? 2 : 1, core: c.core })), answers: 5 });
    const s = buildScorecard(cats, v, { answers: 5, difficulty: "medium", notMeasured: ["System design"] });
    expect(s.rows[0]).toMatchObject({ signal: "I would use a hash map", concern: null, nextBar: "4 anchor", ratingLabel: "Meets the bar" });
    expect(s.rows[1]).toMatchObject({ signal: null, concern: "Handle the empty array before indexing.", nextBar: "3 anchor", measured: true });
    expect(s.rows[2]).toMatchObject({ rating: null, nextBar: "3 anchor" });
    expect(s.confidence).not.toBe("high");
    expect(s.notMeasured).toEqual(["System design", "Communication (no evidence this round)"]);
    expect(typeof s.advance).toBe("boolean");
  });
});

describe("complexity check", () => {
  it("extracts stated Big-O and compares with the reference and the timed worst case", () => {
    expect(statedComplexities(["It's O(n^2) brute force", "the hash map makes it O(n)", "and O(n log n) if sorted"])).toEqual(["O(n²)", "O(n)", "O(n log n)"]);
    expect(complexityCheck(["so O(n)"], "O(n)", "passed").verdict).toMatch(/matching the reference.*passed the timed/);
    expect(complexityCheck(["O(n)"], "O(n log n)", "too_slow").verdict).toMatch(/reference solution is O\(n log n\).*too slow/);
    expect(complexityCheck(["no idea"], "O(n)", "not_run").verdict).toMatch(/never stated/);
  });
});

describe("drill validation", () => {
  const bank = [{ title: "Two Sum", href: "/dsa/two-sum", kind: "dsa" }, { title: "Processes vs threads", href: "/fundamentals/learn/os-processes", kind: "lesson" }];
  it("keeps only drills that resolve to a real item (or an app page), filling from the bank", () => {
    const out = validateDrills([
      { title: "Two Sum again", how: "Solve two sum with a hash map", minutes: 20, kind: "dsa" },
      { title: "Invented problem XYZ", how: "Solve a made-up one", minutes: 20, kind: "dsa" },
      { title: "Mock again", how: "Another mock", minutes: 30, kind: "mock" },
    ], bank, [{ title: "Processes vs threads", how: "Read it", minutes: 15, kind: "lesson", href: "/fundamentals/learn/os-processes" }]);
    expect(out.map((d) => d.href)).toEqual(["/dsa/two-sum", "/interview/new", "/fundamentals/learn/os-processes"]);
  });
});

import { CALIBRATION, agreement } from "@/lib/evals";
describe("calibration set", () => {
  it("40 original cases with ≥3 answers each, spread across every level and round family", () => {
    expect(CALIBRATION).toHaveLength(40);
    expect(new Set(CALIBRATION.map((c) => c.id)).size).toBe(40);
    for (const c of CALIBRATION) expect(c.turns.length, c.id).toBeGreaterThanOrEqual(3);
    const by = (l: string) => CALIBRATION.filter((c) => c.intended === l).length;
    for (const l of ["strong_hire", "hire", "lean_hire", "lean_no", "no_hire"]) expect(by(l), l).toBeGreaterThanOrEqual(5);
    const kinds = (k: string[]) => CALIBRATION.filter((c) => k.includes(c.kind)).length;
    expect(kinds(["dsa"])).toBe(12); expect(kinds(["hld"])).toBe(8); expect(kinds(["behavioral"])).toBe(8); expect(kinds(["fundamentals"])).toBe(6); expect(kinds(["lld", "hr"])).toBe(6);
  });
  it("agreement metrics", () => {
    const m = agreement([{ intended: "hire", predicted: "hire" }, { intended: "hire", predicted: "strong_hire" }, { intended: "no_hire", predicted: "lean_hire" }, { intended: "lean_no", predicted: null }]);
    expect(m).toMatchObject({ n: 4, exact: 25, within1: 50, over: 50, noVerdict: 1, passes: false });
  });
});
