import { LEVELS, type Level } from "@/lib/interview/verdict";

/** Quadratic-weighted Cohen's kappa between two lists of verdict levels (pairs with a missing verdict are left out). */
export function weightedKappa(pairs: [Level | null, Level | null][]): { kappa: number | null; n: number } {
  const xs = pairs.filter((p): p is [Level, Level] => p[0] != null && p[1] != null).map(([a, b]) => [LEVELS.indexOf(a), LEVELS.indexOf(b)]);
  const n = xs.length;
  if (n < 2) return { kappa: null, n };
  let observed = 0, expected = 0;
  for (const [a, b] of xs) observed += (a - b) ** 2 / n;
  for (const [a] of xs) for (const [, b] of xs) expected += (a - b) ** 2 / (n * n);
  return { kappa: expected === 0 ? null : Math.round((1 - observed / expected) * 100) / 100, n };
}

export function confusion(rows: { intended: Level; predicted: Level | null }[]) {
  return Object.fromEntries(LEVELS.map((i) => [i, Object.fromEntries([...LEVELS, "none" as const].map((p) => [p, rows.filter((r) => r.intended === i && (r.predicted ?? "none") === p).length]))]));
}

export const sd = (xs: number[]) => {
  if (xs.length < 2) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
};

/** Outcomes needed per round type before any probability may be shown to users. */
export const MIN_OUTCOMES = 100;

/**
 * Practice score (0–100) against a real result (1 passed, 0 failed): point-biserial correlation with a 95% interval
 * (Fisher z), a one-variable logistic fit and its Brier score. Null values mean there isn't enough data to say.
 */
export function outcomeStats(rows: { score: number; passed: boolean }[]) {
  const n = rows.length, passed = rows.filter((r) => r.passed).length;
  const none = { n, passed, r: null, ci: null, brier: null, slope: null, intercept: null };
  if (n < 5 || passed === 0 || passed === n) return none;
  const mx = rows.reduce((a, r) => a + r.score, 0) / n, my = passed / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (const r of rows) { const x = r.score - mx, y = Number(r.passed) - my; sxy += x * y; sxx += x * x; syy += y * y; }
  if (sxx === 0) return none;
  const r = sxy / Math.sqrt(sxx * syy), z = Math.atanh(Math.max(-0.999, Math.min(0.999, r))), se = 1 / Math.sqrt(n - 3);
  const scale = Math.sqrt(sxx / n);
  let a = Math.log(my / (1 - my)), b = 0;
  const p = (s: number) => 1 / (1 + Math.exp(-(a + (b * (s - mx)) / scale)));
  // Light ridge (0.01) keeps the slope finite when the groups separate perfectly.
  for (let i = 0; i < 2000; i++) { let ga = 0, gb = -0.01 * b; for (const x of rows) { const e = Number(x.passed) - p(x.score); ga += e / n; gb += (e * (x.score - mx)) / scale / n; } a += 0.5 * ga; b += 0.5 * gb; }
  const round = (x: number) => Math.round(x * 100) / 100;
  return { n, passed, r: round(r), ci: [round(Math.tanh(z - 1.96 * se)), round(Math.tanh(z + 1.96 * se))] as [number, number], brier: round(rows.reduce((s, x) => s + (p(x.score) - Number(x.passed)) ** 2, 0) / n), slope: b / scale, intercept: a - (b * mx) / scale };
}
