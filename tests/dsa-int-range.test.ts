import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { PROBLEMS } from "@/lib/dsa/bank";
import { testsFor } from "@/lib/dsa/tests";

/**
 * C++ and Java signatures map `int` to a 32-bit int, and the reference runs in JavaScript (exact only up to 2^53).
 * Every int-typed parameter and return value in every sample, hidden and stress test must therefore fit 32 bits, and
 * every number must be finite and exactly representable. (Found in the v0.19 audit: trapping-rain-water stress and
 * v-number-of-lis returned values above 2^31, so correct C++/Java solutions failed.)
 */
const INT = 2 ** 31;
function firstOutside(v: unknown): number | null {
  if (typeof v === "number" && Number.isInteger(v) && (v >= INT || v < -INT)) return v;
  if (Array.isArray(v)) for (const x of v) { const r = firstOutside(x); if (r !== null) return r; }
  return null;
}
function firstUnsafe(v: unknown): unknown {
  if (typeof v === "number") return !Number.isFinite(v) || (Number.isInteger(v) && !Number.isSafeInteger(v)) ? v : null;
  if (Array.isArray(v)) for (const x of v) { const r = firstUnsafe(x); if (r !== null) return r; }
  if (v && typeof v === "object") for (const x of Object.values(v)) { const r = firstUnsafe(x); if (r !== null) return r; }
  return null;
}

describe("DSA tests fit the declared numeric types", () => {
  it.each(PROBLEMS.map((p) => [p.slug]))("%s", (slug) => {
    const { problem, tests } = testsFor(slug)!;
    for (const t of tests) {
      problem.params.forEach((q, i) => { if (q.type.startsWith("int")) expect(firstOutside(t.input[i]), `${slug}.${q.name}`).toBeNull(); });
      if (problem.returns.startsWith("int")) expect(firstOutside(t.expected), `${slug} return`).toBeNull();
      expect(firstUnsafe(t.input), `${slug} input`).toBeNull();
      expect(firstUnsafe(t.expected), `${slug} expected`).toBeNull();
    }
  });
});
