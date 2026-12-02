import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/supabase/server";
import { loopPresetList } from "@/lib/loops/presets";
import { COMPANY_BY_NAME, COMPANY_DISCLAIMER } from "@/lib/interview/companies";
import { startLoopAction } from "@/app/actions/loops";

export const metadata: Metadata = { title: "Loop simulator" };
export const dynamic = "force-dynamic";

/** Chain a company's rounds with elimination, then get one debrief combining every round's evidence. */
export default async function LoopsPage() {
  const { supabase, user } = await requireUser();
  const [{ data: loops }, { data: prof }] = await Promise.all([
    supabase.from("loops").select("id, company, status, current_round, rounds, debrief, started_at").order("started_at", { ascending: false }).limit(20),
    supabase.from("profiles").select("target_companies").eq("id", user.id).maybeSingle(),
  ]);
  const targets = new Set((prof?.target_companies ?? []) as string[]);
  const presets = [...loopPresetList()].sort((a, b) => Number(targets.has(b.company)) - Number(targets.has(a.company)));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Loop simulator</h1>
        <p className="text-sm text-muted">Run a company&apos;s whole loop: each round must clear its bar to continue (you can turn elimination off to practise every round), and the debrief combines every round&apos;s evidence into one decision. {COMPANY_DISCLAIMER}</p>
      </div>
      {(loops ?? []).length > 0 && (
        <section aria-labelledby="mine-h" className="space-y-2">
          <h2 id="mine-h" className="text-lg font-medium">Your loops</h2>
          <Card className="p-0">
            <ul className="divide-y divide-border text-sm">
              {(loops ?? []).map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-3 px-4 py-2">
                  <Link href={`/loops/${l.id}`} className="font-medium hover:underline">{l.company}</Link>
                  <span className="text-xs text-muted">{new Date(l.started_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</span>
                  <span className="ml-auto text-xs">{l.status === "in_progress" ? `Round ${l.current_round + 1} of ${(l.rounds as unknown[]).length}` : (l.debrief as { label?: string } | null)?.label ?? l.status}</span>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {presets.map((p) => (
          <Card key={p.company} className="flex flex-col gap-2" data-testid={`loop-${p.company}`}>
            <h2 className="font-semibold">{p.company}-style loop {targets.has(p.company) && <span className="text-xs font-normal text-accent">· your target</span>}</h2>
            <p className="text-xs text-muted">{COMPANY_BY_NAME[p.company]?.loop}</p>
            <ol className="list-decimal space-y-0.5 pl-5 text-sm">{p.rounds.map((r, i) => <li key={i}>{r.label}{r.type === "interview" ? <span className="text-muted"> · {r.minutes} min</span> : null}</li>)}</ol>
            <div className="text-xs text-muted">
              {p.sources.length ? (
                <ul className="space-y-0.5">{p.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline">{s.label}<ExternalLink className="size-3" aria-hidden /></a></li>)}</ul>
              ) : <p>No official page could be verified; the shape is from public candidate reports.</p>}
              <p>Last verified {p.verified}.</p>
            </div>
            <form action={startLoopAction} className="mt-auto flex flex-wrap items-center gap-3">
              <input type="hidden" name="company" value={p.company} />
              <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" name="elimination" value="off" />Practise every round (no elimination)</label>
              <Button type="submit" size="sm" className="ml-auto">Start loop</Button>
            </form>
          </Card>
        ))}
      </div>
    </div>
  );
}
