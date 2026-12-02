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
