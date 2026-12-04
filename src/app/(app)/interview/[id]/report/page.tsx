import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, AlertTriangle, XCircle, CircleDashed, Target, Dumbbell, Gavel, Timer, Bug, Sparkles, Gauge, Paintbrush, ShieldAlert } from "lucide-react";
import { Card, Badge } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";
import { requireUser } from "@/lib/supabase/server";
import { loadInterview } from "@/lib/interview/server";
import { KINDS, PERSONAS } from "@/lib/interview/config";
import type { DsaReport, DesignReport, McReport, FundamentalsReport, DebugReport, TwReport, PairReport, CopilotReport } from "@/lib/interview/engine";
import { honestTrend, type Scorecard } from "@/lib/interview/quality";
import { FeedbackAccurate } from "@/components/debrief/feedback-accurate";
import { existingLinesChanged } from "@/lib/mc/scoring";
import { toView, type ViewReport, type ViewCategory } from "@/lib/interview/report-view";
import { fmtClock, type CodeNote, type NoteKind } from "@/lib/interview/metrics";
import type { Level } from "@/lib/interview/verdict";
import { cn } from "@/lib/utils";
import { DIFF_MULT } from "@/lib/progress/xp";
import { harder } from "@/lib/interview/suggest";
import { InterviewRating } from "@/components/interview/rating";
import { Repeat, ArrowUpRight, Shuffle } from "lucide-react";

export const metadata: Metadata = { title: "Interview report" };

const LEVEL_TONE: Record<Level, { text: string; ring: string; badge: "danger" | "warning" | "info" | "success" }> = {
  no_hire: { text: "text-danger", ring: "border-danger/40", badge: "danger" },
  lean_no: { text: "text-warning", ring: "border-warning/40", badge: "warning" },
  lean_hire: { text: "text-info", ring: "border-info/40", badge: "info" },
  hire: { text: "text-success", ring: "border-success/40", badge: "success" },
  strong_hire: { text: "text-success", ring: "border-success/60", badge: "success" },
};

function List({ items, icon: Icon, tone }: { items: string[]; icon: typeof CheckCircle2; tone: string }) {
  if (!items.length) return null;
  return (
    <ul className="space-y-1.5">
      {items.map((x, i) => (
        <li key={i} className="flex gap-2 text-sm"><Icon className={`mt-0.5 size-4 shrink-0 ${tone}`} aria-hidden /><span>{x}</span></li>
      ))}
    </ul>
  );
}

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const iv = await loadInterview(supabase, id);
  if (!iv) notFound();
  if (iv.status !== "completed" || !iv.report) redirect(`/interview/${id}`);
  const r = toView(iv.report);

  // Compare only with a previous report on the same scale (v1 used 1–5, v2 uses 1–4) and rubric (e.g. HLD v2).
  const { data: previous } = await supabase.from("mock_interviews")
    .select("id, overall_score, started_at, version:report->>version, rubric:report->>rubric").eq("kind", iv.kind).eq("difficulty", iv.difficulty).eq("status", "completed")
    .lt("started_at", iv.started_at).order("started_at", { ascending: false }).limit(10);
  // Honest trend: only against the average of 3+ earlier rounds of the same type, difficulty, scale and rubric.
  const comparable = ((previous ?? []) as { id: string; overall_score: number | null; version: string | null; rubric: string | null }[])
    .filter((x) => String(x.version ?? "1") === String(r.version) && (x.rubric ?? null) === (r.rubric ?? null));
  const trend = honestTrend(r.overall, comparable.map((x) => (x.overall_score == null ? null : Number(x.overall_score))));
  const { data: fb } = await supabase.from("report_feedback").select("accurate").eq("interview_id", id).maybeSingle();
  const xpEarned = r.overall != null && r.communication.answers >= 3 ? Math.round(r.overall * (DIFF_MULT[iv.difficulty] ?? 1)) : 0;
  const base = `/interview/new?kind=${iv.kind}&persona=${iv.persona}${iv.resume_id ? `&resume=${iv.resume_id}` : ""}`;
  const again = `${base}&difficulty=${iv.difficulty}${r.dsa ? `&problem=${r.dsa.problem.slug}` : ""}`;
  const harderDiff = harder(iv.difficulty);
  const harderProblem = r.dsa?.next?.find((n) => ["easy", "medium", "hard"].indexOf(n.difficulty) > ["easy", "medium", "hard"].indexOf(r.dsa!.problem.difficulty)) ?? r.dsa?.next?.[0];
  const nextHarder = `${base}&difficulty=${harderDiff}${harderProblem ? `&problem=${harderProblem.slug}` : ""}`;
  const { data: kindsDone } = await supabase.from("mock_interviews").select("kind").eq("status", "completed").limit(500);
  const doneKinds = new Set((kindsDone ?? []).map((k) => k.kind));
  const otherKind = (["dsa", "behavioral", "hld", "fundamentals", "project", "lld", "resume_screen", "hr"] as const).find((k) => k !== iv.kind && !doneKinds.has(k)) ?? (iv.kind === "dsa" ? "behavioral" : "dsa");

  return (
    <article className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/interview" className="text-sm text-muted hover:text-text">← Interviews</Link>
          {iv.loop_id && <Link href={`/loops/${iv.loop_id}`} className="ml-3 text-sm font-medium text-accent hover:underline" data-testid="back-to-loop">Continue your loop →</Link>}
          <h1 className="mt-1 page-title">{KINDS[iv.kind]?.name}{r.dsa ? ` · ${r.dsa.problem.title}` : ""} — report</h1>
          <p className="text-sm text-muted">
            {PERSONAS[iv.persona]?.name} · {iv.difficulty} · {iv.mode} · {new Date(iv.started_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
            {xpEarned > 0 && <> · <Link href="/progress" className="text-success underline-offset-2 hover:underline">+{xpEarned} XP</Link></>}
          </p>
        </div>
        <Link href={again} className={buttonClasses("primary", "sm")}>{r.dsa ? "Retry this problem" : "Practise this round again"}</Link>
      </header>

      <section className="grid gap-4 lg:grid-cols-3">
        <VerdictCard r={r} trend={trend} kindName={KINDS[iv.kind]?.name ?? ""} />
        <Card className="lg:col-span-2">
          <h2 className="font-medium">Summary</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-6">{r.summary}</p>
          {r.verdict && (
            <details className="mt-4 rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
              <summary className="cursor-pointer font-medium"><Gavel className="mr-1.5 inline size-4 text-muted" aria-hidden />How the verdict was decided</summary>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">{r.verdict.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
              <p className="mt-2 text-xs text-muted">Fixed rules, the same for everyone: weighted mean of the rubric (core categories count double) → ≥3.5 Strong Hire · ≥3.0 Hire · ≥2.5 Lean Hire · ≥2.0 Lean No · below that No Hire; caps can only lower it.</p>
            </details>
          )}
        </Card>
      </section>

      {r.scorecard && <ScorecardSection s={r.scorecard} audit={r.audit ?? []} fluffCut={r.fluffCut ?? 0} />}
      {r.auditSkipped && <p role="note" className="text-sm text-muted">The second check of these scores didn&apos;t run because the AI was busy, so they may be slightly high.</p>}
      <FeedbackAccurate id={id} initial={(fb?.accurate as "yes" | "partly" | "no" | undefined) ?? null} />
      {r.complexity && (
        <Card className="text-sm" data-testid="complexity-check"><h2 className="font-medium">Complexity check</h2><p className="mt-1">{r.complexity.verdict}</p><p className="mt-1 text-xs text-muted">From your own words, the reference solution and the timed worst-case test — not the AI.</p></Card>
      )}
      {r.references && r.references.length > 0 && (
        <section aria-labelledby="ref-h" className="space-y-2" data-testid="references">
          <h2 id="ref-h" className="section-title">Reference answers</h2>
          <div className="grid gap-3 md:grid-cols-2">{r.references.map((x, i) => <Card key={i} className="space-y-1 text-sm"><p className="font-medium">{x.title}</p><p className="leading-6">{x.text}</p><p className="text-xs text-muted">{x.source}</p></Card>)}</div>
        </section>
      )}
      {(r.oneThing || r.drills.length > 0) && (
        <section className="grid gap-4 lg:grid-cols-2">
          {r.oneThing && (
            <Card className="border-primary/40">
              <h2 className="flex items-center gap-2 font-medium"><Target className="size-4 text-primary" aria-hidden />The one thing to fix</h2>
              <p className="mt-1 text-xs text-muted">Your lowest-scored area: {r.oneThing.name} ({r.oneThing.score}/4)</p>
              <p className="mt-3 text-sm leading-6">{r.oneThing.fix}</p>
            </Card>
          )}
          {r.drills.length > 0 && (
            <Card>
              <h2 className="flex items-center gap-2 font-medium"><Dumbbell className="size-4 text-accent" aria-hidden />Drills</h2>
              <ol className="mt-3 space-y-3 text-sm">
                {r.drills.map((d, i) => (
                  <li key={i}>
                    {(d as { href?: string }).href ? <Link href={(d as { href?: string }).href!} className="font-medium text-accent hover:underline">{i + 1}. {d.title}</Link> : <span className="font-medium">{i + 1}. {d.title}</span>} <span className="text-xs text-muted">· {d.minutes} min</span>
                    <span className="block text-muted">{d.how}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-xs text-muted">Added to your study plan as dated tasks.</p>
            </Card>
          )}
        </section>
      )}

      {r.metrics && <MetricsStrip r={r} />}
      {r.integrity && r.integrity.pastedAnswers > 0 && (
        <Card className="flex gap-3 border-warning/40 text-sm" data-testid="paste-flag">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <p><span className="font-medium">Pasted text detected:</span> {r.integrity.pastedAnswers} answer{r.integrity.pastedAnswers === 1 ? "" : "s"} included pasted text ({r.integrity.pastedChars.toLocaleString("en-IN")} characters). In a real interview you&apos;d answer in your own words — practise saying it, not reading it. This flag doesn&apos;t change your scores.</p>
        </Card>
      )}

      {r.dsa && <DsaSection d={r.dsa} code={r.code} />}
      {r.design && <DesignSection d={r.design} />}
      {r.mc && <McSection m={r.mc} />}
      {r.fundamentals && <FundamentalsSection f={r.fundamentals} />}
      {r.pair && <PairSection p={r.pair} />}
      {r.debug && <DebugSection d={r.debug} />}
      {r.tw && <TwSection t={r.tw} />}
      {r.copilot && <CopilotSection c={r.copilot} />}
      {!r.dsa && !r.mc && r.code && (
        <section aria-labelledby="code-h" className="space-y-3">
          <h2 id="code-h" className="section-title">Your final code</h2>
          <AnnotatedCode code={r.code} />
        </section>
      )}

      <section aria-labelledby="rubric-h">
        <h2 id="rubric-h" className="mb-3 section-title">Rubric</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {r.categories.map((c) => <RubricCard key={c.id} c={c} scale={r.scale} />)}
        </div>
        <p className="mt-3 text-xs text-muted">{r.methodology}{r.evidence_dropped > 0 ? ` ${r.evidence_dropped} quote(s) the evaluator cited couldn't be found in your transcript and were discarded.` : ""}</p>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <Card><h2 className="mb-3 font-medium">Strengths</h2><List items={r.strengths} icon={CheckCircle2} tone="text-success" /></Card>
        <Card><h2 className="mb-3 font-medium">Weaknesses</h2><List items={r.weaknesses} icon={AlertTriangle} tone="text-warning" /></Card>
        <Card><h2 className="mb-3 font-medium">Important mistakes</h2>{r.mistakes.length ? <List items={r.mistakes} icon={XCircle} tone="text-danger" /> : <p className="text-sm text-muted">None identified.</p>}</Card>
      </section>

      <section className={cn("grid gap-4", r.version === 1 && "lg:grid-cols-2")}>
        <Card>
          <h2 className="font-medium">Communication</h2>
          <dl className="mt-3 grid grid-cols-3 gap-3 text-center">
            <div><dt className="text-xs text-muted">Answers</dt><dd className="text-xl font-semibold tabular-nums">{r.communication.answers}</dd></div>
            <div><dt className="text-xs text-muted">Avg words / answer</dt><dd className="text-xl font-semibold tabular-nums">{r.communication.avgWordsPerAnswer}</dd></div>
            <div><dt className="text-xs text-muted">Fillers / 100 words</dt><dd className="text-xl font-semibold tabular-nums">{r.communication.fillerPer100Words}</dd></div>
          </dl>
          {r.communication.fillers.length > 0 && <p className="mt-3 text-xs text-muted">Most frequent: {r.communication.fillers.map((f) => `“${f.word}” ×${f.count}`).join(", ")}</p>}
          {r.communication.comment && <p className="mt-3 text-sm">{r.communication.comment}</p>}
          <p className="mt-3 text-xs text-muted">Counts come directly from your transcript. Accent and voice are never assessed.</p>
          {r.missed_concepts.length > 0 && (
            <div className="mt-4"><p className="text-xs font-medium text-muted">Missed concepts</p><div className="mt-1.5 flex flex-wrap gap-1.5">{r.missed_concepts.map((c) => <Badge key={c}>{c}</Badge>)}</div></div>
          )}
        </Card>
        {r.version === 1 && (
          <Card>
            <h2 className="font-medium">Next priorities</h2>
            {r.priorities.length ? (
              <ol className="mt-3 space-y-3 text-sm">
                {r.priorities.map((p, i) => (
                  <li key={i}><span className="font-medium">{i + 1}. {p.topic}</span><span className="block text-muted">{p.why}</span><span className="block">→ {p.action}</span></li>
                ))}
              </ol>
            ) : <p className="mt-3 text-sm text-muted">No specific priorities identified.</p>}
          </Card>
        )}
      </section>

      <section aria-labelledby="qa-h">
        <h2 id="qa-h" className="mb-3 section-title">Question-by-question feedback</h2>
        <ol className="space-y-3">
          {r.questions.map((q) => (
            <li key={q.index}>
              <details className="rounded-xl border border-border bg-surface p-4">
                <summary className="cursor-pointer list-none">
                  <span className="text-xs font-medium text-muted">Question {q.index + 1}</span>
                  <span className="mt-1 block text-sm font-medium">{q.question}</span>
                </summary>
                <div className="mt-4 space-y-4 text-sm">
                  <div><p className="text-xs font-medium text-muted">Your answer</p><p className="mt-1 whitespace-pre-wrap rounded-lg bg-surface-2 p-3">{q.answer}</p>
                    {q.code && !r.dsa && <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-surface-2 p-3 font-mono text-xs">{q.code}</pre>}</div>
                  <div className="grid gap-4 md:grid-cols-2">
                    {q.correct.length > 0 && <div><p className="mb-1.5 text-xs font-medium text-success">Correct</p><List items={q.correct} icon={CheckCircle2} tone="text-success" /></div>}
                    {q.incomplete.length > 0 && <div><p className="mb-1.5 text-xs font-medium text-warning">Incomplete</p><List items={q.incomplete} icon={CircleDashed} tone="text-warning" /></div>}
                    {q.incorrect.length > 0 && <div><p className="mb-1.5 text-xs font-medium text-danger">Technically incorrect</p><List items={q.incorrect} icon={XCircle} tone="text-danger" /></div>}
                    {q.missing.length > 0 && <div><p className="mb-1.5 text-xs font-medium text-muted">Missing</p><List items={q.missing} icon={AlertTriangle} tone="text-muted" /></div>}
                  </div>
                  {q.strong_answer && !r.scorecard && <div><p className="text-xs font-medium text-muted">What a strong answer covers</p><p className="mt-1 whitespace-pre-line">{q.strong_answer}</p></div>}
                  {q.better_structure && <div><p className="text-xs font-medium text-muted">Better structure</p><p className="mt-1 whitespace-pre-line">{q.better_structure}</p></div>}
                  {q.study.length > 0 && <div className="flex flex-wrap items-center gap-1.5"><span className="text-xs font-medium text-muted">Study:</span>{q.study.map((s) => <Badge key={s} tone="accent">{s}</Badge>)}</div>}
                  {q.follow_ups.length > 0 && <div><p className="text-xs font-medium text-muted">Likely follow-ups</p><ul className="mt-1 list-disc space-y-1 pl-5">{q.follow_ups.map((f, i) => <li key={i}>{f}</li>)}</ul></div>}
                </div>
              </details>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="next-h" className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 id="next-h" className="font-medium">What next</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={again} className={buttonClasses("secondary", "sm")}><Repeat className="size-4" aria-hidden />Retry{r.dsa ? " this problem" : " this round"}</Link>
            {harderDiff !== iv.difficulty && <Link href={nextHarder} className={buttonClasses("primary", "sm")} data-testid="next-harder"><ArrowUpRight className="size-4" aria-hidden />Next harder ({harderDiff}{harderProblem && r.dsa ? ` · ${harderProblem.title}` : ""})</Link>}
            <Link href={`/interview/new?kind=${otherKind}`} className={buttonClasses("secondary", "sm")}><Shuffle className="size-4" aria-hidden />Different round: {KINDS[otherKind]?.name}</Link>
          </div>
          <p className="mt-3 text-xs text-muted">The setup opens with these choices filled in; you can change anything before starting.</p>
        </Card>
        <Card><InterviewRating id={iv.id} initial={iv.user_rating} initialNote={iv.rating_note} /></Card>
      </section>
      <p className="text-xs text-muted">Evaluated by {r.provider} · {r.model}. AI feedback can be wrong — verify technical points against official documentation.</p>
    </article>
  );
}

function VerdictCard({ r, trend, kindName }: { r: ViewReport; trend: ReturnType<typeof honestTrend>; kindName: string }) {
  const v = r.verdict;
  const tone = v?.level ? LEVEL_TONE[v.level] : null;
  return (
    <Card className={cn("flex flex-col items-center justify-center text-center", tone?.ring)} data-testid="verdict">
      {v ? (
        <>
          <p className="text-xs uppercase tracking-wider text-muted">Mock verdict</p>
          <p className={cn("mt-1 text-3xl font-semibold", tone?.text ?? "text-muted")}>{v.label}</p>
          {v.level && <p className="mt-1 text-sm text-muted"><span className="font-mono text-lg tabular-nums text-text">{r.overall}</span>/100 · rubric {v.mean?.toFixed(2)}/4</p>}
          {!v.level && <p className="mt-2 text-xs text-muted">{v.steps[0]}</p>}
        </>
      ) : (
        <>
          <p className="text-sm text-muted">Overall</p>
          {r.overall == null ? <p className="mt-2 text-sm text-muted">Not enough evidence to score</p>
            : <p className="mt-1 text-5xl font-semibold tabular-nums">{r.overall}<span className="text-xl text-muted">/100</span></p>}
        </>
      )}
      {trend.delta !== null ? (
        <p className={`mt-2 text-sm ${trend.delta >= 0 ? "text-success" : "text-danger"}`} data-testid="trend">
          {trend.delta >= 0 ? "+" : ""}{trend.delta} vs your average over the last {trend.n} {kindName.toLowerCase()} rounds at this difficulty
        </p>
      ) : r.overall != null && <p className="mt-2 text-[11px] text-muted" data-testid="trend">{trend.reason}</p>}
      {v && <p className="mt-3 text-[11px] leading-4 text-muted">One interviewer&apos;s view on our practice rubric, not a prediction. Real decisions weigh every round and are made by a committee, hiring manager or bar raiser.</p>}
    </Card>
  );
}

function MetricsStrip({ r }: { r: ViewReport }) {
  const m = r.metrics!;
  const items: [string, string, string?][] = [
    ["Duration", `${m.durationMin} min`],
    ["Your share of the talk", `${m.talkShare}%`, "Your words as a share of all words in the interview."],
    ["Median time to reply", m.medianReplySec == null ? "—" : `${m.medianReplySec} s`, "From the interviewer's message to your reply, including typing or speaking time."],
    ["Questions you asked", String(m.questionsAsked)],
  ];
  if (m.coding) {
    items.push(
      ["First run", m.coding.firstRunMin == null ? "never" : `${m.coding.firstRunMin} min`],
      ["Accepted at", m.coding.acceptedMin == null ? "not accepted" : `${m.coding.acceptedMin} min`],
      ["Runs · submits", `${m.coding.runs} · ${m.coding.submissions}`],
    );
    if (m.coding.runsBeforeAccepted != null) items.push(["Runs before accepted", String(m.coding.runsBeforeAccepted)]);
  }
  return (
    <section aria-labelledby="metrics-h">
      <h2 id="metrics-h" className="mb-3 flex items-center gap-2 section-title"><Timer className="size-4 text-muted" aria-hidden />Measured, not judged</h2>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map(([label, value, hint]) => (
          <Card key={label} className="p-4" title={hint}>
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="mt-1 font-semibold tabular-nums">{value}</dd>
          </Card>
        ))}
      </dl>
    </section>
  );
}

function RubricCard({ c, scale }: { c: ViewCategory; scale: 4 | 5 }) {
  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="flex flex-wrap items-center gap-1.5 font-medium">
            {c.name}
            {c.core && <Badge tone="accent">core</Badge>}
            {c.source === "judge" && <Badge tone="info">from the judge</Badge>}
          </h3>
          <p className="text-xs text-muted">{c.desc}</p>
        </div>
        {c.score == null ? <Badge>No evidence</Badge> : <span className="font-mono text-lg tabular-nums">{c.score}<span className="text-sm text-muted">/{scale}</span></span>}
      </div>
      {c.score != null && (
        <div className="mt-3 flex gap-1" aria-hidden>{Array.from({ length: scale }, (_, i) => i + 1).map((n) => <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= c.score! ? "bg-accent" : "bg-surface-2"}`} />)}</div>
      )}
      {c.anchor && <p className="mt-3 text-sm"><span className="font-medium">{c.score} means:</span> {c.anchor}</p>}
      {c.comment && <p className="mt-2 text-sm text-muted">{c.comment}</p>}
      {c.evidence.length > 0 && (
        <ul className="mt-3 space-y-1">
          {c.evidence.map((q, i) => (
            <li key={i} className="flex gap-2 border-l-2 border-border pl-3 text-xs text-muted">
              {q.at != null && <span className="shrink-0 font-mono not-italic text-accent" title="When you said it">{fmtClock(q.at)}</span>}
              {q.kind === "board" && <span className="shrink-0 rounded bg-surface-2 px-1 not-italic" title="An element on your whiteboard">board</span>}
              <span className={c.source === "judge" || q.kind === "board" ? "font-mono" : "italic"}>{c.source === "judge" || q.kind === "board" ? q.text : <>&ldquo;{q.text}&rdquo;</>}</span>
            </li>
          ))}
        </ul>
      )}
      {c.fix && <p className="mt-3 text-sm"><span className="font-medium text-primary">Next time:</span> {c.fix}</p>}
      {c.anchors && (
        <details className="mt-3 text-xs text-muted">
          <summary className="cursor-pointer">What each score means</summary>
          <ol className="mt-1 space-y-0.5">{c.anchors.map((a, i) => <li key={i} className={cn(c.score === i + 1 && "text-text")}><span className="font-mono">{i + 1}</span> — {a}</li>)}</ol>
        </details>
      )}
    </Card>
  );
}

const NOTE_META: Record<NoteKind, { label: string; Icon: typeof Bug; cls: string }> = {
  bug: { label: "Bug", Icon: Bug, cls: "text-danger border-danger/50" },
  edge_case: { label: "Edge case", Icon: ShieldAlert, cls: "text-warning border-warning/50" },
  complexity: { label: "Complexity", Icon: Gauge, cls: "text-info border-info/50" },
  style: { label: "Style", Icon: Paintbrush, cls: "text-muted border-border" },
  good: { label: "Good", Icon: Sparkles, cls: "text-success border-success/50" },
};

/** The candidate's final code with the evaluator's notes under the lines they refer to (each note verified to quote that line). */
function AnnotatedCode({ code }: { code: NonNullable<ViewReport["code"]> }) {
  const byLine = new Map<number, CodeNote>(code.notes.map((n) => [n.line, n]));
  const lines = code.source.replace(/\n+$/, "").split("\n");
  return (
    <div className="overflow-hidden rounded-[var(--radius-lg)] border border-border bg-surface">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2 text-xs text-muted">
        <span className="font-medium text-text">{code.language}</span>
        {code.notes.length > 0 ? <span>{code.notes.length} note{code.notes.length === 1 ? "" : "s"}</span> : <span>No line notes</span>}
        {code.dropped > 0 && <span>· {code.dropped} note(s) didn&apos;t match your code and were discarded</span>}
      </div>
      <div className="overflow-x-auto">
        <pre className="min-w-max py-3 font-mono text-xs leading-5" data-testid="annotated-code">
          {lines.map((l, i) => {
            const note = byLine.get(i + 1);
            const meta = note ? NOTE_META[note.kind] : null;
            return (
              <div key={i}>
                <div className={cn("flex", note && "bg-surface-2")}>
                  <span className="w-10 shrink-0 select-none pr-3 text-right text-muted">{i + 1}</span>
                  <span className="pr-4">{l || " "}</span>
                </div>
                {note && meta && (
                  <div className={cn("my-1 ml-10 mr-4 flex max-w-[70ch] gap-1.5 whitespace-normal border-l-2 py-0.5 pl-3 font-sans", meta.cls)}>
                    <meta.Icon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                    <span><span className="font-medium">{meta.label}:</span> <span className="text-text">{note.note}</span></span>
                  </div>
                )}
              </div>
            );
          })}
        </pre>
      </div>
    </div>
  );
}

const SUB_LABEL: Record<string, string> = { accepted: "Accepted", wrong_answer: "Wrong answer", runtime_error: "Runtime error", compile_error: "Compile error", time_limit: "Too slow / time limit", error: "Error" };

/** Objective coding facts: everything here is measured by the platform, not judged by AI. */
function DsaSection({ d, code }: { d: DsaReport; code?: ViewReport["code"] }) {
  const best = d.submissions.find((s) => s.status === "accepted") ?? d.submissions.reduce<DsaReport["submissions"][number] | null>((b, s) => (!b || s.passed / Math.max(1, s.total) > b.passed / Math.max(1, b.total) ? s : b), null);
  const accepted = best?.status === "accepted";
  return (
    <section aria-labelledby="coding-h" className="space-y-3">
      <h2 id="coding-h" className="section-title">Coding — {d.problem.title} <span className="text-sm font-normal capitalize text-muted">({d.problem.difficulty})</span></h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card><p className="text-xs text-muted">Judge result</p><p className={`mt-1 font-semibold ${accepted ? "text-success" : best ? "text-danger" : "text-muted"}`}>{best ? `${SUB_LABEL[best.status] ?? best.status} · ${best.passed}/${best.total}` : "Not submitted"}</p><p className="mt-1 text-xs text-muted">{d.submissions.length} submission{d.submissions.length === 1 ? "" : "s"}</p></Card>
        <Card><p className="text-xs text-muted">Runs on examples</p><p className="mt-1 font-semibold tabular-nums">{d.browserRuns + d.judgeRuns}</p><p className="mt-1 text-xs text-muted">{d.language}</p></Card>
        <Card><p className="text-xs text-muted">Hints used</p><p className="mt-1 font-semibold tabular-nums">{d.hintsUsed}/3</p></Card>
        <Card><p className="text-xs text-muted">Large pastes</p><p className={`mt-1 font-semibold tabular-nums ${d.pastes.length ? "text-warning" : ""}`}>{d.pastes.length}</p>{d.pastes.length > 0 && <p className="mt-1 text-xs text-muted">{d.pastes.map((p) => `${p.chars} chars`).join(", ")} — flagged for honesty; pasting your own code is fine</p>}</Card>
      </div>
      <Card>
        <p className="text-xs text-muted">Phases reached</p>
        <p className="mt-1 text-sm">{d.phasesReached.join(" → ")}</p>
        <p className="mt-4 text-xs text-muted">Optimal approach (revealed after the interview)</p>
        <p className="mt-1 text-sm">{d.optimal.idea} <span className="font-mono text-xs text-muted">time {d.optimal.time} · space {d.optimal.space}</span></p>
        <p className="mt-1 text-xs text-muted">Brute force: {d.brute.idea} ({d.brute.time})</p>
      </Card>
      {code ? (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">Your final code, annotated</h3>
          <AnnotatedCode code={code} />
        </div>
      ) : d.finalCode ? (
        <details className="rounded-[var(--radius-lg)] border border-border bg-surface">
          <summary className="cursor-pointer px-5 py-3 text-sm font-medium">Your final code ({d.language})</summary>
          <pre className="overflow-x-auto border-t border-border p-5 font-mono text-xs leading-5">{d.finalCode}</pre>
        </details>
      ) : null}
      {d.next && d.next.length > 0 && (
        <Card>
          <p className="text-xs text-muted">Practise next (same topics{d.problem.difficulty !== "hard" ? ", a step harder where possible" : ""})</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {d.next.map((n) => (
              <li key={n.slug}><Link href={`/interview/new?kind=dsa&problem=${n.slug}`} className={buttonClasses("secondary", "sm")}>{n.title} <span className="ml-1 text-xs capitalize text-muted">{n.difficulty}</span></Link></li>
            ))}
          </ul>
        </Card>
      )}
    </section>
  );
}

/** System design round: level, checklist coverage from verified evidence, red flags, curveball, final board. */
function DesignSection({ d }: { d: DesignReport }) {
  const cov = d.coverage;
  return (
    <section aria-labelledby="design-h" className="space-y-3" data-testid="design-report">
      <h2 id="design-h" className="section-title">System design{d.case ? ` · ${d.case.title}` : ""}</h2>
      <div className="grid gap-3 md:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-muted">Scored against</p>
          <p className="mt-1 text-lg font-semibold">{d.levelLabel}</p>
          <p className="mt-1 text-xs text-muted">Chosen by the round&apos;s difficulty. The rubric&apos;s anchors are stricter at SDE-2+.</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted">Checklist coverage</p>
          {cov == null ? <p className="mt-1 text-sm text-muted">This round had no case checklist (free-form topic).</p>
            : !cov.assessed ? <p className="mt-1 text-sm text-muted">Not assessed — the evaluator&apos;s coverage step failed, so no score is shown rather than a wrong one.</p>
            : <p className="mt-1 font-mono text-2xl tabular-nums" data-testid="coverage-score">{cov.score}%</p>}
          <p className="mt-1 text-xs text-muted">Weighted share of the must-cover items, counting only items backed by your own words or a whiteboard element.</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted">Phases reached</p>
          <p className="mt-1 text-sm">{d.phasesReached.join(" → ") || "—"}</p>
          {d.curveball && <p className="mt-2 text-xs"><span className="font-medium">Curveball:</span> <span className="text-muted">{d.curveball}</span></p>}
        </Card>
      </div>
      {d.redFlags.length > 0 && (
        <Card className="border-warning/40 p-4" data-testid="red-flags">
          <p className="flex items-center gap-2 font-medium"><AlertTriangle className="size-4 text-warning" aria-hidden />Red flags interviewers look for</p>
          <ul className="mt-2 space-y-1 text-sm">{d.redFlags.map((f) => <li key={f.id}><span className="font-medium">{f.label}.</span> <span className="text-muted">{f.detail}</span></li>)}</ul>
          <p className="mt-2 text-xs text-muted">Detected by fixed rules from your answers, not by the AI.</p>
        </Card>
      )}
      {cov && cov.assessed && (
        <Card className="p-4">
          <p className="font-medium">Must-cover checklist</p>
          <ul className="mt-2 space-y-2 text-sm">
            {cov.items.map((i) => (
              <li key={i.id} className="flex gap-2">
                {i.covered ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-label="Covered" /> : <CircleDashed className="mt-0.5 size-4 shrink-0 text-muted" aria-label="Not covered" />}
                <span>
                  {i.item} <span className="text-xs text-muted">(weight {i.weight})</span>
                  {i.covered && i.evidence && (
                    <span className="mt-0.5 block text-xs text-muted">
                      {i.at != null && <span className="mr-1 font-mono text-accent">{fmtClock(i.at)}</span>}
                      {i.kind === "board" ? <span className="font-mono">board: {i.evidence}</span> : <>&ldquo;{i.evidence}&rdquo;</>}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {cov.dropped > 0 && <p className="mt-2 text-xs text-muted">{cov.dropped} coverage claim(s) cited text that isn&apos;t in your answers or on your board and were discarded.</p>}
        </Card>
      )}
      {d.board && (
        <details className="rounded-[var(--radius-lg)] border border-border bg-surface">
          <summary className="cursor-pointer px-4 py-3 font-medium">Your final whiteboard (as the interviewer read it)</summary>
          <pre className="overflow-auto border-t border-border p-4 font-mono text-xs">{d.board}</pre>
        </details>
      )}
    </section>
  );
}

/** Machine coding: tests, how the new requirement changed the code, and static facts — all measured in code. */
function McSection({ m }: { m: McReport }) {
  const d = m.diff;
  return (
    <section aria-labelledby="mc-h" className="space-y-3" data-testid="mc-report">
      <h2 id="mc-h" className="section-title">Machine coding · {m.problem.title}</h2>
      <div className="grid gap-3 md:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-muted">Hidden tests (final submit)</p>
          {m.tests ? (<>
            <p className="mt-1 font-mono text-2xl tabular-nums" data-testid="mc-core">{m.tests.core.passed}/{m.tests.core.total} <span className="text-sm text-muted">core</span></p>
            <p className="font-mono text-sm tabular-nums">{m.tests.revealed ? `${m.tests.ext.passed}/${m.tests.ext.total} new requirement` : "new requirement: not submitted after the reveal"}</p>
          </>) : <p className="mt-1 text-sm text-muted">Never submitted, so nothing was measured.</p>}
          <p className="mt-1 text-xs text-muted">{m.submits} submit{m.submits === 1 ? "" : "s"} in total.</p>
        </Card>
        <Card className="p-4" data-testid="mc-diff">
          <p className="text-xs text-muted">The new requirement{m.revealedAtMin != null ? ` (revealed at minute ${m.revealedAtMin})` : ""}</p>
          {d ? (<>
            <p className="mt-1 text-sm">{d.filesAdded} file(s) added · {d.filesChanged} changed · {d.filesDeleted} deleted</p>
            <p className="text-sm"><span className="font-mono">{existingLinesChanged(d)}</span> existing line(s) changed · <span className="font-mono">+{d.linesAdded} / −{d.linesRemoved}</span> in total</p>
            {d.perFile.length > 0 && <ul className="mt-2 space-y-0.5 text-xs text-muted">{d.perFile.map((f) => <li key={f.file} className="font-mono">{f.file}: {f.status} +{f.added}/−{f.removed}</li>)}</ul>}
          </>) : <p className="mt-1 text-sm text-muted">Not revealed — the build ended before it.</p>}
        </Card>
        <Card className="p-4 text-sm">
          <p className="text-xs text-muted">Code facts (computed, not judged)</p>
          <p className="mt-1">{m.facts.files} files · {m.facts.types} types ({m.facts.interfaces} interface/abstract) · {m.facts.methods} methods</p>
          {m.facts.longestMethod && <p>Longest method: <span className="font-mono">{m.facts.longestMethod.name}</span> ({m.facts.longestMethod.lines} lines)</p>}
          <p>Repeated blocks: {m.facts.duplicateBlocks}</p>
          {m.facts.unvalidatedPublicMethods.length > 0 && <p className="mt-1 text-xs text-muted">Public methods that never check their inputs: {m.facts.unvalidatedPublicMethods.slice(0, 4).join("; ")}</p>}
          {m.facts.sharedMutableState.length > 0 && <p className="mt-1 text-xs text-warning">Unsynchronised shared state: {m.facts.sharedMutableState.slice(0, 4).join("; ")}</p>}
        </Card>
      </div>
      <details className="rounded-[var(--radius-lg)] border border-border bg-surface">
        <summary className="cursor-pointer px-4 py-3 font-medium">Your final code ({Object.keys(m.files).length} files)</summary>
        <div className="space-y-3 border-t border-border p-4">
          {Object.entries(m.files).map(([name, src]) => (
            <div key={name}><p className="font-mono text-xs text-muted">{name}</p><pre className="mt-1 max-h-80 overflow-auto rounded bg-surface-2 p-3 font-mono text-xs">{src}</pre></div>
          ))}
        </div>
      </details>
    </section>
  );
}

/** CS fundamentals: key points covered per bank question; a point counts only with your own words, verified in code. */
function FundamentalsSection({ f }: { f: FundamentalsReport }) {
  const asked = f.items.filter((x) => x.asked);
  return (
    <section aria-labelledby="fund-h" className="space-y-3" data-testid="fundamentals-report">
      <h2 id="fund-h" className="section-title">Key points</h2>
      <Card className="p-4 text-sm">
        <p><span className="font-mono text-2xl tabular-nums" data-testid="keypoint-coverage">{f.coverage == null ? "—" : `${f.coverage}%`}</span> <span className="text-muted">of the key points across the {asked.length} question{asked.length === 1 ? "" : "s"} you were asked.</span></p>
        <p className="mt-1 text-xs text-muted">A point counts only when you said it — each one is backed by a quote that we check against your answers.{f.dropped > 0 ? ` ${f.dropped} claim(s) didn't match your words and were discarded.` : ""} Missed points were added to your revision deck.</p>
      </Card>
      <div className="grid gap-3 md:grid-cols-2">
        {asked.map((x) => (
          <Card key={x.id} className="space-y-2 p-4 text-sm">
            <p className="font-medium">{x.q}</p>
            <ul className="space-y-1">
              {x.covered.map((c) => <li key={c.id} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-label="Covered" /><span>{c.point}<span className="block text-xs italic text-muted">&ldquo;{c.quote}&rdquo;</span></span></li>)}
              {x.missed.map((m) => <li key={m.id} className="flex gap-2 text-muted"><CircleDashed className="mt-0.5 size-4 shrink-0" aria-label="Missed" />{m.point}</li>)}
            </ul>
          </Card>
        ))}
      </div>
    </section>
  );
}

/** Two-problem round: time split (server timestamps) and each problem's result. */
function PairSection({ p }: { p: PairReport }) {
  const total = Math.max(1, p.problems.reduce((a, x) => a + x.minutes, 0));
  return (
    <section aria-labelledby="pair-h" className="space-y-3" data-testid="pair-report">
      <h2 id="pair-h" className="section-title">Time split</h2>
      <Card className="space-y-3 p-4 text-sm">
        <div className="flex h-3 overflow-hidden rounded-full bg-surface-3" aria-hidden>
          {p.problems.map((x, i) => <span key={x.slug} className={i === 0 ? "bg-accent" : "bg-primary"} style={{ width: `${(100 * x.minutes) / total}%` }} />)}
        </div>
        <ul className="space-y-1.5">
          {p.problems.map((x, i) => (
            <li key={x.slug} className="flex flex-wrap items-center gap-2" data-testid="pair-problem">
              <span className="font-medium">Problem {i + 1}: {x.title}</span>
              <Badge>{x.difficulty}</Badge>
              <span className="font-mono tabular-nums" data-testid="pair-minutes">{x.minutes} min</span>
              <span className="text-muted">· {x.best ? `${x.best.status.replace("_", " ")}, ${x.best.passed}/${x.best.total} tests` : i === 1 && p.switchedAtMin == null ? "never reached" : "never submitted"}</span>
              {x.phasesReached.length > 0 && <span className="text-xs text-muted">· {x.phasesReached.join(" → ")}</span>}
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted">{p.switchedAtMin == null ? "You stayed on the first problem the whole time." : `You moved on at ${p.switchedAtMin} min.`} Measured from the server&apos;s clock, not estimated.</p>
      </Card>
    </section>
  );
}

/** Debugging round: each planted bug — fixed (tests) and explained (your words, verified). */
function DebugSection({ d }: { d: DebugReport }) {
  return (
    <section aria-labelledby="dbg-h" className="space-y-3" data-testid="debug-report">
      <h2 id="dbg-h" className="section-title">Planted bugs</h2>
      <Card className="space-y-2 p-4 text-sm">
        <p><span className="font-mono text-2xl tabular-nums" data-testid="debug-fixed">{d.fixed}/{d.bugs.length}</span> <span className="text-muted">fixed · {d.explained}/{d.bugs.length} explained{d.finalTests ? ` · final submission ${d.finalTests.passed}/${d.finalTests.total} tests` : " · no submission"}</span></p>
        <ul className="space-y-2">
          {d.bugs.map((b) => (
            <li key={b.id} className="rounded-md border border-border p-2">
              <p className="flex flex-wrap items-center gap-2"><Badge tone={b.fixed ? "success" : "danger"}>{b.fixed ? "Fixed" : "Not fixed"}</Badge><Badge tone={b.explained ? "success" : "neutral"}>{b.explained ? "Explained" : "Not explained"}</Badge><span className="font-medium">{b.kind}</span></p>
              <p className="mt-1 text-muted">{b.explain}</p>
              {b.quote && <p className="text-xs italic text-muted">&ldquo;{b.quote}&rdquo;</p>}
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted">A bug counts as fixed when every test that bug breaks passes in your final submission; as explained only when your own words describe it (quote checked).</p>
      </Card>
    </section>
  );
}

/** Write-the-tests round: which planted bugs your tests caught. */
function TwSection({ t }: { t: TwReport }) {
  return (
    <section aria-labelledby="tw-h" className="space-y-3" data-testid="tw-report">
      <h2 id="tw-h" className="section-title">Bug-catching power</h2>
      <Card className="space-y-2 p-4 text-sm">
        <p><span className="font-mono text-2xl tabular-nums" data-testid="tw-caught">{t.caught}/{t.total}</span> <span className="text-muted">planted bugs caught by your {t.valid} valid test{t.valid === 1 ? "" : "s"}{t.invalid ? ` (${t.invalid} invalid line${t.invalid === 1 ? "" : "s"} ignored)` : ""}.</span></p>
        <ul className="space-y-1">
          {t.mutants.map((m) => <li key={m.id} className="flex gap-2"><Badge tone={m.caught ? "success" : "danger"}>{m.caught ? "Caught" : "Missed"}</Badge><span><span className="font-medium">{m.label}:</span> <span className="text-muted">{m.explain}</span></span></li>)}
        </ul>
        <p className="text-xs text-muted">Each planted bug is a small change to a correct solution. A test catches it when the buggy version gives a different answer from your expected output.</p>
      </Card>
    </section>
  );
}

/** DSA with a copilot: the planted flaws, and whether you caught them. */
function CopilotSection({ c }: { c: CopilotReport }) {
  return (
    <section aria-labelledby="cp-h" className="space-y-3" data-testid="copilot-report">
      <h2 id="cp-h" className="section-title">Copilot flaws</h2>
      <Card className="space-y-2 p-4 text-sm">
        <p className="text-muted">{c.questions} question(s) to the copilot · {c.codeAnswers} code answer(s) · {c.flaws.length} contained a planted flaw.</p>
        {c.flaws.length === 0 ? <p className="text-muted">No flawed answer was given this time (the copilot never plants one in its first code answer).</p> : (
          <ul className="space-y-2">
            {c.flaws.map((f, i) => (
              <li key={i} className="rounded-md border border-border p-2" data-testid="copilot-flaw">
                <p className="flex flex-wrap items-center gap-2"><Badge tone={f.kept ? "danger" : "success"}>{f.kept ? "You kept it" : "Caught"}</Badge><Badge tone={f.testedAfter ? "success" : "warning"}>{f.testedAfter ? "Tested after" : "Not tested after"}</Badge><span className="font-medium">{f.kind}</span><span className="text-xs text-muted">at {f.atMin} min</span></p>
                <p className="mt-1 text-muted">{f.explain}</p>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted">Using the copilot isn&apos;t penalised. Accepting its code without testing is.</p>
      </Card>
    </section>
  );
}

/** Scorecard: per competency a rating, the signal (verified quote), the concern and the next-level bar. */
function ScorecardSection({ s, audit, fluffCut }: { s: Scorecard; audit: { id: string; name: string; from: number; to: number; reason: string }[]; fluffCut: number }) {
  return (
    <section aria-labelledby="sc-h" className="space-y-3" data-testid="scorecard">
      <h2 id="sc-h" className="section-title">Scorecard</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="text-sm"><p className="text-xs text-muted">Verdict</p><p className="font-semibold" data-testid="sc-verdict">{s.verdict}</p></Card>
        <Card className="text-sm"><p className="text-xs text-muted">Confidence</p><p className="font-semibold capitalize" data-testid="sc-confidence">{s.confidence}</p><p className="text-[11px] text-muted">{s.confidenceWhy}</p></Card>
        <Card className="text-sm"><p className="text-xs text-muted">Cleared the practice bar?</p><p className="font-semibold" data-testid="sc-advance">{s.advance == null ? "Can't tell" : s.advance ? "Yes" : "No"}</p><p className="text-[11px] text-muted">Lean Hire or better on our rubric. It doesn&apos;t forecast a company&apos;s decision.</p></Card>
      </div>
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-sm">
          <thead className="bg-surface-2 text-left text-xs text-muted"><tr><th className="px-3 py-2 font-normal">Competency</th><th className="px-3 py-2 font-normal">Rating</th><th className="px-3 py-2 font-normal">Signal</th><th className="px-3 py-2 font-normal">Concern</th><th className="px-3 py-2 font-normal">Next-level bar</th></tr></thead>
          <tbody>
            {s.rows.map((r) => (
              <tr key={r.id} className="border-t border-border align-top" data-testid="sc-row">
                <td className="px-3 py-2 font-medium">{r.name}{r.core && <span className="ml-1 text-[10px] text-accent">core</span>}{r.measured && <span className="block text-[10px] text-muted">measured in code</span>}</td>
                <td className="px-3 py-2"><span className="font-mono tabular-nums">{r.rating ?? "—"}</span>{r.rating ? "/4" : ""}<span className="block text-[11px] text-muted">{r.ratingLabel}</span></td>
                <td className="px-3 py-2 text-xs">{r.signal ? <span className="italic">&ldquo;{r.signal}&rdquo;</span> : <span className="text-muted">—</span>}</td>
                <td className="px-3 py-2 text-xs">{r.concern ?? <span className="text-muted">—</span>}</td>
                <td className="px-3 py-2 text-xs text-muted">{r.nextBar ?? "At the top of the scale."}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {s.notMeasured.length > 0 && <Card className="text-sm" data-testid="sc-not-measured"><h3 className="font-medium">What this round could not measure</h3><ul className="mt-1 list-disc pl-5 text-muted">{s.notMeasured.map((x) => <li key={x}>{x}</li>)}</ul></Card>}
      {(audit.length > 0 || fluffCut > 0) && (
        <p className="text-xs text-muted" data-testid="sc-audit">
          {audit.length > 0 && <>An audit pass lowered {audit.map((a) => `${a.name} (${a.from}→${a.to}: ${a.reason})`).join("; ")}. </>}
          {fluffCut > 0 && <>{fluffCut} generic sentence(s) were removed from the feedback.</>}
        </p>
      )}
    </section>
  );
}
