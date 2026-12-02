import { describe, expect, it } from "vitest";
import { GENERATORS, generate, sectionQuestions } from "@/lib/aptitude/generators";

describe("aptitude generators", () => {
  it("cover numerical, reasoning and verbal topics", () => {
    const by = (s: string) => GENERATORS.filter((g) => g.section === s).length;
    expect(by("numerical")).toBeGreaterThanOrEqual(15);
    expect(by("reasoning")).toBeGreaterThanOrEqual(8);
    expect(by("verbal")).toBeGreaterThanOrEqual(6);
  });
  it("every generator yields valid questions over 1,000 seeds: 4 distinct options, a valid answer, a worked solution", () => {
    for (const g of GENERATORS) {
      for (let seed = 1; seed <= 1000; seed++) {
        const q = generate(g.topic, seed);
        expect(q.options, `${g.topic}#${seed}`).toHaveLength(4);
        expect(new Set(q.options).size, `${g.topic}#${seed} options ${JSON.stringify(q.options)}`).toBe(4);
        expect(q.answer >= 0 && q.answer < 4, `${g.topic}#${seed}`).toBe(true);
        expect(q.solution.length, `${g.topic}#${seed}`).toBeGreaterThan(15);
        expect(q.options.every((o) => !/NaN|Infinity|undefined/.test(o)), `${g.topic}#${seed} ${JSON.stringify(q.options)}`).toBe(true);
      }
    }
  }, 30_000); // 29 templates × 1,000 seeds
  it("is deterministic and produces variety", () => {
    expect(generate("percentages", 42)).toEqual(generate("percentages", 42));
    const numeric = GENERATORS.filter((g) => g.section === "numerical");
    for (const g of numeric) expect(new Set(Array.from({ length: 200 }, (_, i) => generate(g.topic, i + 1).q)).size, g.topic).toBeGreaterThan(20);
  });
  it("sections mix topics and are reproducible from the seed", () => {
    const a = sectionQuestions(7, "numerical", 20);
    expect(a).toEqual(sectionQuestions(7, "numerical", 20));
    expect(new Set(a.map((q) => q.topic)).size).toBeGreaterThan(10);
    expect(sectionQuestions(8, "numerical", 20)).not.toEqual(a);
  });
});
