import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, XCircle, Circle, PlayCircle } from "lucide-react";
import { Card, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/supabase/server";
import { advance, loadLoop } from "@/lib/loops/server";
import { getLoopPreset } from "@/lib/loops/presets";
import { openRoundAction } from "@/app/actions/loops";

export const metadata: Metadata = { title: "Loop" };
export const dynamic = "force-dynamic";

const TONE = { strong_hire: "success", hire: "success", lean_hire: "warning", no_hire: "danger", not_advanced: "danger" } as const;

/** The loop timeline; when it ends, the debrief combines every round's evidence into one decision. */
export default async function LoopPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await requireUser();
  const row = await loadLoop(id, user.id);
  if (!row) notFound();
  const loop = await advance(row);
  const preset = getLoopPreset(loop.company);
  const d = loop.debrief;
  return (
    <div className="space-y-6" data-testid="loop-page">
      <div>
        <Link href="/loops" className="text-sm text-muted hover:text-text">← Loop simulator</Link>
        <h1 className="mt-1 page-title">{loop.company}-style loop</h1>
        <p className="text-sm text-muted">{loop.elimination ? "Elimination on: a round below its bar ends the loop." : "Practice mode: every round runs; the debrief still says where you would have stopped."} Style practice, not a real loop.</p>
      </div>

      <ol className="space-y-2" aria-label="Rounds">
        {loop.rounds.map((r, i) => {
          const active = loop.status === "in_progress" && i === loop.current_round;
          const href = r.ref ? (r.type === "oa" ? `/oa/${r.ref}${r.status === "done" ? "/result" : ""}` : `/interview/${r.ref}${r.status === "done" ? "/report" : ""}`) : null;
          return (
            <li key={i} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3" data-testid="loop-round" data-status={r.status}>
              {r.status === "done" ? (r.outcome?.passed ? <CheckCircle2 className="size-5 text-success" aria-label="Passed" /> : <XCircle className="size-5 text-danger" aria-label="Below the bar" />) : active ? <PlayCircle className="size-5 text-accent" aria-label="Current round" /> : <Circle className="size-5 text-muted" aria-label="Not started" />}
              <span className="font-medium">{i + 1}. {r.label}</span>
              {r.outcome && <Badge tone={r.outcome.passed ? "success" : "danger"}>{r.outcome.label}</Badge>}
              {r.outcome && <span className="text-xs text-muted">{r.outcome.note}</span>}
              <span className="ml-auto flex gap-2">
                {href && r.status === "done" && <Link href={href} className="text-sm text-accent hover:underline">{r.type === "oa" ? "Result" : "Report"}</Link>}
                {active && (
                  <form action={openRoundAction}><input type="hidden" name="loop_id" value={loop.id} /><Button type="submit" size="sm">{r.ref ? "Continue round" : "Start round"}</Button></form>
                )}
              </span>
            </li>
          );
        })}
      </ol>

      {d && (
        <section aria-labelledby="debrief-h" className="space-y-4" data-testid="debrief">
          <h2 id="debrief-h" className="text-xl font-semibold">Debrief</h2>
          <Card className="space-y-2">
            <p className="flex items-center gap-2"><Badge tone={TONE[d.decision]}>Practice result</Badge><span className="text-lg font-semibold" data-testid="loop-decision">{d.label}</span></p>
            <p className="text-xs text-muted">Computed in code from each round&apos;s own result (interview verdicts come from verified evidence; assessments from scores). Real companies decide in a debrief or committee that weighs mixed feedback, so this isn&apos;t a prediction.</p>
            <ul className="list-disc space-y-1 pl-5 text-sm">{d.reasons.map((x, i) => <li key={i}>{x}</li>)}</ul>
          </Card>
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="space-y-2"><h3 className="font-medium">Evidence for</h3>{d.strengths.length ? <ul className="space-y-2 text-sm">{d.strengths.map((p, i) => <li key={i}><span className="text-xs text-muted">{p.round} · {p.category}</span><br />{p.text}{p.quote && <span className="block text-xs italic text-muted">&ldquo;{p.quote}&rdquo;</span>}</li>)}</ul> : <p className="text-sm text-muted">No round produced strong evidence.</p>}</Card>
            <Card className="space-y-2"><h3 className="font-medium">Concerns</h3>{d.concerns.length ? <ul className="space-y-2 text-sm">{d.concerns.map((p, i) => <li key={i}><span className="text-xs text-muted">{p.round} · {p.category}</span><br />{p.text}{p.quote && <span className="block text-xs italic text-muted">&ldquo;{p.quote}&rdquo;</span>}</li>)}</ul> : <p className="text-sm text-muted">No concerns were recorded.</p>}</Card>
          </div>
          {d.notMeasured.length > 0 && <Card><h3 className="font-medium">What this loop could not measure</h3><ul className="mt-1 list-disc pl-5 text-sm text-muted">{d.notMeasured.map((x) => <li key={x}>{x}</li>)}</ul></Card>}
          {preset && <p className="text-xs text-muted">Loop shape last verified {preset.verified}.</p>}
        </section>
      )}
    </div>
  );
}
