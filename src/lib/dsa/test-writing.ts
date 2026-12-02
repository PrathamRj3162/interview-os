import "server-only";
import type { Problem, ValueType } from "./types";
import { MUTATION_BY_SLUG, applyMutants, MUTANT_KIND_LABEL, type MutantKind } from "./mutations";
import { compileOwn } from "./mutation-run";
import { outputsMatch, show } from "./compare";

/**
 * Write-the-tests round: the candidate's tests are data (inputs + expected output) run against OUR reference and our
 * mutants — never candidate code. Inputs are type- and size-checked against the signature first.
 * Format: one test per line, `[arg1, arg2, …] => expected` (JSON).
 */
export type ParsedTest = { line: number; input: unknown[]; expected: unknown };
export type TestLineResult = { line: number; ok: boolean; message: string };
export type TwResult = { lines: TestLineResult[]; valid: number; invalid: number; caught: number; total: number; mutants: { id: string; kind: MutantKind; label: string; caught: boolean; explain: string }[] };

/** Limits keep every check fast on the server: small arrays/strings, scalar sizes like an amount or k ≤ 10,000. */
const MAX_TESTS = 25, MAX_LINE = 4000, MAX_LEN = 200, MAX_NUM = 1e9, MAX_SCALAR = 10_000;

function typeOk(t: ValueType, v: unknown): boolean {
  const num = (x: unknown) => typeof x === "number" && Number.isFinite(x) && Number.isInteger(x) && Math.abs(x) <= MAX_NUM;
  const str = (x: unknown) => typeof x === "string" && x.length <= MAX_LEN;
  const arr = (x: unknown, f: (y: unknown) => boolean) => Array.isArray(x) && x.length <= MAX_LEN && x.every(f);
  switch (t) {
    case "int": return num(v) && Math.abs(v as number) <= MAX_SCALAR;
    case "double": return typeof v === "number" && Number.isFinite(v);
    case "bool": return typeof v === "boolean";
    case "string": return str(v);
    case "int[]": return arr(v, num);
    case "string[]": return arr(v, str);
    case "int[][]": return arr(v, (r) => arr(r, num));
    case "string[][]": return arr(v, (r) => arr(r, str));
    default: return false;
  }
}

export function parseTests(problem: Problem, text: string): { tests: ParsedTest[]; errors: TestLineResult[] } {
  const tests: ParsedTest[] = [], errors: TestLineResult[] = [];
  text.split("\n").forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith("//")) return;
    if (tests.length >= MAX_TESTS) { errors.push({ line: i + 1, ok: false, message: `Only the first ${MAX_TESTS} tests count.` }); return; }
    if (line.length > MAX_LINE) { errors.push({ line: i + 1, ok: false, message: "Test too long." }); return; }
    const at = line.lastIndexOf("=>");
    if (at < 0) { errors.push({ line: i + 1, ok: false, message: "Write it as [args…] => expected" }); return; }
    let input: unknown, expected: unknown;
    try { input = JSON.parse(line.slice(0, at)); expected = JSON.parse(line.slice(at + 2)); } catch { errors.push({ line: i + 1, ok: false, message: "Not valid JSON on one side of =>" }); return; }
    if (!Array.isArray(input) || input.length !== problem.params.length) { errors.push({ line: i + 1, ok: false, message: `Expected ${problem.params.length} argument(s): ${problem.params.map((p) => `${p.name}: ${p.type}`).join(", ")}` }); return; }
    const bad = problem.params.findIndex((p, k) => !typeOk(p.type, input[k]));
    if (bad >= 0) { errors.push({ line: i + 1, ok: false, message: `${problem.params[bad].name} must be ${problem.params[bad].type} (within size limits)` }); return; }
    tests.push({ line: i + 1, input, expected });
  });
  return { tests, errors };
}

function runOne(f: (...a: unknown[]) => unknown, input: unknown[]): { ok: true; out: unknown } | { ok: false } {
  try { return { ok: true, out: f(...structuredClone(input)) }; } catch { return { ok: false }; }
}

export function scoreTests(problem: Problem, text: string): TwResult {
  const mp = MUTATION_BY_SLUG[problem.slug];
  const { tests, errors } = parseTests(problem, text);
  const clean = compileOwn(mp.source, problem.fn);
  const lines: TestLineResult[] = [...errors];
  const valid: ParsedTest[] = [];
  for (const t of tests) {
    const r = runOne(clean, t.input);
    if (!r.ok) { lines.push({ line: t.line, ok: false, message: "This input isn't valid for the problem (outside its constraints)." }); continue; }
    if (!outputsMatch(problem.compare, r.out, t.expected, { slug: problem.slug, input: t.input })) { lines.push({ line: t.line, ok: false, message: `Expected output is wrong for this input (a correct solution returns ${show(r.out, 120)}).` }); continue; }
    lines.push({ line: t.line, ok: true, message: "Valid" });
    valid.push(t);
  }
  const mutants = mp.mutants.map((mu) => {
    const f = compileOwn(applyMutants(mp.source, [mu]), problem.fn);
    const caught = valid.some((t) => { const r = runOne(f, t.input); return !r.ok || !outputsMatch(problem.compare, t.expected, r.out, { slug: problem.slug, input: t.input }); });
    return { id: mu.id, kind: mu.kind, label: MUTANT_KIND_LABEL[mu.kind], caught, explain: mu.explain };
  });
  return { lines: lines.sort((a, b) => a.line - b.line), valid: valid.length, invalid: lines.filter((l) => !l.ok).length, caught: mutants.filter((x) => x.caught).length, total: mutants.length, mutants };
}
