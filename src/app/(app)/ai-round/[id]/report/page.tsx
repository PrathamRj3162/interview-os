import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { Card, Badge } from "@/components/ui/card";
import { requireUser } from "@/lib/supabase/server";
import { loadAttempt, loadEvents, settle } from "@/lib/ai-round/server";
import { getPack } from "@/lib/ai-round/grade";

export const metadata: Metadata = { title: "AI round report" };
export const dynamic = "force-dynamic";

/** Report: score from tests + a rule-based process score, per-bug results, hidden-test categories, AI use. */
export default async function AiRoundReport({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await requireUser();
  const found = await loadAttempt(id, user.id);
  if (!found) notFound();
  const a = await settle(found);
  if (a.status !== "completed" || !a.result) redirect(`/ai-round/${id}`);
  const r = a.result;
  const pack = getPack(a.pack_slug)!;
  const events = await loadEvents(a);
  const started = new Date(a.started_at).getTime();
  const ai = events.filter((e) => e.type === "assistant_msg" || e.type === "assistant_reply" || e.type === "assistant_blocked");
  const tone = r.verdict.level === "strong_hire" || r.verdict.level === "hire" ? "success" : r.verdict.level === "lean_hire" ? "warning" : "danger";
  return (
    <div className="space-y-6" data-testid="ai-report">
      <div>
        <Link href="/ai-round" className="text-sm text-muted hover:text-text">← AI-assisted round</Link>
        <h1 className="mt-1 page-title">{pack.meta.title} — report</h1>
        <p className="text-sm text-muted">{a.mode === "off" ? "AI-OFF" : "AI-ON (hint only)"} · {r.minutesUsed} of {pack.meta.minutes} minutes{r.auto ? " · auto-submitted when time ran out" : ""}{r.official ? "" : " · not graded by the server (the judge was unavailable)"}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-4">
        <Card><p className="text-xs text-muted">Score</p><p className="font-mono text-3xl tabular-nums" data-testid="ai-score">{r.score}</p></Card>
        <Card><p className="text-xs text-muted">Practice verdict</p><Badge tone={tone}>{r.verdict.label}</Badge></Card>
        <Card><p className="text-xs text-muted">Visible tests</p><p className="font-mono text-2xl tabular-nums" data-testid="ai-visible">{r.visible.passed}/{r.visible.total}</p></Card>
        <Card><p className="text-xs text-muted">Hidden tests</p><p className="font-mono text-2xl tabular-nums" data-testid="ai-hidden">{r.hidden.passed}/{r.hidden.total}</p></Card>
      </div>
      <Card className="space-y-1 text-sm"><h2 className="font-medium">How this was scored</h2><ul className="list-disc pl-5 text-muted">{r.verdict.steps.map((s) => <li key={s}>{s}</li>)}</ul><p className="text-xs text-muted">Tests decide 90% of the score, and the process score comes from rules applied to your editor and run log. No AI opinion is involved. The weights and cut-offs are ours: no company publishes how it scores this round. The original tests were used, whatever you changed.</p></Card>
      {r.problem && <div role="note" className="rounded-md border border-danger/40 bg-danger/10 p-3 text-sm" data-testid="ai-problem"><p className="font-medium">{r.problem.kind === "compile" ? "Your code didn't compile, so every test counted as failed." : r.problem.kind === "killed" ? "The test process was stopped at the time limit." : "The test process crashed before reporting results."}</p><pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap font-mono text-xs">{r.problem.message}</pre></div>}
      {r.testsModified.length > 0 && <p role="note" className="text-sm text-warning">You edited {r.testsModified.join(", ")}. The ticket says not to change tests, so the originals (and the test runner) were restored for grading.</p>}

      <section aria-labelledby="h-bugs" className="space-y-2">
        <h2 id="h-bugs" className="section-title">The planted regressions</h2>
        <Card className="p-0"><ul className="divide-y divide-border text-sm">
          {r.bugs.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-2 px-4 py-2" data-testid="ai-bug">
              {b.fixed ? <CheckCircle2 className="size-4 text-success" aria-label="Fixed" /> : <XCircle className="size-4 text-danger" aria-label="Not fixed" />}
              <span className="font-medium">{b.kind}</span>
              <span className="text-muted">— {b.symptom}</span>
              <span className="ml-auto text-xs text-muted">{b.fixed ? (b.fixedAtMin != null ? `fixed by ${b.fixedAtMin} min` : "fixed") : "not fixed"}{b.hiddenStillFailing ? ` · ${b.hiddenStillFailing} related hidden check(s) still failing` : ""}{b.inTicket === false ? " · not in the ticket (README-only)" : ""}</span>
            </li>
          ))}
        </ul></Card>
        <p className="text-xs text-muted">Hidden tests are summarised by bug category, never by name.</p>
      </section>

      <section aria-labelledby="h-proc" className="space-y-2">
        <h2 id="h-proc" className="section-title">Process <span className="font-mono text-base tabular-nums">{r.process.total}/10</span></h2>
        <Card className="p-0"><ul className="divide-y divide-border text-sm">{r.process.items.map((i) => <li key={i.id} className="flex gap-3 px-4 py-2"><span className="w-10 shrink-0 font-mono tabular-nums">{i.points}/{i.max}</span><span><span className="font-medium">{i.label}</span><span className="block text-xs text-muted">{i.why}</span></span></li>)}</ul></Card>
      </section>

      <section aria-labelledby="h-ai" className="space-y-2">
        <h2 id="h-ai" className="section-title">How you used the assistant</h2>
        {a.mode === "off" ? <p className="text-sm text-muted">AI-OFF round: no assistant.</p> : ai.length === 0 ? <p className="text-sm text-muted">You didn&apos;t use the assistant.</p> : (
          <Card className="space-y-2 text-sm">
            <p className="text-muted">{r.assistant.messages} question(s){r.assistant.blocked ? ` · ${r.assistant.blocked} code answer(s) blocked by HINT-ONLY` : ""}{r.assistant.unavailableFromMin != null ? ` · assistant unavailable from ${r.assistant.unavailableFromMin} min` : ""}</p>
            <ol className="space-y-1">{ai.filter((e) => e.type === "assistant_msg").map((e, i) => <li key={i} className="flex gap-2"><span className="w-12 shrink-0 font-mono text-xs tabular-nums text-muted">{Math.round((e.at - started) / 60000)} min</span><span>{String(e.payload.text ?? "").slice(0, 200)}</span></li>)}</ol>
          </Card>
        )}
      </section>

      <Card className="space-y-1 text-sm"><h2 className="font-medium">What a stronger candidate would also do</h2>
        <ul className="list-disc pl-5 text-muted">
          <li>Run the full suite before submitting, not just the test you were fixing — some failures only appear together.</li>
          <li>After fixing one bug, check the other handlers for the same class of mistake (validation, missing 404s, unsaved changes).</li>
          <li>Read the README contract as well as the ticket: some broken behaviour isn&apos;t in the ticket.</li>
          <li>Treat the assistant&apos;s claims as hypotheses — open the file it points to, then run the test.</li>
        </ul>
      </Card>
    </div>
  );
}
