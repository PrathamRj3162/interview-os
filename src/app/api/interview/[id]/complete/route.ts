import { interviewClosesAt } from "@/lib/interview/timing";
import { CASE_BY_SLUG } from "@/lib/learn/design";
import { fundamentalsPromptFor } from "@/lib/learn/lessons/server";
import { filesAsText, mcContextFor, type McWorkspace } from "@/lib/mc/server";
import { describeFacts, extensionDiff, staticFacts } from "@/lib/mc/analysis";
import { completenessScore, extensibilityScore } from "@/lib/mc/scoring";
import { dayKey } from "@/lib/progress/xp";
import { DESIGN_PHASE_LABELS, type DesignPhase } from "@/lib/interview/design-phases";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser, createAdminClient } from "@/lib/supabase/server";
import { AIUnavailableError } from "@/lib/ai";
import { recordUsage } from "@/lib/ai/quota";
import { evaluateInterview } from "@/lib/interview/engine";
import { loadInterview, loadTurns } from "@/lib/interview/server";
import { pairTurns } from "@/lib/interview/analysis";
import type { McReport } from "@/lib/interview/engine";
import type { DsaReport, EvaluationContext } from "@/lib/interview/engine";
import { computeMetrics } from "@/lib/interview/metrics";
import { dsaContextFor, loadEvents, type Workspace } from "@/lib/dsa/server";
import { PHASE_LABELS, type Phase } from "@/lib/dsa/phases";
import { STRESS } from "@/lib/dsa/stress";
import { PROBLEMS } from "@/lib/dsa/bank";
import type { Problem } from "@/lib/dsa/types";
import { MUTATION_BY_SLUG, MUTANT_KIND_LABEL, applyMutants } from "@/lib/dsa/mutations";
import { plainTests, runOwn } from "@/lib/dsa/mutation-run";
import { scoreTests } from "@/lib/dsa/test-writing";
import { keptFlaw } from "@/lib/dsa/copilot";
import { complexityCheck, validateDrills } from "@/lib/interview/quality";
import { LESSONS, LESSON_BY_SLUG, EXPLAIN_BY_ID } from "@/lib/learn/lessons";
import { PRIMERS } from "@/lib/learn/primers";

const DIFF_RANK = { easy: 0, medium: 1, hard: 2 } as const;

/** Two problems to practise next: shared topics, one step harder when possible, not already solved. */
function nextProblems(p: Problem, solved: Set<string>) {
  const target = Math.min(2, DIFF_RANK[p.difficulty] + 1);
  return PROBLEMS
    .filter((q) => q.slug !== p.slug && !solved.has(q.slug))
    .map((q) => ({ q, overlap: q.topics.filter((t) => p.topics.includes(t)).length }))
    .filter((x) => x.overlap > 0)
    .sort((a, b) => Math.abs(DIFF_RANK[a.q.difficulty] - target) - Math.abs(DIFF_RANK[b.q.difficulty] - target) || b.overlap - a.overlap || a.q.slug.localeCompare(b.q.slug))
    .slice(0, 2)
    .map(({ q }) => ({ slug: q.slug, title: q.title, difficulty: q.difficulty }));
}

export const maxDuration = 120;


/**
 * Ends the interview and generates the report exactly once.
 * A conditional status update acts as a lock, so double clicks / two tabs can't create two reports.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const wantsStream = (req.headers.get("accept") ?? "").includes("text/event-stream");
  const { id } = await params;
  const { supabase, user } = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const iv = await loadInterview(supabase, id);
  if (!iv) return NextResponse.json({ error: "Interview not found" }, { status: 404 });
  if (iv.status === "completed") return NextResponse.json({ status: "completed" });
  if (iv.status === "evaluating") return NextResponse.json({ status: "evaluating" }, { status: 202 });
  if (iv.status === "abandoned") return NextResponse.json({ status: "abandoned" });

  // Status, report and score are server-only columns (migration 0005): written with the service role,
  // always scoped to this user's own interview (ownership was just checked through RLS above).
  const admin = createAdminClient();
  const own = () => admin.from("mock_interviews");
  const turns = await loadTurns(supabase, id);
  if (pairTurns(turns).length === 0) {
    await own().update({ status: "abandoned", ended_at: new Date().toISOString() })
      .eq("id", id).eq("user_id", user.id).in("status", ["in_progress", "evaluation_failed"]);
    return NextResponse.json({ status: "abandoned", message: "No answers were given, so there's nothing to evaluate." });
  }

  // A round left open past its time ends when it closed, not when the report was finally requested.
  const endedAt = iv.ended_at ?? new Date(Math.min(Date.now(), interviewClosesAt(iv))).toISOString();
  const lock = await own()
    .update({ status: "evaluating", ended_at: endedAt })
    .eq("id", id).eq("user_id", user.id).in("status", ["in_progress", "evaluation_failed"])
    .select("id");
  if (!lock.data?.length) return NextResponse.json({ status: "evaluating" }, { status: 202 });

  // The report is built here; with `Accept: text/event-stream` the room sees real progress stages.
  const build = async (stage: (s: string) => void): Promise<{ code: number; body: Record<string, unknown> }> => {
  try {
    stage("Measuring timings and collecting the facts");
    // The report is not blocked by the daily quota: the candidate already invested the time.
    // DSA round: gather objective facts (judge results, hints, pastes) to ground the evaluation.
    let dsaReport: DsaReport | undefined;
    let facts: string | undefined;
    const pairs = pairTurns(turns);
    const ctx: EvaluationContext = {
      metrics: computeMetrics({ startedAt: iv.started_at, endedAt, turns }),
      hintsUsed: turns.filter((t) => t.role === "interviewer" && t.content.startsWith("[Hint")).length,
    };
    const lastCode = [...pairs].reverse().find((p) => p.code?.trim())?.code;
    if (lastCode) ctx.code = { language: iv.language ?? "code", source: lastCode };
    const dsa = dsaContextFor(iv);
    if (dsa) {
      const [events, subs, solved] = await Promise.all([
        loadEvents(supabase, id),
        supabase.from("submissions").select("problem_slug, status, passed, total, language, created_at, results").eq("interview_id", id).order("created_at"),
        supabase.from("submissions").select("problem_slug").eq("status", "accepted").limit(1000),
      ]);
      const ws = iv.workspace as Workspace | null;
      const phases = ["intro", ...events.filter((e) => e.type === "phase").map((e) => String(e.payload.to))];
      dsaReport = {
        problem: { slug: dsa.problem.slug, title: dsa.problem.title, difficulty: dsa.problem.difficulty },
        language: ws?.language ?? iv.language ?? "python", finalCode: (ws?.code ?? "").slice(0, 20000),
        // A two-problem round reports the current problem here; both problems appear in the pair section.
        submissions: (subs.data ?? []).filter((s) => iv.kind !== "dsa_pair" || s.problem_slug === dsa.problem.slug).map((s) => ({ status: s.status, passed: s.passed, total: s.total, language: s.language, at: s.created_at })),
        browserRuns: events.filter((e) => e.type === "run" && e.payload.runner === "browser").length,
        judgeRuns: events.filter((e) => e.type === "run" && e.payload.runner === "judge0").length,
        hintsUsed: events.filter((e) => e.type === "hint").length,
        pastes: events.filter((e) => e.type === "paste" && e.payload.where !== "answer").map((e) => ({ chars: Number(e.payload.chars) || 0 })),
        idleMinutes: Math.round(events.filter((e) => e.type === "idle").reduce((a, e) => a + (Number(e.payload.seconds) || 0), 0) / 60),
        phasesReached: [...new Set(phases)].map((p) => PHASE_LABELS[p as Phase] ?? p),
        optimal: dsa.solution.optimal, brute: dsa.solution.brute,
        next: nextProblems(dsa.problem, new Set((solved.data ?? []).map((s) => s.problem_slug as string))),
      };
      const stressCount = STRESS[dsa.problem.slug] ? 1 : 0;
      const ranked = dsaReport.submissions.map((s) => ({ ...s, ratio: s.passed / Math.max(1, s.total) }));
      const top = ranked.find((s) => s.status === "accepted") ?? ranked.sort((a, b) => b.ratio - a.ratio)[0];
      ctx.coding = {
        best: top ? { status: top.status, passed: top.passed, total: top.total, regularAllPassed: top.passed >= top.total - stressCount } : null,
        examplesPassed: events.some((e) => e.type === "run" && e.payload.status === "accepted"),
      };
      ctx.hintsUsed = dsaReport.hintsUsed;
      ctx.metrics = computeMetrics({ startedAt: iv.started_at, endedAt, turns, events, submissions: subs.data ?? [] });
      if (dsaReport.finalCode.trim()) ctx.code = { language: dsaReport.language, source: dsaReport.finalCode };
      const best = dsaReport.submissions.reduce<DsaReport["submissions"][number] | null>((b, s) => (!b || s.passed / Math.max(1, s.total) > b.passed / Math.max(1, b.total) ? s : b), null);
      facts = [
        `Problem: ${dsa.problem.title} (${dsa.problem.difficulty}). Optimal: ${dsa.solution.optimal.idea} — time ${dsa.solution.optimal.time}, space ${dsa.solution.optimal.space}.`,
        `Submissions to the judge: ${dsaReport.submissions.length}${best ? `; best: ${best.status}, ${best.passed}/${best.total} tests` : " (never submitted)"}.`,
        `Sample runs: ${dsaReport.browserRuns + dsaReport.judgeRuns}. Hints used: ${dsaReport.hintsUsed}/3. Large pastes into the editor: ${dsaReport.pastes.length}.`,
        `Phases reached: ${dsaReport.phasesReached.join(" → ")}.`,
        ctx.metrics.coding ? `Timeline: first run at ${ctx.metrics.coding.firstRunMin ?? "—"} min, first submit at ${ctx.metrics.coding.firstSubmitMin ?? "—"} min, accepted at ${ctx.metrics.coding.acceptedMin ?? "never"} min.` : "",
      ].filter(Boolean).join("\n");
    }
    ctx.formats = {};
    const fmt = iv.format as { type?: string; slugs?: string[]; switchedAt?: string | null; slug?: string; bugs?: string[] } | null;
    // Two-problem round: time split from the server's switch timestamp; each problem's best submission from the judge.
    if (iv.kind === "dsa_pair" && fmt?.type === "pair" && fmt.slugs?.length === 2) {
      const events = await loadEvents(supabase, id);
      const subsAll = (await supabase.from("submissions").select("problem_slug, status, passed, total").eq("interview_id", id)).data ?? [];
      const start = new Date(iv.started_at).getTime(), end = new Date(endedAt).getTime();
      const sw = fmt.switchedAt ? new Date(fmt.switchedAt).getTime() : null;
      const bestOf = (slug: string) => {
        const xs = subsAll.filter((s) => s.problem_slug === slug);
        return xs.find((s) => s.status === "accepted") ?? xs.sort((a, b) => b.passed / Math.max(1, b.total) - a.passed / Math.max(1, a.total))[0] ?? null;
      };
      const phaseSplit = (from: number, to: number) => [...new Set(["intro", ...events.filter((e) => e.type === "phase" && new Date(e.created_at).getTime() >= from && new Date(e.created_at).getTime() <= to).map((e) => String(e.payload.to))])].map((ph) => PHASE_LABELS[ph as Phase] ?? ph);
      const problems = fmt.slugs.map((slug, i) => {
        const pr = PROBLEMS.find((x) => x.slug === slug);
        const from = i === 0 ? start : sw ?? end, to = i === 0 ? sw ?? end : end;
        const b = bestOf(slug);
        return { slug, title: pr?.title ?? slug, difficulty: pr?.difficulty ?? "medium", minutes: i === 1 && !sw ? 0 : Math.max(0, Math.round((to - from) / 60000)), best: b ? { status: b.status, passed: b.passed, total: b.total } : null, phasesReached: i === 1 && !sw ? [] : phaseSplit(from, to) };
      });
      ctx.formats.pair = { switchedAtMin: sw ? Math.round((sw - start) / 60000) : null, problems };
      // Coding facts for the verdict cover BOTH problems: working code means each best submission passed its regular tests.
      const bests = problems.map((x) => x.best);
      ctx.coding = {
        best: bests.some(Boolean) ? { status: bests.every((b) => b?.status === "accepted") ? "accepted" : "wrong_answer", passed: bests.reduce((a, b) => a + (b?.passed ?? 0), 0), total: bests.reduce((a, b) => a + (b?.total ?? 1), 0), regularAllPassed: problems.every((x) => x.best && x.best.passed >= x.best.total - (STRESS[x.slug] ? 1 : 0)) } : null,
        examplesPassed: events.some((e) => e.type === "run" && e.payload.status === "accepted"),
      };
      facts = [facts ?? "", `Two-problem round. Time split: problem 1 ${problems[0].minutes} min, problem 2 ${problems[1].minutes} min${sw ? "" : " (never reached)"}.`, ...problems.map((x, i) => `Problem ${i + 1} (${x.title}, ${x.difficulty}): ${x.best ? `best submission ${x.best.status}, ${x.best.passed}/${x.best.total}` : "never submitted"}.`)].filter(Boolean).join("\n");
    }
    // Debugging round: a bug is fixed when every test it alone breaks passes in the final submission (judge results);
    // explanations are graded as key points with verified quotes.
    if (iv.kind === "debugging" && fmt?.type === "debugging" && fmt.slug && MUTATION_BY_SLUG[fmt.slug]) {
      const mp = MUTATION_BY_SLUG[fmt.slug];
      const bugs = (fmt.bugs ?? []).map((b) => mp.mutants.find((x) => x.id === b)).filter((x): x is NonNullable<typeof x> => Boolean(x));
      const t = plainTests(fmt.slug)!;
      const last = ((await supabase.from("submissions").select("passed, total, results").eq("interview_id", id).order("created_at", { ascending: false }).limit(1)).data ?? [])[0];
      const verdicts = String((last?.results as { verdicts?: string } | null)?.verdicts ?? "");
      const bugRows = bugs.map((b) => {
        const breaks = runOwn(t.problem, applyMutants(mp.source, [b]), t.tests).map((ok, i) => (ok ? -1 : i)).filter((i) => i >= 0);
        return { id: b.id, kind: MUTANT_KIND_LABEL[b.kind], explain: b.explain, fixed: Boolean(verdicts) && breaks.every((i) => verdicts[i] === "1"), explained: false };
      });
      const fixedN = bugRows.filter((b) => b.fixed).length;
      ctx.formats.debug = { problem: { slug: t.problem.slug, title: t.problem.title }, bugs: bugRows, fixed: fixedN, explained: 0, finalTests: last ? { passed: last.passed, total: last.total } : null };
      ctx.fundamentals = { items: [{ id: "debug-1", q: "What was each planted bug, and why did it produce the wrong output?", keyPoints: bugs.map((b, i) => ({ id: `k${i + 1}`, point: `${MUTANT_KIND_LABEL[b.kind]}: ${b.explain}` })) }] };
      const sc = bugs.length ? 1 + Math.round((3 * fixedN) / bugs.length) : 1;
      ctx.measured = { fixes: { score: sc, evidence: last ? `${fixedN} of ${bugs.length} planted bugs fixed (tests each bug breaks pass in the final submission; ${last.passed}/${last.total} tests overall).` : `No submission, so no fix could be verified (0 of ${bugs.length}).` } };
    }
    // DSA with a copilot: each planted flaw is checked in code — kept in the final code? tests run after it arrived?
    if (iv.kind === "dsa_ai" && fmt?.slug && MUTATION_BY_SLUG[fmt.slug]) {
      const mp = MUTATION_BY_SLUG[fmt.slug];
      const events = await loadEvents(supabase, id);
      const finalCode = String((iv.workspace as Workspace | null)?.code ?? "");
      const start = new Date(iv.started_at).getTime();
      const replies = events.filter((e) => e.type === "assistant_reply");
      const flaws = replies.filter((e) => typeof e.payload.flaw === "string").map((e) => {
        const mu = mp.mutants.find((x) => x.id === e.payload.flaw)!;
        const at = new Date(e.created_at).getTime();
        return { id: mu.id, kind: MUTANT_KIND_LABEL[mu.kind], explain: mu.explain, atMin: Math.round((at - start) / 60000), kept: keptFlaw(finalCode, mu), testedAfter: events.some((x) => (x.type === "run" || x.type === "remote_run" || x.type === "submit") && new Date(x.created_at).getTime() > at) };
      });
      ctx.formats.copilot = { codeAnswers: replies.filter((e) => e.payload.code === true).length, questions: events.filter((e) => e.type === "assistant_msg").length, flaws };
      if (flaws.length) {
        const good = flaws.filter((x) => !x.kept && x.testedAfter).length;
        ctx.measured = { ...ctx.measured, verification: { score: 1 + Math.round((3 * good) / flaws.length), evidence: `${flaws.filter((x) => !x.kept).length} of ${flaws.length} planted copilot flaw(s) caught; tests run after ${flaws.filter((x) => x.testedAfter).length}.` } };
        // An accepted flaw that fails the hidden tests earns no correctness credit.
        if (flaws.some((x) => x.kept) && ctx.coding?.best?.status !== "accepted") ctx.measured = { ...ctx.measured, correctness: { score: 1, evidence: "Kept a planted copilot flaw and the hidden tests fail." } };
      }
      facts = [facts ?? "", `Copilot round: ${ctx.formats.copilot.codeAnswers} code answer(s); planted flaws: ${flaws.length ? flaws.map((x) => `${x.kind} (${x.kept ? "kept" : "caught"})`).join(", ") : "none emitted"}.`].filter(Boolean).join("\n");
    }
    // Write-the-tests round: score = planted bugs caught by the candidate's valid tests (computed on our code only).
    if (iv.kind === "test_writing" && fmt?.slug) {
      const pr = PROBLEMS.find((x) => x.slug === fmt.slug);
      if (pr) {
        const r = scoreTests(pr, String((iv.workspace as { tests?: string } | null)?.tests ?? ""));
        ctx.formats.tw = { problem: { slug: pr.slug, title: pr.title }, valid: r.valid, invalid: r.invalid, caught: r.caught, total: r.total, mutants: r.mutants.map(({ id, label, caught, explain }) => ({ id, label, caught, explain })) };
        ctx.measured = { coverage: { score: 1 + Math.round((3 * r.caught) / Math.max(1, r.total)), evidence: `Your ${r.valid} valid test(s) caught ${r.caught} of ${r.total} planted bugs.` } };
        ctx.coding = { best: r.valid ? { status: r.caught === r.total ? "accepted" : "wrong_answer", passed: r.caught, total: r.total, regularAllPassed: r.caught === r.total } : null, examplesPassed: r.valid > 0 };
        facts = [`Write-the-tests round for "${pr.title}": ${r.valid} valid test(s), ${r.invalid} invalid; caught ${r.caught}/${r.total} planted bugs.`, `Tests written:\n${String((iv.workspace as { tests?: string } | null)?.tests ?? "").slice(0, 3000)}`].join("\n");
      }
    }
    if (iv.kind === "hld") {
      const phaseEvents = (await loadEvents(supabase, id)).filter((e) => e.type === "phase");
      const c = iv.design_case ? CASE_BY_SLUG[iv.design_case] : undefined;
      const curveball = phaseEvents.map((e) => e.payload.curveball).find((x): x is string => typeof x === "string");
      const reached = [...new Set(["requirements", ...phaseEvents.map((e) => String(e.payload.to))])];
      ctx.design = {
        ...(c ? { case: { slug: c.slug, title: c.title } } : {}),
        checklist: c?.checklist ?? [], ...(curveball ? { curveball } : {}),
        phasesReached: reached.map((p) => DESIGN_PHASE_LABELS[p as DesignPhase] ?? p),
      };
      facts = [
        c ? `Design case: ${c.title} — ${c.prompt}` : "",
        `Phases reached (moved on by the server's timer or by the interviewer): ${ctx.design.phasesReached.join(" → ")}.`,
        curveball ? `Curveball given in the curveball phase: ${curveball}` : "The curveball phase was not reached.",
      ].filter(Boolean).join("\n");
    }
    const mcCtx = mcContextFor(iv);
    if (mcCtx) {
      const mws = iv.workspace as McWorkspace | null;
      const files = mws?.files ?? {};
      const lang = mws?.language ?? "java";
      const [{ data: subs }, events] = await Promise.all([
        supabase.from("submissions").select("results, created_at").eq("interview_id", id).order("created_at"),
        loadEvents(supabase, id),
      ]);
      const last = subs?.at(-1)?.results as { status?: string; core?: { passed: number; total: number }; ext?: { passed: number; total: number }; revealed?: boolean } | undefined;
      const snap = iv.mc_snapshot as { files?: Record<string, string>; atMin?: number } | null;
      const diff = snap?.files ? extensionDiff(snap.files, files) : null;
      const sf = staticFacts(files, lang, { concurrency: mcCtx.problem.concurrency });
      const completeness = completenessScore(last?.core ?? null);
      const extensibility = extensibilityScore(last?.revealed ? last.ext ?? null : null, diff);
      const report: McReport = {
        problem: { slug: mcCtx.problem.slug, title: mcCtx.problem.title }, language: lang, submits: subs?.length ?? 0,
        tests: last?.core ? { core: last.core, ext: last.ext ?? { passed: 0, total: 0 }, revealed: Boolean(last.revealed) } : null,
        revealedAtMin: snap?.atMin ?? null, diff, facts: sf,
        files: Object.fromEntries(Object.entries(files).map(([n, s]) => [n, s.slice(0, 20_000)])),
      };
      ctx.mc = { completeness, extensibility, exclude: mcCtx.problem.concurrency ? [] : ["concurrency"], report };
      ctx.coding = { best: last?.core ? { status: last.status === "accepted" ? "accepted" : "wrong_answer", passed: last.core.passed, total: last.core.total, regularAllPassed: last.core.passed === last.core.total } : null, examplesPassed: events.some((e) => e.type === "remote_run") };
      ctx.code = { language: lang, source: filesAsText(files, 12_000) };
      facts = [
          `Machine coding problem: ${mcCtx.problem.title}${mcCtx.problem.concurrency ? " (concurrency matters for this problem)" : ""}.`,
          `Hidden tests on the final submit: ${completeness.evidence} ${extensibility.evidence}`,
          snap ? `The new requirement ("${mcCtx.problem.extension.title}") was revealed at minute ${snap.atMin ?? "?"}.` : "The new requirement was never revealed (the build ended first).",
          ...describeFacts(sf, mcCtx.problem.concurrency),
          "Completeness and extensibility are measured from the tests and the diff; do NOT score them. Score the other categories from the code and the review conversation.",
      ].join("\n");
    }
    ctx.fundamentals = await fundamentalsPromptFor(iv);
    // Finishing a round on a lab case counts as attempting it (unlocks the case's reference answer).
    if (iv.design_case && (iv.kind === "hld" || iv.kind === "lld")) {
      await supabase.from("user_progress").upsert({ user_id: user.id, item_type: iv.kind, item_slug: iv.design_case, status: "started", updated_at: new Date().toISOString() }, { onConflict: "user_id,item_type,item_slug", ignoreDuplicates: true });
    }
    ctx.facts = facts;
    ctx.onStage = stage;
    stage("Scoring each rubric category against your transcript");
    const report = await evaluateInterview(iv, turns, ctx);
    // Facts from code: complexity (stated vs reference vs the timed worst case), references from verified content
    // only, and drills that must resolve to real items in the bank.
    const answers = turns.filter((t) => t.role === "candidate").map((t) => t.content);
    if (dsa && report.dsa) {
      const subsAll = report.dsa.submissions;
      const worst = subsAll.some((s) => s.status === "time_limit") && !subsAll.some((s) => s.status === "accepted") ? "too_slow" : STRESS[dsa.problem.slug] && subsAll.some((s) => s.status === "accepted") ? "passed" : "not_run";
      report.complexity = complexityCheck(answers, dsa.solution.optimal.time, worst);
      report.references = [{ title: `Reference approach — ${dsa.problem.title}`, text: `${dsa.solution.optimal.idea} Time ${dsa.solution.optimal.time}, space ${dsa.solution.optimal.space}. Brute force: ${dsa.solution.brute.idea} (${dsa.solution.brute.time}).`, source: "Problem bank — the reference solution passes every hidden test" }];
    }
    if (report.fundamentals) {
      report.references = report.fundamentals.items.filter((x) => x.asked).flatMap((x) => { const e = EXPLAIN_BY_ID[x.id]; const l = e ? LESSON_BY_SLUG[e.lesson] : undefined; return l ? [{ title: x.q, text: l.answer30, source: `Lesson: ${l.title}` }] : []; });
    }
    const bank = [
      ...PROBLEMS.map((p) => ({ title: p.title, href: `/dsa/${p.slug}`, kind: "dsa" })),
      ...LESSONS.map((l) => ({ title: l.title, href: `/fundamentals/learn/${l.slug}`, kind: "lesson" })),
      ...PRIMERS.map((p) => ({ title: p.title, href: `/system-design/primers/${p.slug}`, kind: "system_design" })),
    ];
    const fallback = [
      ...(report.dsa?.next ?? []).map((p) => ({ title: `Practise ${p.title}`, how: "Solve it as a timed round, then compare with the reference approach.", minutes: 30, kind: "dsa", href: `/dsa/${p.slug}` })),
      { title: "Repeat this round type", how: "Run the same kind of mock again and apply the one-thing fix from this report.", minutes: 30, kind: "mock", href: "/interview/new" },
    ];
    const valid = validateDrills(report.drills.map((d) => ({ title: d.title, how: d.how, minutes: d.minutes, kind: d.kind })), bank, fallback);
    report.drills = valid.map((d) => ({ title: d.title, how: d.how, minutes: d.minutes, kind: d.kind as typeof report.drills[number]["kind"], href: d.href }));
    report.priorities = report.drills.map((d) => ({ topic: d.title, why: report.oneThing ? `Your weakest area was ${report.oneThing.name.toLowerCase()}.` : "", action: d.how, kind: d.kind, href: (d as { href?: string }).href }));
    // CS fundamentals: every missed key point of a question that was asked becomes a revision card.
    if (report.fundamentals) {
      const misses = report.fundamentals.items.filter((x) => x.asked).flatMap((x) => x.missed.map((m) => ({ user_id: user.id, front: x.q, back: m.point, topic: "CS fundamentals" })));
      if (misses.length) {
        const { data: existing } = await supabase.from("flashcards").select("back").eq("topic", "CS fundamentals").limit(1000);
        const have = new Set((existing ?? []).map((x) => x.back));
        const fresh = misses.filter((c) => !have.has(c.back));
        if (fresh.length) await supabase.from("flashcards").insert(fresh);
      }
    }
    stage("Checking quotes and computing the verdict");
    // Paste detection in typed answers (any round): flagged for the candidate, never scored.
    const answerPastes = (await loadEvents(supabase, id)).filter((e) => e.type === "paste" && e.payload.where === "answer");
    if (answerPastes.length) report.integrity = { pastedAnswers: answerPastes.length, pastedChars: answerPastes.reduce((s, e) => s + (Number(e.payload.chars) || 0), 0) };
    if (dsaReport) report.dsa = dsaReport;
    await recordUsage(supabase, user.id, "interview_report", report.provider, report.model);
    const done = await own()
      .update({ status: "completed", report, overall_score: report.overall })
      .eq("id", id).eq("user_id", user.id).eq("status", "evaluating");
    if (done.error) throw new Error("save failed");
    stage("Adding your drills to the study plan");

    // Feed the study plan: each priority becomes a dated task with the reason attached.
    if (report.priorities.length) {
      let { data: plan } = await supabase.from("study_plans").select("id").eq("is_active", true).limit(1).maybeSingle();
      if (!plan) {
        plan = (await supabase.from("study_plans").insert({ user_id: user.id, inputs: { source: "interview", interview_id: id } }).select("id").single()).data;
      }
      if (plan) {
        // Due dates are IST calendar days (the server runs in UTC).
        await admin.from("study_tasks").insert(report.priorities.map((p, i) => ({
          source: "report",
          plan_id: plan!.id, user_id: user.id, kind: p.kind,
          due_date: dayKey(new Date(Date.now() + i * 86_400_000)),
          title: `${p.topic}: ${p.action}`.slice(0, 300),
          reason: `From your ${new Date(iv.started_at).toLocaleDateString("en-IN")} mock interview — ${p.why}`.slice(0, 500),
          link: (p as { href?: string }).href ?? `/interview/${id}/report`, minutes: 30,
        })));
      }
    }
    return { code: 200, body: { status: "completed" } };
  } catch (e) {
    console.error("[interview-complete]", e instanceof Error ? e.message : e);
    await own().update({ status: "evaluation_failed" }).eq("id", id).eq("user_id", user.id).eq("status", "evaluating");
    const message = e instanceof AIUnavailableError ? e.message : "Report generation failed. Your transcript is saved — you can retry.";
    return { code: 503, body: { status: "evaluation_failed", error: message } };
  }
  };

  if (!wantsStream) {
    const r = await build(() => {});
    return NextResponse.json(r.body, { status: r.code });
  }
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => controller.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      const r = await build((s) => send("stage", { stage: s }));
      send("done", r.body);
      controller.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" } });
}
