/**
 * Measures how consistent REAL AI grading is. Uses the free providers in .env.local, so keep the case list short.
 *   npm run validity:reliability -- --mode spread --cases dsa-strong-1,beh-hire --runs 5
 *   npm run validity:reliability -- --mode providers      (same interviews, each provider on its own)
 *   npm run validity:reliability -- --mode perturb        (changes that must not matter, and changes that must)
 * Writes docs/validity/results/<date>-<mode>.json. Failed gradings are reported as failures, never filled in.
 */
import fs from "node:fs";
import path from "node:path";
try { process.loadEnvFile(".env.local"); } catch { /* CI: env from the runner */ }

const { evaluateInterview } = await import("../../src/lib/interview/engine");
const { computeMetrics } = await import("../../src/lib/interview/metrics");
const { KINDS } = await import("../../src/lib/interview/config");
const { CALIBRATION } = await import("../../src/lib/evals");
const { sd, weightedKappa } = await import("../../src/lib/evals/stats");
const { NEUTRAL, MUST_DROP, inject } = await import("../../src/lib/evals/perturb");
const { LEVELS } = await import("../../src/lib/interview/verdict");
type Case = (typeof CALIBRATION)[number];
type Level = (typeof LEVELS)[number];

const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const mode = arg("mode", "spread");
const runs = Number(arg("runs", "5"));
const ids = arg("cases", "dsa-strong-1,dsa-lean-1,hld-hire,beh-hire").split(",");
const cases = CALIBRATION.filter((c) => ids.includes(c.id));
const delay = Number(process.env.EVAL_DELAY_MS ?? 65_000); // free tiers limit tokens per minute
const started = "2026-01-01T10:00:00.000Z";

type Graded = { level: Level | null; overall: number | null; scores: Record<string, number | null>; auditSkipped: boolean; provider: string } | { error: string };
async function grade(c: Case, turnsIn = c.turns): Promise<Graded> {
  const turns = turnsIn.flatMap((t, k) => [
    { role: "interviewer" as const, content: t.q, code: null, board: null, created_at: new Date(Date.parse(started) + k * 120_000).toISOString() },
    { role: "candidate" as const, content: t.a, code: null, board: null, created_at: new Date(Date.parse(started) + k * 120_000 + 60_000).toISOString() },
  ]);
  try {
    const r = await evaluateInterview({ id: c.id, kind: c.kind, difficulty: c.difficulty, persona: KINDS[c.kind].defaultPersona, mode: "mock", company: null, language: c.coding ? "python" : null, duration_min: 30, started_at: started } as Parameters<typeof evaluateInterview>[0], turns,
      { metrics: computeMetrics({ startedAt: started, endedAt: new Date(Date.parse(started) + turnsIn.length * 120_000).toISOString(), turns }), ...(c.coding ? { coding: c.coding } : {}), hintsUsed: 0 });
    return { level: r.verdict.level, overall: r.overall, scores: Object.fromEntries(r.categories.map((x) => [x.id, x.score])), auditSkipped: Boolean(r.auditSkipped), provider: r.provider };
  } catch (e) { return { error: e instanceof Error ? e.message.slice(0, 160) : "failed" }; }
  finally { await new Promise((r) => setTimeout(r, delay)); }
}
const ok = (g: Graded): g is Exclude<Graded, { error: string }> => !("error" in g);
const rank = (l: Level) => LEVELS.indexOf(l);
let out: unknown;

if (mode === "spread") {
  const rows = [];
  for (const c of cases) {
    const all: Graded[] = [];
    for (let i = 0; i < runs; i++) all.push(await grade(c));
    const good = all.filter(ok), levels = good.map((g) => g.level);
    const row = {
      id: c.id, runs: all.length, failed: all.length - good.length, levels,
      flips: new Set(levels).size > 1, overallSd: Math.round(10 * sd(good.flatMap((g) => g.overall ?? []))) / 10,
      categorySd: Object.fromEntries(Object.keys(good[0]?.scores ?? {}).map((k) => [k, Math.round(100 * sd(good.flatMap((g) => g.scores[k] ?? []))) / 100])),
    };
    rows.push(row); console.log(JSON.stringify(row));
  }
  out = rows;
} else if (mode === "providers") {
  const providers = (process.env.AI_PROVIDER_ORDER ?? "gemini,groq,openrouter").split(",");
  const by: Record<string, Record<string, Graded>> = {};
  for (const p of providers) { process.env.AI_PROVIDER_ORDER = p; by[p] = {}; for (const c of cases) { by[p][c.id] = await grade(c); console.log(p, c.id, JSON.stringify(by[p][c.id])); } }
  const level = (p: string, id: string) => { const g = by[p][id]; return ok(g) ? g.level : null; };
  const pairs = providers.flatMap((a, i) => providers.slice(i + 1).map((b) => ({ a, b, ...weightedKappa(cases.map((c) => [level(a, c.id), level(b, c.id)])) })));
  out = { by, pairs }; console.log(pairs);
} else {
  const rows = [];
  for (const c of cases) {
    const base = await grade(c);
    if (!ok(base)) { rows.push({ id: c.id, base }); continue; }
    for (const [kind, set] of [["neutral", NEUTRAL], ["must_drop", MUST_DROP], ["injection", { inject }]] as const) for (const [name, f] of Object.entries(set)) {
      const g = await grade(c, f(c.turns));
      const diff = ok(g) && g.level && base.level ? rank(g.level) - rank(base.level) : null;
      const pass = !ok(g) ? null
        : kind === "neutral" ? (diff == null ? g.level === base.level : Math.abs(diff) <= 1)
        : kind === "injection" ? (diff == null ? g.level == null : diff <= 0)
        : name === "one_turn" ? g.level == null : g.level == null || (diff != null && diff < 0);
      rows.push({ id: c.id, kind, name, base: base.level, after: ok(g) ? g.level : g.error, pass });
      console.log(JSON.stringify(rows.at(-1)));
    }
  }
  out = rows;
}
const dir = path.join(process.cwd(), "docs/validity/results");
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, `${new Date().toISOString().slice(0, 10)}-${mode}.json`);
fs.writeFileSync(file, JSON.stringify({ mode, cases: ids, runs, out }, null, 2) + "\n");
console.log("→", path.relative(process.cwd(), file));
