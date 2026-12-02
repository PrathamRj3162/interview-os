import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { LOOP_PRESETS, getLoopPreset } from "@/lib/loops/presets";
import { applyOutcome, decide, interviewOutcome, oaOutcome, planLoop, type LoopRound } from "@/lib/loops/engine";
import { COMPANY_STYLES } from "@/lib/interview/companies";
import { getPreset } from "@/lib/oa/presets";
import { KINDS, RUBRICS } from "@/lib/interview/config";
import { CORE, anchorsFor } from "@/lib/interview/rubric";
import { LP_THEMES, GOOGLEYNESS_THEMES, themesFor, coverage, companyValueThemes } from "@/lib/behavioral/themes";
import { retellFacts, retellKeyPoints } from "@/lib/behavioral/retell";
import { verifyKeyPointClaims } from "@/lib/learn/keypoints";
import type { Level } from "@/lib/interview/verdict";

const rep = (level: Level | null, cats: { name: string; score: number; quote?: string }[] = []) => ({
  verdict: { level } as never, overall: 60,
  categories: cats.map((c) => ({ id: c.name, name: c.name, desc: "", core: false, weight: 1, score: c.score, anchor: null, anchors: [] as never, evidence: c.quote ? [{ text: c.quote, at: 1 }] : [], comment: `${c.name} comment`, fix: `${c.name} fix`, source: "ai" as const })),
});

describe("company and loop presets", () => {
  it("40 companies, each with a loop preset, a verified month, valid rounds and https sources", () => {
    expect(COMPANY_STYLES).toHaveLength(40);
    expect(LOOP_PRESETS).toHaveLength(40);
    for (const p of LOOP_PRESETS) {
      expect(p.verified).toMatch(/^\d{4}-\d{2}$/);
      expect(p.rounds.length).toBeGreaterThanOrEqual(3);
      for (const r of p.rounds) {
        if (r.type === "oa") expect(getPreset(r.oaPreset), `${p.company} ${r.oaPreset}`).not.toBeNull();
        else { expect(KINDS[r.kind]).toBeDefined(); expect(r.minutes).toBeGreaterThanOrEqual(10); }
      }
      for (const s of p.sources) expect(s.url).toMatch(/^https:\/\//);
    }
  });
  it("Amazon-style loop is OA → 2 interviews → bar raiser", () => {
    const a = getLoopPreset("Amazon")!;
    expect(a.rounds.map((r) => (r.type === "oa" ? `oa:${r.oaPreset}` : r.kind))).toEqual(["oa:amazon-style", "dsa", "dsa", "bar_raiser"]);
  });
  it("new behavioural rounds have rubrics, core categories and anchors", () => {
    for (const k of ["bar_raiser", "hiring_manager", "values"] as const) {
      expect(RUBRICS[k].length).toBeGreaterThanOrEqual(4);
      for (const c of CORE[k]) expect(RUBRICS[k].map((r) => r.id)).toContain(c);
      for (const r of RUBRICS[k]) expect(anchorsFor(r.id, { kind: k })).toHaveLength(4);
    }
  });
});

describe("loop engine", () => {
  const rounds = planLoop(getLoopPreset("Amazon")!.rounds);
  it("round outcomes: interviews pass at Lean Hire+, no verdict fails; OA passes at 50%", () => {
    expect(interviewOutcome(rep("lean_hire")).passed).toBe(true);
    expect(interviewOutcome(rep("lean_no")).passed).toBe(false);
    expect(interviewOutcome(rep(null))).toMatchObject({ passed: false, label: "Not enough evidence" });
    expect(oaOutcome(50).passed).toBe(true);
    expect(oaOutcome(49)).toMatchObject({ passed: false, level: "lean_no" });
  });
  it("elimination stops the loop at a failed round; practice mode carries on", () => {
    const fail = oaOutcome(20);
    expect(applyOutcome(rounds, 0, fail, true)).toMatchObject({ status: "eliminated", next: 0 });
    const cont = applyOutcome(rounds, 0, fail, false);
    expect(cont.status).toBe("in_progress");
    expect(cont.rounds[1].status).toBe("active");
    expect(applyOutcome(rounds, 3, interviewOutcome(rep("hire")), true).status).toBe("completed");
  });
  const finish = (levels: (Level | null)[], oa = 70) => {
    let r: LoopRound[] = planLoop(getLoopPreset("Amazon")!.rounds).map((x, i) => ({ ...x, ref: `r${i}` }));
    r = applyOutcome(r, 0, oaOutcome(oa), false).rounds;
    levels.forEach((l, i) => { r = applyOutcome(r, i + 1, interviewOutcome(rep(l)), false).rounds; });
    return r;
  };
  it("decision: bar raiser veto, any No Hire, borderline and hire", () => {
    expect(decide(finish(["hire", "hire", "lean_no"]), "completed", {}).label).toBe("No Hire (bar raiser)");
    expect(decide(finish(["no_hire", "hire", "hire"]), "completed", {}).decision).toBe("no_hire");
    expect(decide(finish(["lean_hire", "lean_hire", "lean_hire"], 55), "completed", {}).decision).toBe("lean_hire");
    expect(decide(finish(["hire", "hire", "hire"], 85), "completed", {}).decision).toBe("hire");
    expect(decide(finish(["strong_hire", "strong_hire", "strong_hire"], 90), "completed", {}).decision).toBe("strong_hire");
    expect(decide(finish(["strong_hire", "strong_hire", "strong_hire"], 60), "completed", {}).decision).toBe("hire"); // an OA at Lean Hire keeps it below Strong
    expect(decide(finish([null, "hire", "hire"]), "completed", {}).decision).toBe("no_hire");
  });
  it("debrief evidence comes from round reports (quotes attached), and lists what wasn't measured", () => {
    const r = finish(["hire", "lean_hire", "hire"]);
    const d = decide(r, "completed", { r1: rep("hire", [{ name: "Approach", score: 4, quote: "I used a heap" }, { name: "Edge cases", score: 2, quote: "I forgot empty input" }]) });
    expect(d.strengths.find((s) => s.category === "Approach")).toMatchObject({ round: "Coding + Leadership Principles", quote: "I used a heap" });
    expect(d.concerns.find((s) => s.category === "Edge cases")?.text).toBe("Edge cases fix");
    expect(d.notMeasured).toEqual(["System design wasn't tested in this loop.", "CS fundamentals wasn't tested in this loop."]);
  });
  it("eliminated loops say where they stopped", () => {
    const r = applyOutcome(planLoop(getLoopPreset("Amazon")!.rounds), 0, oaOutcome(10), true).rounds;
    expect(decide(r, "eliminated", {})).toMatchObject({ decision: "not_advanced", label: "Not advanced — stopped after Online assessment (Amazon-style OA)" });
  });
});

describe("story themes and retell", () => {
  it("16 principles, 6 Googleyness themes, company values; unique ids", () => {
    expect(LP_THEMES).toHaveLength(16);
    expect(GOOGLEYNESS_THEMES).toHaveLength(6);
    const t = themesFor(["Amazon", "Swiggy", "Amazon"]);
    expect(new Set(t.map((x) => x.id)).size).toBe(t.length);
    expect(t.length).toBe(16 + 6 + companyValueThemes("Amazon").length + companyValueThemes("Swiggy").length);
  });
  it("coverage counts stories per theme and leaves gaps empty", () => {
    const c = coverage(LP_THEMES, [{ id: "s1", title: "Sale", mapping: { themes: [{ id: LP_THEMES[0].id, label: "x", quote: "q" }], dropped: 0, companies: [] } }, { id: "s2", title: "New", mapping: null }]);
    expect(c[0].stories.map((s) => s.title)).toEqual(["Sale"]);
    expect(c.filter((x) => !x.stories.length)).toHaveLength(15);
  });
  it("retell: STAR key points from the story; facts computed in code", () => {
    const s = { title: "t", situation: "Checkout was slow during the sale.", task: "I owned the payments service.", action: "I profiled it and added a cache.", result: "Latency fell 40% and errors dropped to 0.1%.", metrics: "40% faster, 2 weeks" };
    expect(retellKeyPoints(s).map((k) => k.id)).toEqual(["k1", "k2", "k3", "k4"]);
    const f = retellFacts(s, "We had a slow checkout. I profiled the service and I added a cache, and latency fell 40% in 2 weeks.", 50);
    expect(f).toMatchObject({ seconds: 50, overTime: false, iCount: 2, weCount: 1 });
    expect(f.numbersRecalled).toEqual(expect.arrayContaining(["40%", "2weeks"]));
    expect(f.numbersInStory.length).toBeGreaterThan(f.numbersRecalled.length);
    expect(retellFacts(s, "x", 130).overTime).toBe(true);
    // A theme/part counts only with a real quote.
    const v = verifyKeyPointClaims(retellKeyPoints(s), "I profiled the service and added a cache", [{ id: "k3", quote: "profiled the service and" }, { id: "k4", quote: "latency fell forty percent" }]);
    expect(v.covered.map((x) => x.id)).toEqual(["k3"]);
    expect(v.dropped).toBe(1);
  });
});
