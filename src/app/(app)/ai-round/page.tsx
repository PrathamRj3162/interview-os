import type { Metadata } from "next";
import Link from "next/link";
import { Bot } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/supabase/server";
import { getPack, packSlugs } from "@/lib/ai-round/grade";
import { startAiRound } from "@/app/actions/ai-round";

export const metadata: Metadata = { title: "AI-assisted round" };
export const dynamic = "force-dynamic";

/** Repo bug-fix rounds with an optional assistant — the format some companies now use in online assessments. */
export default async function AiRoundHub({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { supabase } = await requireUser();
  const { error } = await searchParams;
  const { data: attempts } = await supabase.from("ai_round_attempts").select("id, pack_slug, mode, status, result, started_at").order("started_at", { ascending: false }).limit(20);
  const open = (attempts ?? []).find((a) => a.status === "in_progress");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight"><Bot className="size-6 text-accent" aria-hidden />AI-assisted coding round</h1>
        <p className="text-sm text-muted">A small web app that mostly works, a ticket and failing tests. Fix it within the time limit — with an assistant that explains code and tests but won&apos;t write the fix (HINT-ONLY), or with no AI at all. Practice only: real interviews usually forbid AI unless the invite allows it, and companies haven&apos;t published their exact format.</p>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {open && <Card className="flex items-center gap-3 border-accent"><p className="text-sm">You have a round in progress. Its timer keeps running.</p><Link href={`/ai-round/${open.id}`} className="ml-auto text-sm font-medium text-accent underline">Resume</Link></Card>}
      <div className="grid gap-4 md:grid-cols-2">
        {packSlugs().map((slug) => {
          const p = getPack(slug)!;
          return (
            <Card key={slug} className="space-y-3" data-testid={`pack-${slug}`}>
              <div>
                <h2 className="font-semibold">{p.meta.title}</h2>
                <p className="text-xs text-muted">Python · Flask · {p.meta.minutes} minutes · {p.meta.visibleTests} visible tests, {p.meta.hiddenTests} hidden · {p.meta.bugs.length} planted regressions</p>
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
                <span className="text-xs text-muted">{a.mode === "off" ? "AI-OFF" : "AI-ON"} · {new Date(a.started_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</span>
                <span className="ml-auto font-mono tabular-nums">{(a.result as { score?: number } | null)?.score ?? "—"}</span>
              </li>
            ))}
          </ul></Card>
        </section>
      )}
    </div>
  );
}
