import type { Metadata } from "next";
import Link from "next/link";
import { Bot } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/supabase/server";
import { getPack, packSlugs } from "@/lib/ai-round/grade";
import { startAiRound } from "@/app/actions/ai-round";
import { STACKS, type Stack } from "@/lib/ai-round/types";
import { deadlineOf, GRACE_MS } from "@/lib/ai-round/server";

export const metadata: Metadata = { title: "AI-assisted round" };
export const dynamic = "force-dynamic";
/** Request time (server components render once per request). */
const requestNow = () => Date.now();

/** Repo bug-fix rounds with an optional assistant — the format some companies now use in online assessments. */
export default async function AiRoundHub({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { supabase } = await requireUser();
  const { error } = await searchParams;
  const { data: attempts } = await supabase.from("ai_round_attempts").select("id, pack_slug, mode, status, result, started_at, duration_s").order("started_at", { ascending: false }).limit(20);
  const open = (attempts ?? []).find((a) => a.status === "in_progress");
  // Past its deadline the round is over; grading it (on the judge) happens when it is opened, not on this page.
  const timedOut = open ? requestNow() > deadlineOf(open) + GRACE_MS : false;
  // Your pace per stack: minutes used ÷ bugs fixed, over completed official rounds (none yet → nothing shown).
  const pace: Partial<Record<Stack, { minutes: number; fixed: number; rounds: number }>> = {};
  for (const a of attempts ?? []) {
    const r = a.result as { official?: boolean; minutesUsed?: number; bugs?: { fixed: boolean }[] } | null;
    const stack = getPack(a.pack_slug)?.meta.stack;
    if (a.status !== "completed" || !r?.official || !stack) continue;
    const cur = (pace[stack] ??= { minutes: 0, fixed: 0, rounds: 0 });
    cur.minutes += r.minutesUsed ?? 0; cur.fixed += (r.bugs ?? []).filter((b) => b.fixed).length; cur.rounds++;
  }
  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight"><Bot className="size-6 text-accent" aria-hidden />AI-assisted coding round</h1>
        <p className="text-sm text-muted">A small web app (Python Flask, Node.js or Java) that mostly works, a ticket and failing tests. Fix it within the time limit — with an assistant that explains code and tests but won&apos;t write the fix (HINT-ONLY), or with no AI at all. Practice only: real interviews usually forbid AI unless the invite allows it, and companies haven&apos;t published their exact format.</p>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <p className="text-sm" data-testid="stack-advice"><strong>Pick the stack you can debug without docs.</strong> The stack is locked once you start (as reported for some online assessments) — switching means a new round. Candidates who picked a framework they don&apos;t use daily report losing most of the hour to it.</p>
      {open && (timedOut
        ? <Card className="flex items-center gap-3 border-warning" data-testid="ai-time-up"><p className="text-sm">Your last round&apos;s time ran out. It is graded with your last autosave when you open it.</p><Link href={`/ai-round/${open.id}/report`} className="ml-auto text-sm font-medium text-accent underline">See the grade</Link></Card>
        : <Card className="flex items-center gap-3 border-accent"><p className="text-sm">You have a round in progress. Its timer keeps running — it auto-submits at <strong className="font-mono">{new Date(deadlineOf(open)).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" })}</strong>.</p><Link href={`/ai-round/${open.id}`} className="ml-auto text-sm font-medium text-accent underline">Resume</Link></Card>)}
      <div className="grid gap-4 md:grid-cols-2">
        {packSlugs().map((slug) => {
          const p = getPack(slug)!;
          return (
            <Card key={slug} className="space-y-3" data-testid={`pack-${slug}`}>
              <div>
                <h2 className="font-semibold">{p.meta.title}</h2>
                <p className="text-xs text-muted">{STACKS[p.meta.stack].label} · {p.meta.minutes} minutes · {p.meta.visibleTests} visible tests, {p.meta.hiddenTests} hidden · {p.meta.bugs.length} planted regressions</p>
                <p className="mt-1 text-xs text-muted">{STACKS[p.meta.stack].note}</p>
                <p className="mt-1 text-xs" data-testid={`pace-${p.meta.stack}`}>{(() => { const x = pace[p.meta.stack]; return x ? (x.fixed ? `Your pace in this stack: ${Math.round(x.minutes / x.fixed)} min per fixed bug (${x.rounds} round${x.rounds === 1 ? "" : "s"}).` : `Your pace in this stack: no bugs fixed yet in ${x.rounds} round${x.rounds === 1 ? "" : "s"}.`) : "No rounds in this stack yet."; })()}</p>
              </div>
              <form action={startAiRound} className="flex flex-wrap items-center gap-3">
                <input type="hidden" name="pack" value={slug} />
                <fieldset className="flex gap-3 text-sm"><legend className="sr-only">Assistant</legend>
                  <label className="flex items-center gap-1.5"><input type="radio" name="mode" value="hint" defaultChecked />AI-ON (hint only)</label>
                  <label className="flex items-center gap-1.5"><input type="radio" name="mode" value="off" />AI-OFF</label>
                </fieldset>
                <Button type="submit" size="sm" className="ml-auto" disabled={Boolean(open)}>Start</Button>
              </form>
            </Card>
          );
        })}
      </div>
      {(attempts ?? []).some((a) => a.status === "completed") && (
        <section aria-labelledby="h-attempts" className="space-y-2">
          <h2 id="h-attempts" className="text-lg font-medium">Your rounds</h2>
          <Card className="p-0"><ul className="divide-y divide-border text-sm">
            {(attempts ?? []).filter((a) => a.status === "completed").map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-4 py-2">
                <Link href={`/ai-round/${a.id}/report`} className="hover:underline">{getPack(a.pack_slug)?.meta.title ?? a.pack_slug}</Link>
                <span className="text-xs text-muted">{getPack(a.pack_slug) ? STACKS[getPack(a.pack_slug)!.meta.stack].label.split(" · ")[0] + " · " : ""}{a.mode === "off" ? "AI-OFF" : "AI-ON"} · {new Date(a.started_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</span>
                <span className="ml-auto font-mono tabular-nums">{(a.result as { score?: number } | null)?.score ?? "—"}</span>
              </li>
            ))}
          </ul></Card>
        </section>
      )}
    </div>
  );
}
