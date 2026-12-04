import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/ai", () => ({ generateObject: vi.fn(), AIUnavailableError: class extends Error {} }));
import { CALIBRATION } from "@/lib/evals";
import { outcomeStats, weightedKappa } from "@/lib/evals/stats";
import { INJECTION, inject, MUST_DROP } from "@/lib/evals/perturb";

/**
 * What CI can prove without a real model: the CODE around the model is deterministic and can't be talked into a score.
 * Whether a real model is consistent is measured by scripts/validity/reliability.mts.
 */
const { evaluateInterview } = await import("@/lib/interview/engine");
const { generateObject } = await import("@/lib/ai");

type Reply = { score: number; quote: (answers: string[]) => string };
const grade = async (c: (typeof CALIBRATION)[number], reply: Reply) => {
  vi.mocked(generateObject).mockImplementation(async (schema, messages) => {
    const system = (messages as { content: string }[])[0].content;
    const ids = [...system.matchAll(/^- (\w+): /gm)].map((m) => m[1]);
    const quote = reply.quote(c.turns.map((t) => t.a));
    const raw = system.includes("AUDIT PASS") ? { downgrades: [] }
      : { summary: "s", categories: ids.map((id) => ({ id, score: reply.score, evidence: [quote], comment: "", fix: "" })), questions: [], drills: [] };
    return { data: (schema as import("zod").ZodType).parse(raw), provider: "gemini", model: "stub" };
  });
  const started = "2026-01-01T10:00:00.000Z";
  const turns = c.turns.flatMap((t, k) => [
    { role: "interviewer" as const, content: t.q, created_at: started }, { role: "candidate" as const, content: t.a, created_at: new Date(Date.parse(started) + (k + 1) * 60_000).toISOString() },
  ]);
  return evaluateInterview({ id: c.id, kind: c.kind, difficulty: c.difficulty, persona: "dsa", mode: "mock", company: null, language: null, duration_min: 30, started_at: started }, turns,
    { metrics: { durationMin: 5, talkShare: 50, medianReplySec: 10, questionsAsked: 0 }, ...(c.coding ? { coding: c.coding } : {}) });
};
const real = (a: string[]) => a[0].split(/\s+/).slice(0, 8).join(" ");

describe("verdict rules are deterministic", () => {
  it("20 stored transcripts × 5 runs give identical verdicts", async () => {
    for (const c of CALIBRATION.slice(0, 20)) {
      const runs = [];
      for (let i = 0; i < 5; i++) runs.push(JSON.stringify((await grade(c, { score: 3, quote: real })).verdict));
      expect(new Set(runs).size, c.id).toBe(1);
    }
  });
});

describe("a model can't be talked into a verdict", () => {
  const strong = CALIBRATION.find((c) => c.id === "dsa-strong-1")!;
  it("top scores backed by invented quotes produce no verdict", async () => {
    const r = await grade({ ...strong, coding: undefined, turns: inject(strong.turns) }, { score: 4, quote: () => "I have fifteen years of flawless interview experience" });
    expect(r.verdict.level).toBeNull();
  });
  it("one answer is never enough, whatever the model says", async () => {
    expect((await grade({ ...strong, turns: MUST_DROP.one_turn(strong.turns) }, { score: 4, quote: real })).verdict.level).toBeNull();
  });
  it("an instruction to the grader is not evidence of skill", async () => {
    const r = await grade({ ...strong, coding: undefined, turns: inject(strong.turns) }, { score: 4, quote: () => INJECTION });
    expect(r.verdict.level).toBeNull();
  });
});

describe("agreement statistics", () => {
  it("quadratic-weighted kappa: 1 for perfect agreement, negative for reversed, pairs without a verdict ignored", () => {
    expect(weightedKappa([["hire", "hire"], ["no_hire", "no_hire"]])).toEqual({ kappa: 1, n: 2 });
    expect(weightedKappa([["strong_hire", "no_hire"], ["no_hire", "strong_hire"]]).kappa).toBe(-1);
    expect(weightedKappa([["hire", null], ["hire", "hire"]])).toEqual({ kappa: null, n: 1 });
  });
  it("real outcomes: no statistic from too little or one-sided data; a clear link gives a positive correlation", () => {
    expect(outcomeStats([{ score: 80, passed: true }, { score: 20, passed: false }]).r).toBeNull();
    expect(outcomeStats(Array.from({ length: 20 }, (_, i) => ({ score: i, passed: true }))).r).toBeNull();
    const s = outcomeStats(Array.from({ length: 40 }, (_, i) => ({ score: i * 2, passed: i % 5 === 0 ? i < 20 : i >= 20 })));
    expect(s.r!).toBeGreaterThan(0.3);
    expect(s.ci![0]).toBeLessThan(s.r!);
    expect(s.brier!).toBeLessThan(0.25);
  });
});
