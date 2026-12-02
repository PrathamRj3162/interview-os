import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { MUTATION_PROBLEMS, applyMutants, pickBugs } from "@/lib/dsa/mutations";
import { plainTests, runOwn } from "@/lib/dsa/mutation-run";

describe("mutation-ready problems (debugging + write-the-tests rounds)", () => {
  it("cover at least 15 problems with 3+ mutants each", () => {
    expect(MUTATION_PROBLEMS.length).toBeGreaterThanOrEqual(15);
    for (const p of MUTATION_PROBLEMS) expect(p.mutants.length, p.slug).toBeGreaterThanOrEqual(3);
  });
  for (const p of MUTATION_PROBLEMS) {
    it(`${p.slug}: clean source passes every hidden test; every mutant applies once and fails at least one test`, () => {
      const t = plainTests(p.slug)!;
      expect(t, p.slug).not.toBeNull();
      expect(runOwn(t.problem, p.source, t.tests).every(Boolean), `${p.slug} clean`).toBe(true);
      for (const mu of p.mutants) {
        const src = applyMutants(p.source, [mu]);
        const res = runOwn(t.problem, src, t.tests);
        expect(res.some((x) => !x), `${p.slug}/${mu.id} survives every test`).toBe(true);
      }
    });
  }
  it("a debugging round plants 2–3 compatible bugs, deterministically", () => {
    for (const p of MUTATION_PROBLEMS) {
      const a = pickBugs(p, 42), b = pickBugs(p, 42);
      expect(a).toEqual(b);
      expect(a.length).toBeGreaterThanOrEqual(2);
      expect(() => applyMutants(p.source, a)).not.toThrow();
    }
  });
});

import { scoreTests, parseTests } from "@/lib/dsa/test-writing";
import { getProblem } from "@/lib/dsa/bank";

describe("write-the-tests scoring", () => {
  const p = getProblem("oa-busiest-window")!;
  it("parses [args] => expected lines; rejects bad JSON, wrong arity, wrong types and oversize input", () => {
    const { tests, errors } = parseTests(p, ["# comment", "[[4,0,9,1,1,8], 2] => 10", "[[1,2], 1] => ", "[[1,2]] => 2", '[["a"], 1] => 1', `[[${Array(300).fill(1).join(",")}], 1] => 1`, "[[1], 99999] => 1"].join("\n"));
    expect(tests).toHaveLength(1);
    expect(errors.map((e) => e.line)).toEqual([3, 4, 5, 6, 7]);
  });
  it("a wrong expected output is invalid; valid tests catch mutants, happy-path only catches few", () => {
    const happy = scoreTests(p, "[[4,0,9,1,1,8], 2] => 10");
    expect(happy.valid).toBe(1);
    const wrong = scoreTests(p, "[[4,0,9,1,1,8], 2] => 11");
    expect(wrong.valid).toBe(0);
    expect(wrong.lines[0].message).toMatch(/correct solution returns 10/);
    const strong = scoreTests(p, ["[[4,0,9,1,1,8], 2] => 10", "[[5], 1] => 5", "[[1,2,3], 3] => 6", "[[1,1,9], 1] => 9", "[[9,1,1], 2] => 10", "[[-5,-1,-3], 1] => -1"].join("\n"));
    expect(strong.caught).toBe(strong.total);
    expect(strong.caught).toBeGreaterThan(happy.caught);
  });
});

describe("debugging round: which tests each planted bug breaks", () => {
  it("is non-empty for every bug, so 'fixed' is always checkable", () => {
    for (const mp of MUTATION_PROBLEMS) {
      const t = plainTests(mp.slug)!;
      for (const b of pickBugs(mp, 7)) {
        const breaks = runOwn(t.problem, applyMutants(mp.source, [b]), t.tests).filter((ok) => !ok).length;
        expect(breaks, `${mp.slug}/${b.id}`).toBeGreaterThan(0);
      }
    }
  });
});

import { PROBLEMS, PROBLEM_BY_SLUG } from "@/lib/dsa/bank";
import { twelveWeekPath, patternOf, prereqChain, PREREQS } from "@/lib/dsa/path";

describe("bank growth, follow-ups and the 12-week path", () => {
  it("about 350 problems; every follow-up points at a real parent of its own topic family", () => {
    expect(PROBLEMS.length).toBeGreaterThanOrEqual(340);
    const variants = PROBLEMS.filter((p) => p.variantOf);
    expect(variants.length).toBeGreaterThanOrEqual(100);
    for (const v of variants) { expect(PROBLEM_BY_SLUG[v.variantOf!], v.slug).toBeDefined(); expect(v.variantOf).not.toBe(v.slug); }
    expect(PROBLEMS.filter((p) => p.difficulty === "hard").length).toBeGreaterThanOrEqual(70);
  });
  it("every problem has a pattern; prerequisites are acyclic", () => {
    for (const p of PROBLEMS) expect(Object.keys(PREREQS)).toContain(patternOf(p));
    for (const k of Object.keys(PREREQS)) expect(prereqChain(k)).not.toContain(k);
  });
  it("12 weeks, ~10 problems each, no problem twice, prerequisites taught earlier", () => {
    const weeks = twelveWeekPath();
    expect(weeks).toHaveLength(12);
    const all = weeks.flatMap((w) => w.problems.map((p) => p.slug));
    expect(new Set(all).size).toBe(all.length);
    for (const w of weeks) expect(w.problems.length).toBeGreaterThanOrEqual(8);
    const firstWeek = (pattern: string) => weeks.findIndex((w) => w.patterns.includes(pattern));
    for (const w of weeks) for (const pt of w.patterns) for (const pre of PREREQS[pt]) expect(firstWeek(pre), `${pt} needs ${pre}`).toBeLessThanOrEqual(firstWeek(pt));
  });
});

describe("starter-code identifiers", () => {
  it("no function or parameter name is a Java/C++/Python keyword (the Java compile check covers one problem per signature shape)", () => {
    const kw = new Set("abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null var record yield and or not in is def lambda pass from with as global nonlocal del elif except raise auto delete friend inline mutable namespace operator register signed sizeof struct template typedef typename union unsigned using virtual".split(" "));
    const bad = PROBLEMS.flatMap((p) => [p.fn, ...p.params.map((x) => x.name)].filter((n) => kw.has(n)).map((n) => `${p.slug}:${n}`));
    expect(bad).toEqual([]);
  });
});

import { copilotReply, isFlawTurn, keptFlaw, wantsCode } from "@/lib/dsa/copilot";

describe("DSA copilot (planted flaws)", () => {
  it("never flawed on the first code answer; at most one flaw in any three", () => {
    expect(isFlawTurn(0)).toBe(false);
    for (let start = 0; start < 30; start++) expect([0, 1, 2].filter((k) => isFlawTurn(start + k)).length).toBeLessThanOrEqual(1);
  });
  it("explains without code unless asked; flawed code fails a real test; kept-flaw detection", () => {
    const slug = MUTATION_PROBLEMS[0].slug;
    expect(wantsCode("how should I approach this?")).toBe(false);
    expect(copilotReply(slug, 3, "how should I approach this?", 0, ["Think about windows."]).code).toBeNull();
    const first = copilotReply(slug, 3, "write the code", 0, []);
    expect(first.flaw).toBeNull();
    expect(first.code).toBe(MUTATION_PROBLEMS[0].source);
    const second = copilotReply(slug, 3, "write the code", 1, []);
    expect(second.flaw).not.toBeNull();
    const t = plainTests(slug)!;
    expect(runOwn(t.problem, second.code!, t.tests).some((ok) => !ok)).toBe(true);
    expect(keptFlaw(second.code!, second.flaw!)).toBe(true);
    expect(keptFlaw(MUTATION_PROBLEMS[0].source, second.flaw!)).toBe(false);
  });
});
