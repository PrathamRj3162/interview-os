import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { OA_PRESETS as BASE_PRESETS, MORE_OA_PRESETS, NQT_STYLE_PATTERN, getPreset, presetList } from "@/lib/oa/presets";
const OA_PRESETS = [...BASE_PRESETS, ...MORE_OA_PRESETS];
import { buildPlan, clientMcq, deadlineOf, gradeCoding, gradeMcq, mcqItems, overallPct, weakAreas } from "@/lib/oa/engine";
import { cleanMcq } from "@/lib/oa/server";
import { WORK_STYLE, LPS } from "@/lib/oa/workstyle";
import { OA_PROBLEMS } from "@/lib/dsa/extra/oa";

describe("OA presets", () => {
  it("are labelled as style practice, with a review month, sane timers and no negative marking", () => {
    expect(BASE_PRESETS.map((p) => p.slug).sort()).toEqual(["amazon-style", "coding-oa", "flipkart-style", "goldman-style", "nqt-style", "services-style", "swiggy-style", "uber-style"]);
    expect(MORE_OA_PRESETS).toHaveLength(20);
    expect(new Set(presetList().map((p) => p.slug)).size).toBe(28);
    for (const p of MORE_OA_PRESETS) { expect(p.slug).toMatch(/-style$/); expect(p.group).toMatch(/^(product|finance)$/); expect(p.blurb.length).toBeGreaterThan(40); }
    for (const p of OA_PRESETS) {
      expect(p.name).toMatch(/style|^Coding OA$/i);
      expect(p.lastReviewed).toMatch(/^\d{4}-\d{2}$/);
      expect(p.negativeMarking).toBe(false);
      for (const s of p.sections) { expect(s.minutes).toBeGreaterThan(0); expect(s.kind === "coding" ? s.problems.length : s.count).toBeGreaterThan(0); }
      expect(new Set(p.sections.map((s) => s.id)).size).toBe(p.sections.length);
    }
  });
  it("NQT-style: Foundation sections each timed separately, then Advanced aptitude and 3 coding problems in 90 minutes", () => {
    expect(NQT_STYLE_PATTERN.filter((s) => s.name.startsWith("Foundation"))).toHaveLength(3);
    const code = NQT_STYLE_PATTERN.at(-1)!;
    expect(code.kind === "coding" && code.problems.length).toBe(3);
    expect(code.minutes).toBe(90);
  });
  it("the e2e fixture preset is hidden outside the test server", () => {
    expect(getPreset("e2e-mini")).toBeNull();
  });
});

describe("OA engine", () => {
  const now = new Date("2026-12-02T10:00:00Z");
  it("builds a plan per preset: first section started, distinct OA problems of the right difficulty, secrets for MCQ sections", () => {
    for (const p of OA_PRESETS) {
      const { sections, secret } = buildPlan(p, 1234, now);
      expect(sections[0].startedAt).toBe(now.toISOString());
      expect(sections.slice(1).every((s) => !s.startedAt)).toBe(true);
      const slugs = sections.flatMap((s) => s.problems ?? []);
      expect(new Set(slugs).size).toBe(slugs.length);
      p.sections.forEach((def, i) => {
        if (def.kind === "coding") def.problems.forEach((d, k) => expect(OA_PROBLEMS.find((x) => x.slug === sections[i].problems![k])?.difficulty).toBe(d));
        else expect(mcqItems(p, def.id, secret)).toHaveLength(def.count);
      });
    }
  });
  it("is reproducible from the seed and varies across seeds", () => {
    const p = getPreset("nqt-style")!;
    expect(buildPlan(p, 7, now)).toEqual(buildPlan(p, 7, now));
    const a = buildPlan(p, 7, now), b = buildPlan(p, 8, now);
    expect(mcqItems(p, "f-num", a.secret).map((q) => q.q)).not.toEqual(mcqItems(p, "f-num", b.secret).map((q) => q.q));
  });
  it("the client copy of a section carries no answers or solutions", () => {
    for (const p of OA_PRESETS) {
      const { secret } = buildPlan(p, 99, now);
      for (const s of p.sections.filter((x) => x.kind !== "coding")) {
        const items = mcqItems(p, s.id, secret);
        for (const it of items) { expect(it.options).toHaveLength(4); expect(new Set(it.options).size).toBe(4); expect(it.answer).toBeGreaterThanOrEqual(0); }
        const client = JSON.stringify(clientMcq(items));
        expect(client).not.toMatch(/"answer"|"solution"/);
      }
    }
  });
  it("grades MCQ sections: correct, attempted, per-topic, time used capped at the section length", () => {
    const p = getPreset("goldman-style")!;
    const { sections, secret } = buildPlan(p, 5, now);
    const items = mcqItems(p, "apt", secret);
    const picked = { "0": items[0].answer, "1": (items[1].answer + 1) % 4 };
    const r = gradeMcq(sections[0], items, picked, now.getTime() + 10 * 60_000, false);
    expect(r).toMatchObject({ kind: "mcq", total: 15, attempted: 2, correct: 1, secondsUsed: 600, auto: false });
    expect(Object.values(r.byTopic).reduce((a, [, n]) => a + n, 0)).toBe(15);
    expect(gradeMcq(sections[0], items, {}, now.getTime() + 99 * 60_000, true).secondsUsed).toBe(25 * 60);
  });
  it("grades coding by the hidden-test share of the best submission; unsubmitted problems score 0", () => {
    const p = getPreset("uber-style")!;
    const { sections } = buildPlan(p, 5, now);
    const [a, b] = sections[0].problems!;
    const r = gradeCoding(sections[0], { [a]: { best: { passed: 10, total: 10, status: "accepted" } }, [b]: { best: { passed: 5, total: 10, status: "wrong_answer" } } }, now.getTime(), false);
    expect(r.score).toBe(1.5);
    expect(r.problems.filter((x) => !x.submitted)).toHaveLength(2);
    expect(overallPct(sections, { code: r })).toBe(38);
  });
  it("deadline = start + minutes; MCQ answers are sanitised", () => {
    const { sections } = buildPlan(getPreset("amazon-style")!, 1, now);
    expect(deadlineOf(sections[0])).toBe(now.getTime() + 70 * 60_000);
    expect(deadlineOf(sections[1])).toBeNull();
    expect(cleanMcq({ "0": 1, "1": 7, "x": 2, "40": 1, "2": 1.5 } as Record<string, number>, 12)).toEqual({ "0": 1 });
  });
  it("weak areas: up to 3, weakest first, aptitude topics with readable labels and links to practice", () => {
    const p = getPreset("goldman-style")!;
    const { sections } = buildPlan(p, 3, now);
    const w = weakAreas(sections, {
      apt: { kind: "mcq", total: 6, attempted: 6, correct: 2, secondsUsed: 100, minutes: 25, auto: false, byTopic: { "percentages": [0, 2], "ratio": [1, 2], "trains": [2, 2] } },
      code: { kind: "coding", total: 2, score: 1, secondsUsed: 100, minutes: 60, auto: false, problems: [{ slug: "oa-coin-ways", title: "Ways to Pay", difficulty: "medium", topics: ["Dynamic programming"], passed: 3, total: 10, status: "wrong_answer", submitted: true }] },
    });
    expect(w.map((x) => x.label)).toEqual(["Percentages", "Ways to Pay (Dynamic programming)", "Ratio and proportion"]);
    expect(w[0].link).toBe("/oa/aptitude?topic=percentages");
  });
});

describe("work-style bank", () => {
  it("60 original scenarios covering all 16 Leadership Principles, 4 distinct options each", () => {
    expect(WORK_STYLE).toHaveLength(60);
    expect(new Set(WORK_STYLE.map((w) => w.id)).size).toBe(60);
    expect(new Set(WORK_STYLE.map((w) => w.lp))).toEqual(new Set(LPS));
    for (const w of WORK_STYLE) { expect(new Set(w.options).size).toBe(4); expect(w.best).toBeGreaterThanOrEqual(0); expect(w.why.length).toBeGreaterThan(20); }
  });
});
