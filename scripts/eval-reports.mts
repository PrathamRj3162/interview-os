/**
 * npm run eval:reports — runs the real evaluator (rubric scoring, quote verification, audit pass, verdict rules) on
 * the 40-case calibration set and compares each verdict with the intended one.
 * Targets: ≥ 70% exact, ≥ 95% within one level, ≤ 10% over-scoring. Writes docs/evals/<date>-<provider>.{md,json}.
 * Uses the configured AI providers (.env.local), or the mock when AI_MOCK=1 (pipeline check only — not a calibration).
 * Usage: npm run eval:reports [-- --only dsa-strong-1,hld-hire] [-- --limit 10]
 */
import fs from "node:fs";
import path from "node:path";
try { process.loadEnvFile(".env.local"); } catch { /* CI: env from the runner */ }

const { evaluateInterview } = await import("../src/lib/interview/engine");
const { computeMetrics } = await import("../src/lib/interview/metrics");
const { CALIBRATION, agreement } = await import("../src/lib/evals");
const { PERSONAS, KINDS } = await import("../src/lib/interview/config");
const { LEVEL_LABEL } = await import("../src/lib/interview/verdict");
type Level = keyof typeof LEVEL_LABEL;

const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined; };
const only = arg("only")?.split(",");
const limit = Number(arg("limit") ?? 0);
const cases = CALIBRATION.filter((c) => !only || only.includes(c.id)).slice(0, limit || undefined);
const mock = process.env.AI_MOCK === "1";

type Row = { id: string; kind: string; intended: Level; predicted: Level | null; overall: number | null; audit: number; note: string; error?: string; provider?: string; detail?: { scores: Record<string, number | null>; steps: string[]; quotesDropped: number; audit: string[]; auditSkipped: boolean } };
// Resumable: free tiers cap tokens per DAY, so finished cases are cached and skipped on the next run (delete the cache to start over).
const cachePath = path.join(process.cwd(), "docs/evals/.cache.json");
const cache: Record<string, Row> = (() => { try { return JSON.parse(fs.readFileSync(cachePath, "utf8")); } catch { return {}; } })();
const saveCache = () => { fs.mkdirSync(path.dirname(cachePath), { recursive: true }); fs.writeFileSync(cachePath, JSON.stringify(cache, null, 1)); };
const rows: Row[] = [];
let consecutiveOutages = 0;
const start = new Date("2026-01-01T10:00:00Z").getTime();
for (const [i, c] of cases.entries()) {
  if (!mock && cache[c.id] && !cache[c.id].error && cache[c.id].predicted !== undefined && !process.argv.includes("--fresh")) { rows.push(cache[c.id]); console.log(`${String(i + 1).padStart(2)}/${cases.length} ${c.id.padEnd(22)} (cached) got ${cache[c.id].predicted ? LEVEL_LABEL[cache[c.id].predicted!] : "no verdict"}`); continue; }
  if (consecutiveOutages >= 3) { rows.push({ id: c.id, kind: c.kind, intended: c.intended, predicted: null, overall: null, audit: 0, note: c.note, error: "skipped: AI providers out of quota" }); continue; }
  const turns = c.turns.flatMap((t, k) => [
    { id: 2 * k + 1, role: "interviewer" as const, content: t.q, code: null, board: null, created_at: new Date(start + k * 120_000).toISOString() },
    { id: 2 * k + 2, role: "candidate" as const, content: t.a, code: null, board: null, created_at: new Date(start + k * 120_000 + 60_000).toISOString() },
  ]);
  const iv = { id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`, kind: c.kind, difficulty: c.difficulty, persona: KINDS[c.kind].defaultPersona as keyof typeof PERSONAS, mode: "mock" as const, company: null, language: c.coding ? "python" : null, duration_min: 30, started_at: new Date(start).toISOString() };
  const endedAt = new Date(start + c.turns.length * 120_000).toISOString();
  let lastErr = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const report = await evaluateInterview(iv, turns, { metrics: computeMetrics({ startedAt: iv.started_at, endedAt, turns }), ...(c.coding ? { coding: c.coding } : {}), hintsUsed: 0 });
      rows.push({ id: c.id, kind: c.kind, intended: c.intended, predicted: report.verdict.level, overall: report.overall, audit: report.audit?.length ?? 0, note: c.note, provider: `${report.provider}/${report.model}`,
        detail: { scores: Object.fromEntries(report.categories.map((x) => [x.id, x.score])), steps: report.verdict.steps, quotesDropped: report.evidence_dropped, audit: (report.audit ?? []).map((a) => `${a.id} ${a.from}→${a.to}: ${a.reason}`), auditSkipped: Boolean(report.auditSkipped) } });
      lastErr = "";
      break;
    } catch (e) { lastErr = e instanceof Error ? e.message : String(e); await new Promise((r) => setTimeout(r, 8000 * (attempt + 1))); }
  }
  if (lastErr) rows.push({ id: c.id, kind: c.kind, intended: c.intended, predicted: null, overall: null, audit: 0, note: c.note, error: lastErr.slice(0, 200) });
  const r = rows.at(-1)!;
  const outage = /No AI provider is currently available/.test(r.error ?? "");
  consecutiveOutages = outage ? consecutiveOutages + 1 : 0;
  if (!mock && !outage) { cache[c.id] = r; saveCache(); }
  console.log(`${String(i + 1).padStart(2)}/${cases.length} ${c.id.padEnd(22)} intended ${LEVEL_LABEL[c.intended].padEnd(11)} got ${r.predicted ? LEVEL_LABEL[r.predicted] : `— ${r.error ?? "no verdict"}`}`);
  if (!mock) await new Promise((r) => setTimeout(r, Number(process.env.EVAL_DELAY_MS ?? 20000))); // free tiers limit tokens per minute
}

const complete = rows.filter((r) => !/out of quota|No AI provider/.test(r.error ?? ""));
const pending = rows.length - complete.length;
if (pending) console.log(`\n${pending} case(s) still pending — the free AI quota ran out. Run npm run eval:reports again later (finished cases are cached).`);
const m = agreement(complete);
const providers = [...new Set(rows.map((r) => r.provider).filter(Boolean))].join(", ") || "none";
const date = new Date().toISOString().slice(0, 10);
const tag = mock ? "mock" : (rows.find((r) => r.provider)?.provider ?? "unknown").split("/")[0];
const md = [
  `# Report calibration — ${date} (${mock ? "mock AI: pipeline check only" : providers})`,
  "",
  `Cases: ${m.n} of ${cases.length}${pending ? ` (${pending} still pending — free AI quota ran out; the run resumes from a cache)` : ""}${only || limit ? " (subset)" : ""}. Exact: **${m.exact}%** (target ≥ 70). Within one level: **${m.within1}%** (target ≥ 95). Over-scoring: **${m.over}%** (target ≤ 10). No verdict: ${m.noVerdict}.`,
  `Result: **${m.passes ? "meets all targets" : "does not meet all targets"}**.`,
  "",
  "The 40 cases are original synthetic interviews; each intended verdict is a written judgement of what a calibrated interviewer would decide, not a real hiring outcome.",
  "",
  "| Case | Round | Intended | Predicted | Score | Audit downgrades | What it tests |",
  "|---|---|---|---|---|---|---|",
  ...rows.map((r) => `| ${r.id} | ${r.kind} | ${LEVEL_LABEL[r.intended]} | ${r.predicted ? LEVEL_LABEL[r.predicted] : `— ${r.error ? "error" : "no verdict"}`} | ${r.overall ?? "—"} | ${r.audit} | ${r.note} |`),
  "",
].join("\n");
const name = `${date}-${tag}${only || limit ? "-subset" : ""}`; // a subset never overwrites a full run
const dir = path.join(process.cwd(), "docs/evals");
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, `${name}.md`), md);
fs.writeFileSync(path.join(dir, `${name}.json`), JSON.stringify({ date, providers, metrics: m, rows }, null, 2) + "\n");
console.log(`\nexact ${m.exact}% · within one ${m.within1}% · over-scoring ${m.over}% · no verdict ${m.noVerdict} → docs/evals/${name}.md`);
if (!mock && !(only || limit) && !pending && !m.passes) process.exitCode = 1;
