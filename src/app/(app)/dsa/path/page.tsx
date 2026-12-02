import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import { Card, Badge } from "@/components/ui/card";
import { requireUser } from "@/lib/supabase/server";
import { twelveWeekPath, patternTitle, prereqChain } from "@/lib/dsa/path";

export const metadata: Metadata = { title: "12-week DSA path" };
export const dynamic = "force-dynamic";

/** A 12-week path through the bank: patterns in prerequisite order, Easy → Hard, with one round to try each week. */
export default async function DsaPathPage() {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("submissions").select("problem_slug").eq("status", "accepted").limit(2000);
  const solved = new Set((data ?? []).map((d) => d.problem_slug as string));
  const weeks = twelveWeekPath();
  const done = weeks.reduce((a, w) => a + w.problems.filter((p) => solved.has(p.slug)).length, 0);
  const total = weeks.reduce((a, w) => a + w.problems.length, 0);
  return (
    <div className="space-y-6">
      <div>
        <Link href="/dsa" className="text-sm text-muted hover:text-text">← DSA academy</Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">12-week DSA path</h1>
        <p className="text-sm text-muted">Patterns in the order they build on each other, about 10 problems a week from Easy to Hard, and one interview format to try each week. Solved <span className="font-mono tabular-nums" data-testid="path-progress">{done}/{total}</span>.</p>
      </div>
      <ol className="grid gap-4 md:grid-cols-2" aria-label="Weeks">
        {weeks.map((w) => {
          const n = w.problems.filter((p) => solved.has(p.slug)).length;
          const pre = [...new Set(w.patterns.flatMap(prereqChain))].filter((x) => !w.patterns.includes(x));
          return (
            <li key={w.week}>
              <Card className="h-full space-y-2" data-testid="path-week">
                <div className="flex items-baseline gap-2">
                  <h2 className="font-semibold">Week {w.week}: {w.title}</h2>
                  <span className="ml-auto font-mono text-xs tabular-nums text-muted">{n}/{w.problems.length}</span>
                </div>
                <p className="text-xs text-muted">Patterns: {w.patterns.map(patternTitle).join(", ")}{pre.length ? ` · builds on ${pre.map(patternTitle).join(", ")}` : ""}</p>
                <ul className="space-y-1 text-sm">
                  {w.problems.map((p) => (
                    <li key={p.slug} className="flex items-center gap-2">
                      {solved.has(p.slug) ? <CheckCircle2 className="size-4 text-success" aria-label="Solved" /> : <Circle className="size-4 text-muted" aria-label="Not solved" />}
                      <Link href={`/dsa/${p.slug}`} className="hover:underline">{p.title}</Link>
                      <Badge>{p.difficulty}</Badge>
                    </li>
                  ))}
                </ul>
                <p className="text-xs">Try this week: <Link href={w.round.href} className="text-accent underline">{w.round.label}</Link></p>
              </Card>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
