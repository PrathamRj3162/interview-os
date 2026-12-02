import "server-only";
import { testsFor, type TestCase } from "./tests";
import { outputsMatch } from "./compare";
import type { Problem } from "./types";

/**
 * Runs OUR OWN JavaScript (the clean reference or a mutant of it) on the hidden tests, server-side. Never used for
 * candidate code, which only ever runs in the browser sandbox or on the judge.
 */
export function compileOwn(source: string, fn: string): (...args: unknown[]) => unknown {
  return new Function(`"use strict";\n${source}\nreturn ${fn};`)() as (...args: unknown[]) => unknown;
}

export function runOwn(problem: Problem, source: string, tests: TestCase[]): boolean[] {
  let f: (...args: unknown[]) => unknown;
  try { f = compileOwn(source, problem.fn); } catch { return tests.map(() => false); }
  return tests.map((t) => {
    try {
      const out = f(...structuredClone(t.input));
      return outputsMatch(problem.compare, t.expected, out, { slug: problem.slug, input: t.input });
    } catch { return false; }
  });
}

/** Hidden tests (no timed stress inputs: mutants may be slow on purpose and that's not what's measured). */
export function plainTests(slug: string): { problem: Problem; tests: TestCase[] } | null {
  const t = testsFor(slug);
  return t ? { problem: t.problem, tests: t.tests.filter((x) => !x.stress) } : null;
}
